-- Single-owner application. Provision the owner through the SQL editor, never the client.
create table public.app_owner (
 singleton boolean primary key default true check (singleton),
 user_id uuid not null unique references auth.users(id)
);
alter table public.app_owner enable row level security;
grant select on public.app_owner to authenticated;
create policy owner_identity on public.app_owner for select to authenticated using (user_id = (select auth.uid()));

create table public.business (
 id boolean primary key default true check(id),
 name text not null check(length(trim(name)) > 0),
 gstin text not null check(gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
 address text not null check(length(trim(address)) > 0),
 state_code text not null check(state_code ~ '^[0-9]{2}$'),
 email text not null default '', phone text not null default ''
);
insert into public.business(name,gstin,address,state_code,email,phone) values
 ('SAI LAKSHMI NARASIMHA PACKAGINGS','36CVWPK4641J1ZX','21-690/7/A/1, Shivalayanagar, Suraram, IDA Jeedimetla, Hyderabad','36','slnpackagings@gmail.com','9000780007');

-- Address snapshots use a fixed shape: name, gstin, address, state_code.
create table public.customers (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) > 0),
 gstin text not null default '' check(gstin = '' or gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
 address text not null check(length(trim(address)) > 0),
 state_code text not null check(state_code ~ '^[0-9]{2}$'),
 shipping jsonb not null default '{}', terms text not null default '',
 created_at timestamptz not null default now()
);
create table public.invoice_sequences (financial_year integer primary key, last_number integer not null check(last_number > 0));
create table public.invoices (
 id uuid primary key,
 invoice_number text not null unique,
 financial_year integer not null,
 invoice_date date not null,
 customer_id uuid not null references public.customers(id),
 seller jsonb not null, billing jsonb not null, shipping jsonb not null,
 po_reference text not null default '', vehicle_number text not null default '', eway_number text not null default '',
 terms text not null default '', notes text not null default '',
 transport numeric(14,2) not null default 0 check(transport >= 0),
 subtotal numeric(14,2) not null, cgst numeric(14,2) not null, sgst numeric(14,2) not null, igst numeric(14,2) not null, total numeric(14,2) not null,
 version integer not null default 1,
 deleted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index invoices_customer_idx on public.invoices(customer_id);
create index invoices_date_idx on public.invoices(invoice_date desc) where deleted_at is null;
create table public.invoice_items (
 invoice_id uuid not null references public.invoices(id) on delete cascade,
 position integer not null,
 title text not null check(length(trim(title)) > 0), description text not null default '',
 hsn text not null check(hsn ~ '^[0-9]{4,8}$'),
 quantity numeric(14,2) not null check(quantity > 0),
 unit text not null check(unit in ('Nos','Kgs')),
 unit_price numeric(14,2) not null check(unit_price >= 0),
 amount numeric(14,2) generated always as (round(quantity * unit_price,2)) stored,
 primary key(invoice_id,position)
);
do $$ declare t text; begin
 foreach t in array array['business','customers','invoice_sequences','invoices','invoice_items'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy owner_access on public.%I for all to authenticated using (exists(select 1 from public.app_owner where user_id = (select auth.uid()))) with check (exists(select 1 from public.app_owner where user_id = (select auth.uid())))',t);
 end loop;
end $$;
grant select,update on public.business to authenticated;
grant select,insert,update on public.customers to authenticated;
grant select on public.invoices,public.invoice_items,public.invoice_sequences to authenticated;

-- Private definer functions are used only to make the constrained RPCs atomic.
create schema if not exists private;
create function private.save_invoice(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
 v_id uuid := (p->>'id')::uuid; v_date date := (p->>'invoice_date')::date;
 v_fy integer; v_number integer; v_label text; v_version integer;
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
 select invoice_number,financial_year,version,seller into v_label,v_fy,v_version,v_seller from public.invoices where id=v_id and deleted_at is null for update;
 if v_label is null then
   if exists(select 1 from public.invoices where id=v_id) then raise exception 'Invoice is deleted'; end if;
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
create function public.save_invoice(p jsonb) returns uuid language sql security invoker set search_path='' as $$ select private.save_invoice(p) $$;
create function private.delete_invoice(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.app_owner where user_id=auth.uid()) then raise exception 'Access denied'; end if;
 update public.invoices set deleted_at=now(),updated_at=now(),version=version+1 where id=p_id and deleted_at is null;
end $$;
create function public.delete_invoice(p_id uuid) returns void language sql security invoker set search_path='' as $$ select private.delete_invoice(p_id) $$;
revoke all on function private.save_invoice(jsonb),private.delete_invoice(uuid),public.save_invoice(jsonb),public.delete_invoice(uuid) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.save_invoice(jsonb),private.delete_invoice(uuid),public.save_invoice(jsonb),public.delete_invoice(uuid) to authenticated;

revoke all on public.app_owner,public.business,public.customers,public.invoices,public.invoice_items,public.invoice_sequences from anon,authenticated;
grant select on public.app_owner,public.invoices,public.invoice_items,public.invoice_sequences to authenticated;
grant select,update on public.business to authenticated;
grant select,insert,update on public.customers to authenticated;
