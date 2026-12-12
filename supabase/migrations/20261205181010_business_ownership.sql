-- Convert the existing singleton workspace without changing invoice snapshots or numbers.
-- A business membership grants access; invoice creators are audit metadata only.
alter table public.business drop constraint business_id_check;
alter table public.business alter column id drop default;
alter table public.business alter column id type uuid using '00000000-0000-4000-8000-000000000001'::uuid;
alter table public.business alter column id set default gen_random_uuid();
alter table public.business add column invoice_prefix text not null default 'INV'
  check (invoice_prefix ~ '^[A-Z0-9]{1,16}$');
update public.business set invoice_prefix = 'SLNP';
alter table public.business add column created_at timestamptz not null default now();

create table public.business_memberships (
  business_id uuid not null references public.business(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (business_id,user_id)
);
create index business_memberships_user_idx on public.business_memberships(user_id,business_id);
alter table public.business_memberships enable row level security;
create policy own_memberships on public.business_memberships for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.business_memberships from public,anon,authenticated;
grant select on public.business_memberships to authenticated;
insert into public.business_memberships(business_id,user_id,role)
  select b.id,o.user_id,'owner' from public.business b cross join public.app_owner o;

create function private.has_business_access(p_business_id uuid, p_owner_only boolean default false)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (select 1 from public.business_memberships
    where business_id=p_business_id and user_id=(select auth.uid())
      and (not p_owner_only or role='owner'));
$$;
revoke all on function private.has_business_access(uuid,boolean) from public,anon;
grant execute on function private.has_business_access(uuid,boolean) to authenticated;

alter table public.invoices disable trigger protect_invoice_record;
do $$ declare t text; begin
  foreach t in array array['customers','invoices','invoice_defaults','invoice_sequences'] loop
    execute format('alter table public.%I add column business_id uuid references public.business(id)',t);
    execute format('update public.%I set business_id = %L::uuid',t,'00000000-0000-4000-8000-000000000001');
    execute format('alter table public.%I alter column business_id set not null',t);
  end loop;
end $$;
alter table public.invoices add column created_by uuid references auth.users(id) on delete set null;
update public.invoices set created_by=(select user_id from public.app_owner);
alter table public.invoices enable trigger protect_invoice_record;
create index invoices_created_by_idx on public.invoices(created_by);
create index customers_business_idx on public.customers(business_id);
create index invoices_business_date_idx on public.invoices(business_id,invoice_date desc);
alter table public.customers add constraint customers_business_id_id_key unique(business_id,id);
alter table public.invoices drop constraint invoices_customer_id_fkey;
alter table public.invoices add constraint invoices_business_customer_fkey
  foreign key(business_id,customer_id) references public.customers(business_id,id);
create index invoices_business_customer_idx on public.invoices(business_id,customer_id);
alter table public.invoices drop constraint invoices_invoice_number_key;
alter table public.invoices add constraint invoices_business_number_key unique(business_id,invoice_number);
drop index public.invoices_legacy_source_key;
create unique index invoices_legacy_source_key on public.invoices(business_id,(legacy_source->>'key')) where legacy_source is not null;
alter table public.invoice_sequences drop constraint invoice_sequences_pkey;
alter table public.invoice_sequences add primary key(business_id,financial_year);
alter table public.invoice_defaults drop constraint invoice_defaults_pkey, drop column id;
alter table public.invoice_defaults add primary key(business_id);
alter table public.invoices drop constraint invoice_number_matches_financial_year;
alter table public.invoices add constraint invoice_number_matches_financial_year check (
  invoice_number ~ ('^[A-Z0-9]{1,16}/' || financial_year || '-' || right((financial_year+1)::text,2)
    || case when legacy_source is null then '/[1-9][0-9]*$' else '/[A-Z]*[1-9][0-9]*$' end)
);

-- Replace every singleton policy. Memberships themselves have no client write grants.
do $$ declare t text; begin
  foreach t in array array['business','customers','invoice_defaults','invoice_sequences','invoices','invoice_items'] loop
    execute format('drop policy owner_access on public.%I',t);
  end loop;
  foreach t in array array['customers','invoice_defaults','invoice_sequences','invoices'] loop
    execute format('create policy business_read on public.%I for select to authenticated using (private.has_business_access(business_id))',t);
  end loop;
end $$;
create policy business_read on public.business for select to authenticated using (private.has_business_access(id));
create policy business_update on public.business for update to authenticated
  using (private.has_business_access(id,true)) with check (private.has_business_access(id,true));
create policy defaults_update on public.invoice_defaults for update to authenticated
  using (private.has_business_access(business_id,true)) with check (private.has_business_access(business_id,true));
create policy customers_insert on public.customers for insert to authenticated with check (private.has_business_access(business_id));
create policy customers_update on public.customers for update to authenticated
  using (private.has_business_access(business_id)) with check (private.has_business_access(business_id));
create policy items_read on public.invoice_items for select to authenticated
  using (exists (select 1 from public.invoices i where i.id=invoice_id));
-- Prevent tenant reassignment and preserve immutable invoice provenance.
revoke update on public.business,public.customers,public.invoice_defaults from authenticated;
grant update(name,gstin,address,state_code,email,phone) on public.business to authenticated;
grant update(name,gstin,address,state_code,shipping,terms) on public.customers to authenticated;
grant update(notes,vehicle_number,item_title,item_hsn,item_unit) on public.invoice_defaults to authenticated;

-- Atomic onboarding is the only public path that creates businesses/memberships.
create function private.create_business(p_business jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in to create a business'; end if;
  -- Serialize duplicate onboarding submissions for the same account.
  perform 1 from auth.users where id=v_user for update;
  if exists(select 1 from public.business_memberships where user_id=v_user) then
    raise exception 'Your account already belongs to a business';
  end if;
  insert into public.business(name,gstin,address,state_code,email,phone)
    values(p_business->>'name',p_business->>'gstin',p_business->>'address',p_business->>'state_code',
      coalesce(p_business->>'email',''),coalesce(p_business->>'phone','')) returning id into v_id;
  insert into public.business_memberships(business_id,user_id,role) values(v_id,v_user,'owner');
  insert into public.invoice_defaults(business_id) values(v_id);
  return v_id;
end $$;
create function public.create_business(p_business jsonb) returns uuid
language sql security invoker set search_path='' as $$ select private.create_business(p_business) $$;
revoke all on function private.create_business(jsonb),public.create_business(jsonb) from public,anon;
grant execute on function private.create_business(jsonb),public.create_business(jsonb) to authenticated;

drop function public.save_business_settings(jsonb,jsonb);
create function public.save_business_settings(p_business_id uuid,p_business jsonb,p_defaults jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if not private.has_business_access(p_business_id,true) then raise exception 'Access denied'; end if;
  update public.business set name=p_business->>'name',gstin=p_business->>'gstin',
    address=p_business->>'address',state_code=p_business->>'state_code',
    email=coalesce(p_business->>'email',''),phone=coalesce(p_business->>'phone','') where id=p_business_id;
  if not found then raise exception 'Business not found'; end if;
  update public.invoice_defaults set notes=coalesce(p_defaults->>'notes',''),
    vehicle_number=coalesce(p_defaults->>'vehicle_number',''),item_title=coalesce(p_defaults->>'item_title',''),
    item_hsn=coalesce(p_defaults->>'item_hsn',''),item_unit=coalesce(p_defaults->>'item_unit','Nos')
    where business_id=p_business_id;
  if not found then raise exception 'Invoice defaults not found'; end if;
end $$;
revoke all on function public.save_business_settings(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.save_business_settings(uuid,jsonb,jsonb) to authenticated;

create or replace function private.save_invoice(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
 v_business_id uuid := (p->>'business_id')::uuid; v_prefix text;
 v_id uuid := (p->>'id')::uuid; v_date date := (p->>'invoice_date')::date;
 v_cancelled timestamptz; v_fy integer; v_number integer; v_label text; v_version integer;
 v_seller jsonb; v_billing jsonb := p->'billing'; v_shipping jsonb := p->'shipping';
 v_sub numeric := 0; v_cgst numeric := 0; v_igst numeric := 0;
 v_transport numeric := (p->>'transport')::numeric;
 v_line jsonb; v_q numeric; v_price numeric;
begin
 if not private.has_business_access(v_business_id) then raise exception 'Access denied'; end if;
 if exists(select 1 from public.invoices where id=v_id and business_id<>v_business_id) then raise exception 'Invoice not found'; end if;
 if not exists(select 1 from public.customers where id=(p->>'customer_id')::uuid and business_id=v_business_id) then raise exception 'Customer not found in this business'; end if;
 if nullif(p->>'customer_id','') is null or v_id is null or v_date is null or v_transport is null or v_transport < 0 or v_transport <> round(v_transport,2) then raise exception 'Invalid invoice details'; end if;
 if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'Add at least one item'; end if;
 if coalesce(trim(v_billing->>'name'),'') = '' or coalesce(trim(v_billing->>'address'),'') = '' or coalesce(v_billing->>'state_code','') !~ '^[0-9]{2}$' then raise exception 'Billing name, address and state code are required'; end if;
 if coalesce(v_billing->>'gstin','') <> '' and (v_billing->>'gstin') !~ '^[0-9]{2}[A-Z0-9]{13}$' then raise exception 'Invalid billing GSTIN'; end if;
 if coalesce(trim(v_shipping->>'name'),'') = '' or coalesce(trim(v_shipping->>'address'),'') = '' or coalesce(v_shipping->>'state_code','') !~ '^[0-9]{2}$' then raise exception 'Shipping name, address and state code are required'; end if;
 select invoice_number,financial_year,version,seller,cancelled_at into v_label,v_fy,v_version,v_seller,v_cancelled from public.invoices where id=v_id and business_id=v_business_id for update;
 if v_cancelled is not null then raise exception 'Cancelled invoices cannot be edited'; end if;
 if v_label is null then
   v_fy := extract(year from v_date)::integer - case when extract(month from v_date)<4 then 1 else 0 end;
   insert into public.invoice_sequences(business_id,financial_year,last_number) values(v_business_id,v_fy,1) on conflict(business_id,financial_year) do update set last_number=public.invoice_sequences.last_number+1 returning last_number into v_number;
   select invoice_prefix into v_prefix from public.business where id=v_business_id;
   v_label := v_prefix||'/'||v_fy||'-'||right((v_fy+1)::text,2)||'/'||v_number;
   select jsonb_build_object('name',b.name,'gstin',b.gstin,'address',b.address,'state_code',b.state_code,'email',b.email,'phone',b.phone) into v_seller from public.business b where id=v_business_id;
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
 insert into public.invoices(business_id,created_by,id,invoice_number,financial_year,invoice_date,customer_id,seller,billing,shipping,po_reference,vehicle_number,eway_number,terms,notes,transport,subtotal,cgst,sgst,igst,total)
 values(v_business_id,auth.uid(),v_id,v_label,v_fy,v_date,(p->>'customer_id')::uuid,v_seller,v_billing,v_shipping,coalesce(p->>'po_reference',''),coalesce(p->>'vehicle_number',''),coalesce(p->>'eway_number',''),coalesce(p->>'terms',''),coalesce(p->>'notes',''),v_transport,v_sub,v_cgst,v_cgst,v_igst,v_sub+v_cgst*2+v_igst+v_transport)
 on conflict(id) do update set invoice_date=excluded.invoice_date,customer_id=excluded.customer_id,billing=excluded.billing,shipping=excluded.shipping,po_reference=excluded.po_reference,vehicle_number=excluded.vehicle_number,eway_number=excluded.eway_number,terms=excluded.terms,notes=excluded.notes,transport=excluded.transport,subtotal=excluded.subtotal,cgst=excluded.cgst,sgst=excluded.sgst,igst=excluded.igst,total=excluded.total,version=public.invoices.version+1,updated_at=now() where public.invoices.business_id=v_business_id;
 if not found then raise exception 'Invoice not found'; end if;
 delete from public.invoice_items where invoice_id=v_id;
 insert into public.invoice_items(invoice_id,position,title,description,hsn,quantity,unit,unit_price)
 select v_id,ordinality::integer,value->>'title',coalesce(value->>'description',''),coalesce(nullif(btrim(value->>'hsn'),''),''),(value->>'quantity')::numeric,value->>'unit',(value->>'unit_price')::numeric from jsonb_array_elements(p->'items') with ordinality;
 return v_id;
end $$;

create or replace function private.cancel_invoice(p_id uuid,p_reason text,p_version integer) returns void language plpgsql security definer set search_path='' as $$
declare v_row public.invoices%rowtype;
begin
 if p_reason is null or length(trim(p_reason))=0 or length(p_reason)>1000 then raise exception 'Enter a cancellation reason (up to 1000 characters)'; end if;
 select * into v_row from public.invoices where id=p_id for update;
 if not private.has_business_access(v_row.business_id) then raise exception 'Access denied'; end if;
 if not found then raise exception 'Invoice not found'; end if;
 if v_row.cancelled_at is not null then return; end if;
 if v_row.version is distinct from p_version then raise exception 'This invoice changed. Reopen it before cancelling'; end if;
 update public.invoices set cancelled_at=now(),cancelled_by=auth.uid(),cancellation_reason=trim(p_reason),updated_at=now(),version=version+1 where id=p_id;
end $$;

create or replace function private.guard_invoice_record() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'Saved invoices must be cancelled, not deleted'; end if;
 if new.id is distinct from old.id or new.business_id is distinct from old.business_id
   or (new.created_by is distinct from old.created_by and new.created_by is not null) or new.seller is distinct from old.seller
   or new.invoice_number is distinct from old.invoice_number or new.financial_year is distinct from old.financial_year
 then raise exception 'Invoice ownership, creator, seller, number and financial year cannot be changed'; end if;
 if old.cancelled_at is not null and new is distinct from old then raise exception 'Cancelled invoices cannot be edited'; end if;
 return new;
end $$;
-- The singleton authorization table is no longer used.
drop table public.app_owner;
