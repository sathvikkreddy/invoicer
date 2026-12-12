begin;
insert into auth.users(id,email) values ('abee0000-0000-4000-8000-000000000001','finance@example.invalid');
select set_config('request.jwt.claim.sub','abee0000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare
  business uuid := public.create_business('{"name":"Finance","gstin":"36ABCDE1234F1Z5","address":"Test","state_code":"36"}');
  buyer uuid;
  bill uuid := gen_random_uuid();
  receipt uuid;
begin
  insert into public.customers(business_id,name,gstin,address,state_code)
    values(business,'Buyer','36ABCDE1234F1Z5','Test','36') returning id into buyer;
  perform public.save_invoice(jsonb_build_object('business_id',business,'id',bill,'invoice_date','2026-12-07',
    'customer_id',buyer,'billing','{"name":"Buyer","address":"Test","state_code":"36"}'::jsonb,
    'shipping','{"name":"Buyer","address":"Test","state_code":"36"}'::jsonb,
    'transport','0','items','[{"title":"Item","quantity":"1","unit_price":"100","unit":"Nos"}]'::jsonb));
  insert into public.payments(business_id,customer_id,payment_date,amount)
    values(business,buyer,current_date,50) returning id into receipt;
  update public.payments set invoice_id=bill where id=receipt;
  if not found then raise exception 'Could not link the receipt'; end if;
  insert into public.customers(business_id,name,gstin,address,state_code)
    values(business,'Second buyer','36ABCDE1234F1Z6','Test','36') returning id into buyer;
  begin
    update public.payments set customer_id=buyer where id=receipt;
    raise exception 'Mismatched buyer accepted';
  exception when foreign_key_violation then null;
  end;
  insert into public.purchases(business_id,purchase_date,invoice_number,supplier_id,taxable_amount,cgst,sgst,total)
    values(business,current_date,'820',buyer,10120,910.80,910.80,11942);
  if not exists(select from public.purchases where supplier_id=buyer) then
    raise exception 'Purchase should reference the selected customer';
  end if;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  if exists(select from public.payments) or exists(select from public.purchases) then
    raise exception 'Unrelated user can see financial records';
  end if;
end $$;
rollback;
