alter table public.invoice_items
  drop constraint invoice_items_hsn_check,
  alter column hsn set default '',
  add constraint invoice_items_hsn_check check (hsn = '' or hsn ~ '^[0-9]{4,8}$');

-- Imported invoice references remain traceable to the workbook.
alter table public.invoices add column legacy_source jsonb;
create unique index invoices_legacy_source_key on public.invoices ((legacy_source->>'key')) where legacy_source is not null;

-- Historic serials can have letters, and a cancelled Excel row can lack a buyer.
-- All new invoices continue to receive the app's numeric serial and require a customer.
alter table public.invoices
  alter column customer_id drop not null,
  drop constraint invoice_number_matches_financial_year,
  add constraint invoice_customer_required check (
    customer_id is not null or (legacy_source is not null and cancelled_at is not null)
  ),
  add constraint invoice_number_matches_financial_year check (
    invoice_number ~ ('^SLNP/' || financial_year || '-' || right((financial_year+1)::text,2)
      || case when legacy_source is null then '/[1-9][0-9]*$' else '/[A-Z]*[1-9][0-9]*$' end)
  );

create or replace function private.save_invoice(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
 v_id uuid := (p->>'id')::uuid; v_date date := (p->>'invoice_date')::date;
 v_cancelled timestamptz; v_fy integer; v_number integer; v_label text; v_version integer;
 v_seller jsonb; v_billing jsonb := p->'billing'; v_shipping jsonb := p->'shipping';
 v_sub numeric := 0; v_cgst numeric := 0; v_igst numeric := 0;
 v_transport numeric := (p->>'transport')::numeric;
 v_line jsonb; v_q numeric; v_price numeric;
begin
 if not exists(select 1 from public.app_owner where user_id = auth.uid()) then raise exception 'Access denied'; end if;
 if nullif(p->>'customer_id','') is null or v_id is null or v_date is null or v_transport is null or v_transport < 0 or v_transport <> round(v_transport,2) then raise exception 'Invalid invoice details'; end if;
 if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'Add at least one item'; end if;
 if coalesce(trim(v_billing->>'name'),'') = '' or coalesce(trim(v_billing->>'address'),'') = '' or coalesce(v_billing->>'state_code','') !~ '^[0-9]{2}$' then raise exception 'Billing name, address and state code are required'; end if;
 if coalesce(v_billing->>'gstin','') <> '' and (v_billing->>'gstin') !~ '^[0-9]{2}[A-Z0-9]{13}$' then raise exception 'Invalid billing GSTIN'; end if;
 if coalesce(trim(v_shipping->>'name'),'') = '' or coalesce(trim(v_shipping->>'address'),'') = '' or coalesce(v_shipping->>'state_code','') !~ '^[0-9]{2}$' then raise exception 'Shipping name, address and state code are required'; end if;
 select invoice_number,financial_year,version,seller,cancelled_at into v_label,v_fy,v_version,v_seller,v_cancelled from public.invoices where id=v_id for update;
 if v_cancelled is not null then raise exception 'Cancelled invoices cannot be edited'; end if;
 if v_label is null then
   v_fy := extract(year from v_date)::integer - case when extract(month from v_date)<4 then 1 else 0 end;
   insert into public.invoice_sequences values(v_fy,1) on conflict(financial_year) do update set last_number=public.invoice_sequences.last_number+1 returning last_number into v_number;
   v_label := 'SLNP/'||v_fy||'-'||right((v_fy+1)::text,2)||'/'||v_number;
   select to_jsonb(b) - 'id' into v_seller from public.business b where id;
 else
   if v_version is distinct from (p->>'version')::integer then raise exception 'This invoice changed. Reopen it before saving'; end if;
   if v_fy <> (extract(year from v_date)::integer - case when extract(month from v_date)<4 then 1 else 0 end) then raise exception 'Invoice date must stay in its original financial year'; end if;
 end if;
 for v_line in select value from jsonb_array_elements(p->'items') loop
   v_q := (v_line->>'quantity')::numeric; v_price := (v_line->>'unit_price')::numeric;
   if v_q is null or v_price is null or v_q <= 0 or v_price < 0 or v_q <> round(v_q,2) or v_price <> round(v_price,2) then raise exception 'Use positive quantities, nonnegative prices and at most two decimals'; end if;
   v_sub := v_sub + round(v_q*v_price,2);
 end loop;
 if v_seller->>'state_code'=v_billing->>'state_code' then v_cgst:=round((v_sub+v_transport)*0.09,2); else v_igst:=round((v_sub+v_transport)*0.18,2); end if;
 insert into public.invoices(id,invoice_number,financial_year,invoice_date,customer_id,seller,billing,shipping,po_reference,vehicle_number,eway_number,terms,notes,transport,subtotal,cgst,sgst,igst,total)
 values(v_id,v_label,v_fy,v_date,(p->>'customer_id')::uuid,v_seller,v_billing,v_shipping,coalesce(p->>'po_reference',''),coalesce(p->>'vehicle_number',''),coalesce(p->>'eway_number',''),coalesce(p->>'terms',''),coalesce(p->>'notes',''),v_transport,v_sub,v_cgst,v_cgst,v_igst,v_sub+v_cgst*2+v_igst+v_transport)
 on conflict(id) do update set invoice_date=excluded.invoice_date,customer_id=excluded.customer_id,billing=excluded.billing,shipping=excluded.shipping,po_reference=excluded.po_reference,vehicle_number=excluded.vehicle_number,eway_number=excluded.eway_number,terms=excluded.terms,notes=excluded.notes,transport=excluded.transport,subtotal=excluded.subtotal,cgst=excluded.cgst,sgst=excluded.sgst,igst=excluded.igst,total=excluded.total,version=public.invoices.version+1,updated_at=now();
 delete from public.invoice_items where invoice_id=v_id;
 insert into public.invoice_items(invoice_id,position,title,description,hsn,quantity,unit,unit_price)
 select v_id,ordinality::integer,value->>'title',coalesce(value->>'description',''),coalesce(nullif(btrim(value->>'hsn'),''),''),(value->>'quantity')::numeric,value->>'unit',(value->>'unit_price')::numeric from jsonb_array_elements(p->'items') with ordinality;
 return v_id;
end $$;
