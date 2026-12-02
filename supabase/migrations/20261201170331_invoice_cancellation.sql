-- Preserve previously soft-deleted invoices as cancelled records.
alter table public.invoices rename column deleted_at to cancelled_at;
alter table public.invoices add column cancellation_reason text not null default '';
alter table public.invoices add column cancelled_by uuid references auth.users(id) on delete set null;
update public.invoices set cancellation_reason='Previously deleted invoice', cancelled_by=(select user_id from public.app_owner) where cancelled_at is not null;
alter table public.invoices add constraint cancellation_has_reason check (cancelled_at is null or length(trim(cancellation_reason)) > 0);
alter table public.invoices add constraint invoice_date_matches_financial_year check (invoice_date >= make_date(financial_year,4,1) and invoice_date < make_date(financial_year+1,4,1));
alter table public.invoices add constraint invoice_number_matches_financial_year check (invoice_number ~ ('^SLNP/' || financial_year || '-' || right((financial_year+1)::text,2) || '/[1-9][0-9]*$'));
drop index public.invoices_date_idx;
create index invoices_date_idx on public.invoices(invoice_date desc);
create index invoices_cancelled_by_idx on public.invoices(cancelled_by);

create function private.guard_invoice_record() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Saved invoices must be cancelled, not deleted'; end if;
 if new.id is distinct from old.id or new.invoice_number is distinct from old.invoice_number or new.financial_year is distinct from old.financial_year then raise exception 'Invoice number and financial year cannot be changed'; end if;
 if old.cancelled_at is not null and new is distinct from old then raise exception 'Cancelled invoices cannot be edited'; end if;
 return new;
end $$;
revoke all on function private.guard_invoice_record() from public,anon,authenticated;
create trigger protect_invoice_record before update or delete on public.invoices for each row execute function private.guard_invoice_record();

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
 if v_id is null or v_date is null or v_transport is null or v_transport < 0 or v_transport <> round(v_transport,2) then raise exception 'Invalid invoice details'; end if;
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
 if v_seller->>'state_code'=v_billing->>'state_code' then v_cgst:=round(v_sub*0.09,2); else v_igst:=round(v_sub*0.18,2); end if;
 insert into public.invoices(id,invoice_number,financial_year,invoice_date,customer_id,seller,billing,shipping,po_reference,vehicle_number,eway_number,terms,notes,transport,subtotal,cgst,sgst,igst,total)
 values(v_id,v_label,v_fy,v_date,(p->>'customer_id')::uuid,v_seller,v_billing,v_shipping,coalesce(p->>'po_reference',''),coalesce(p->>'vehicle_number',''),coalesce(p->>'eway_number',''),coalesce(p->>'terms',''),coalesce(p->>'notes',''),v_transport,v_sub,v_cgst,v_cgst,v_igst,v_sub+v_cgst*2+v_igst+v_transport)
 on conflict(id) do update set invoice_date=excluded.invoice_date,customer_id=excluded.customer_id,billing=excluded.billing,shipping=excluded.shipping,po_reference=excluded.po_reference,vehicle_number=excluded.vehicle_number,eway_number=excluded.eway_number,terms=excluded.terms,notes=excluded.notes,transport=excluded.transport,subtotal=excluded.subtotal,cgst=excluded.cgst,sgst=excluded.sgst,igst=excluded.igst,total=excluded.total,version=public.invoices.version+1,updated_at=now();
 delete from public.invoice_items where invoice_id=v_id;
 insert into public.invoice_items(invoice_id,position,title,description,hsn,quantity,unit,unit_price)
 select v_id,ordinality::integer,value->>'title',coalesce(value->>'description',''),value->>'hsn',(value->>'quantity')::numeric,value->>'unit',(value->>'unit_price')::numeric from jsonb_array_elements(p->'items') with ordinality;
 return v_id;
end $$;

create function private.cancel_invoice(p_id uuid,p_reason text,p_version integer) returns void language plpgsql security definer set search_path='' as $$
declare v_row public.invoices%rowtype;
begin
 if not exists(select 1 from public.app_owner where user_id=auth.uid()) then raise exception 'Access denied'; end if;
 if p_reason is null or length(trim(p_reason))=0 or length(p_reason)>1000 then raise exception 'Enter a cancellation reason (up to 1000 characters)'; end if;
 select * into v_row from public.invoices where id=p_id for update;
 if not found then raise exception 'Invoice not found'; end if;
 if v_row.cancelled_at is not null then return; end if;
 if v_row.version is distinct from p_version then raise exception 'This invoice changed. Reopen it before cancelling'; end if;
 update public.invoices set cancelled_at=now(),cancelled_by=auth.uid(),cancellation_reason=trim(p_reason),updated_at=now(),version=version+1 where id=p_id;
end $$;
create function public.cancel_invoice(p_id uuid,p_reason text,p_version integer) returns void language sql security invoker set search_path='' as $$ select private.cancel_invoice(p_id,p_reason,p_version) $$;
revoke all on function private.cancel_invoice(uuid,text,integer),public.cancel_invoice(uuid,text,integer) from public,anon;
grant execute on function private.cancel_invoice(uuid,text,integer),public.cancel_invoice(uuid,text,integer) to authenticated;
drop function public.delete_invoice(uuid);
drop function private.delete_invoice(uuid);
