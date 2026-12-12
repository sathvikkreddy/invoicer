drop trigger snapshot_purchase_supplier on public.purchases;
drop function private.snapshot_purchase_supplier();
alter table public.purchases
  drop column supplier_name,
  drop column supplier_gstin;
