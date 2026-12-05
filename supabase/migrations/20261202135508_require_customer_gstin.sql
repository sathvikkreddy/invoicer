-- Require GSTIN for every customer insert/update, including direct API writes.
alter table public.customers alter column gstin drop default;
alter table public.customers drop constraint customers_gstin_check;
alter table public.customers add constraint customers_gstin_check
  check (gstin ~ '^[0-9]{2}[A-Z0-9]{13}$');
