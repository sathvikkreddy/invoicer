-- A receipt may be posted to the customer's account before an invoice is identified.
alter table public.invoices add unique (business_id, customer_id, id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  customer_id uuid not null,
  invoice_id uuid,
  payment_date date not null,
  -- Positive receipts and negative account adjustments follow the workbook convention.
  amount numeric(14,2) not null check (amount <> 0 and amount <> 'NaN'),
  payment_method text,
  received_to text,
  created_at timestamptz not null default now(),
  foreign key (business_id, customer_id) references public.customers(business_id, id),
  foreign key (business_id, customer_id, invoice_id) references public.invoices(business_id, customer_id, id)
);
create index payments_customer_date_idx on public.payments(business_id, customer_id, payment_date);
create index payments_invoice_idx on public.payments(invoice_id) where invoice_id is not null;

-- Preserve the supplier and amounts as printed on each incoming bill.
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business(id),
  purchase_date date not null,
  invoice_number text not null check (btrim(invoice_number) <> ''),
  supplier_name text not null check (btrim(supplier_name) <> ''),
  supplier_gstin text,
  taxable_amount numeric(14,2) not null check (taxable_amount >= 0 and taxable_amount <> 'NaN'),
  cgst numeric(14,2) not null default 0 check (cgst >= 0 and cgst <> 'NaN'),
  sgst numeric(14,2) not null default 0 check (sgst >= 0 and sgst <> 'NaN'),
  igst numeric(14,2) not null default 0 check (igst >= 0 and igst <> 'NaN'),
  -- The workbook records the supplier's rounded total separately from the tax components.
  total numeric(14,2) not null check (total >= 0 and total <> 'NaN'),
  created_at timestamptz not null default now()
);
create index purchases_business_date_idx on public.purchases(business_id, purchase_date);

do $$
declare
  relation_name text;
begin
  foreach relation_name in array array['payments', 'purchases'] loop
    execute format('alter table public.%I enable row level security', relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated', relation_name);
    execute format('grant select, insert on public.%I to authenticated', relation_name);
    execute format('create policy business_read on public.%I for select to authenticated
      using (private.has_business_access(business_id))', relation_name);
    execute format('create policy business_insert on public.%I for insert to authenticated
      with check (private.has_business_access(business_id))', relation_name);
  end loop;
end $$;

grant update(customer_id, invoice_id, payment_date, amount, payment_method, received_to)
  on public.payments to authenticated;
create policy business_update on public.payments for update to authenticated
  using (private.has_business_access(business_id))
  with check (private.has_business_access(business_id));

grant update(purchase_date, invoice_number, supplier_name, supplier_gstin, taxable_amount, cgst, sgst, igst, total)
  on public.purchases to authenticated;
create policy business_update on public.purchases for update to authenticated
  using (private.has_business_access(business_id))
  with check (private.has_business_access(business_id));
