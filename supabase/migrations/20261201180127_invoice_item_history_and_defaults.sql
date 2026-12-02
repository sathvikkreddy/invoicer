-- App defaults are separate from the seller snapshot stored on invoices.
create table public.invoice_defaults (
  id boolean primary key default true check (id),
  notes text not null default '',
  vehicle_number text not null default '',
  item_title text not null default '',
  item_hsn text not null default '' check (item_hsn = '' or item_hsn ~ '^[0-9]{4,8}$'),
  item_unit text not null default 'Nos' check (item_unit in ('Nos','Kgs'))
);
insert into public.invoice_defaults (id) values (true);
alter table public.invoice_defaults enable row level security;
create policy owner_access on public.invoice_defaults for all to authenticated
using (exists (select 1 from public.app_owner where user_id = (select auth.uid())))
with check (exists (select 1 from public.app_owner where user_id = (select auth.uid())));
revoke all on public.invoice_defaults from public, anon, authenticated;
grant select, update on public.invoice_defaults to authenticated;

-- One transaction saves seller settings and invoice defaults together, under existing RLS.
create function public.save_business_settings(p_business jsonb, p_defaults jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.app_owner where user_id = auth.uid()) then
    raise exception 'Access denied';
  end if;
  update public.business set
    name = p_business->>'name', gstin = p_business->>'gstin',
    address = p_business->>'address', state_code = p_business->>'state_code',
    email = coalesce(p_business->>'email',''), phone = coalesce(p_business->>'phone','')
  where id;
  if not found then raise exception 'Business settings not found'; end if;
  update public.invoice_defaults set
    notes = coalesce(p_defaults->>'notes',''), vehicle_number = coalesce(p_defaults->>'vehicle_number',''),
    item_title = coalesce(p_defaults->>'item_title',''), item_hsn = coalesce(p_defaults->>'item_hsn',''),
    item_unit = coalesce(p_defaults->>'item_unit','Nos')
  where id;
  if not found then raise exception 'Invoice defaults not found'; end if;
end $$;
revoke all on function public.save_business_settings(jsonb,jsonb) from public,anon;
grant execute on function public.save_business_settings(jsonb,jsonb) to authenticated;

-- Search all saved invoice history for this billed customer, without the list's 1,000-invoice cap.
-- Full editable item variants are deduplicated; the most recently saved occurrence is shown.
create function public.search_invoice_items(
  p_customer_id uuid, p_field text, p_query text, p_offset integer default 0, p_limit integer default 25
) returns table (
  title text, description text, hsn text, quantity numeric, unit text, unit_price numeric,
  invoice_number text, invoice_date date
) language sql stable security invoker set search_path = '' as $$
  select d.title, d.description, d.hsn, d.quantity, d.unit, d.unit_price, d.invoice_number, d.invoice_date
  from (
    select distinct on (ii.title, ii.description, ii.hsn, ii.quantity, ii.unit, ii.unit_price)
      ii.title, ii.description, ii.hsn, ii.quantity, ii.unit, ii.unit_price,
      i.invoice_number, i.invoice_date, i.updated_at, i.id, ii.position
    from public.invoices i join public.invoice_items ii on ii.invoice_id = i.id
    where i.customer_id = p_customer_id and p_field in ('title','description')
      and length(btrim(p_query)) > 0
      and strpos(lower(case when p_field = 'title' then ii.title else ii.description end), lower(btrim(p_query))) > 0
    order by ii.title, ii.description, ii.hsn, ii.quantity, ii.unit, ii.unit_price,
      i.invoice_date desc, i.updated_at desc, i.id desc, ii.position
  ) d
  order by d.invoice_date desc, d.updated_at desc, d.id desc, d.position,
    d.title, d.description, d.hsn, d.quantity, d.unit, d.unit_price
  limit greatest(1, least(coalesce(p_limit,25),100)) offset greatest(coalesce(p_offset,0),0);
$$;
revoke all on function public.search_invoice_items(uuid,text,text,integer,integer) from public,anon;
grant execute on function public.search_invoice_items(uuid,text,text,integer,integer) to authenticated;
