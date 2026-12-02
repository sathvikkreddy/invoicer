alter table public.invoice_items add constraint finite_item_numbers check (
 quantity <> 'NaN'::numeric and unit_price <> 'NaN'::numeric
);
alter table public.invoices add constraint finite_invoice_numbers check (
 transport <> 'NaN'::numeric and subtotal <> 'NaN'::numeric and
 cgst <> 'NaN'::numeric and sgst <> 'NaN'::numeric and
 igst <> 'NaN'::numeric and total <> 'NaN'::numeric
);
