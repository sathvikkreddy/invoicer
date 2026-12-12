alter table public.purchases add column supplier_id uuid;

-- Match existing bills only when the business has one unambiguous customer.
with matches as (
  select p.id, (array_agg(c.id))[1] as supplier_id
  from public.purchases p
  join public.customers c on c.business_id = p.business_id
    and case when nullif(trim(p.supplier_gstin), '') is not null
      then upper(trim(c.gstin)) = upper(trim(p.supplier_gstin))
      else lower(trim(c.name)) = lower(trim(p.supplier_name)) end
  group by p.id having count(*) = 1
)
update public.purchases p set supplier_id = m.supplier_id from matches m where p.id = m.id;

alter table public.purchases
  alter column supplier_id set not null,
  add foreign key (business_id, supplier_id) references public.customers(business_id, id);
create index purchases_customer_date_idx on public.purchases(business_id, supplier_id, purchase_date);

-- Preserve the supplier details at billing time for ledger display.
create function private.snapshot_purchase_supplier() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.supplier_id = old.supplier_id then
    return new;
  end if;
  select c.name, c.gstin into strict new.supplier_name, new.supplier_gstin
    from public.customers c where c.business_id = new.business_id and c.id = new.supplier_id;
  return new;
end $$;
create trigger snapshot_purchase_supplier before insert or update of supplier_id on public.purchases
  for each row execute function private.snapshot_purchase_supplier();

revoke update(supplier_name, supplier_gstin) on public.purchases from authenticated;
grant update(supplier_id) on public.purchases to authenticated;
