-- Runs in a transaction and leaves no users, invoices, customers, or sequences behind.
begin;
insert into auth.users(id,email) values('11111111-1111-4111-8111-111111111111','invoice-test@example.invalid') on conflict(id) do nothing;
insert into public.business_memberships(business_id,user_id,role)
 values('00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','owner') on conflict do nothing;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$
declare c uuid; i uuid := gen_random_uuid(); j uuid := gen_random_uuid(); k uuid := gen_random_uuid(); p jsonb; n integer;
begin
 insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','Test customer','Test address','36','36ABCDE1234F1Z5') returning id into c;
 p:=jsonb_build_object('business_id','00000000-0000-4000-8000-000000000001','id',i,'invoice_date','2098-03-31','customer_id',c,'billing',jsonb_build_object('name','Test','address','Test','state_code','36'),'shipping',jsonb_build_object('name','Test','address','Test','state_code','37'),'transport','100.25','items',jsonb_build_array(jsonb_build_object('title','Liners','hsn','','quantity','1.25','unit','Kgs','unit_price','100.01')));
 perform public.save_invoice(p);
 if not exists(select 1 from public.invoices where id=i and subtotal=125.01 and cgst=20.27 and sgst=20.27 and igst=0 and total=265.80 and invoice_number='SLNP/2097-98/1') then raise exception 'Intra-state calculation or fiscal year failed'; end if;
 p:=p||jsonb_build_object('version',1,'transport','0');
 perform public.save_invoice(p);
 if not exists(select 1 from public.invoices where id=i and version=2 and total=147.51 and invoice_number='SLNP/2097-98/1') then raise exception 'Edit failed'; end if;
 begin perform public.save_invoice(p);raise exception 'Stale write accepted';exception when raise_exception then if SQLERRM='Stale write accepted' then raise;end if;end;
 begin perform public.save_invoice(p||jsonb_build_object('version',2,'invoice_date','2098-04-01'));raise exception 'Financial year change accepted';exception when raise_exception then if SQLERRM='Financial year change accepted' then raise;end if;end;
 p:=p||jsonb_build_object('id',j,'invoice_date','2098-04-01','billing',jsonb_build_object('name','Test','address','Test','state_code','37'));
 perform public.save_invoice(p);
 if not exists(select 1 from public.invoices where id=j and cgst=0 and sgst=0 and igst=22.50 and total=147.51 and invoice_number='SLNP/2098-99/1') then raise exception 'Inter-state calculation or April reset failed';end if;
 perform public.cancel_invoice(j,'Order cancelled',1);
 perform public.cancel_invoice(j,'Do not overwrite the first reason',1);
 begin perform public.save_invoice(p||jsonb_build_object('version',2));raise exception 'Cancelled edit accepted';exception when raise_exception then if SQLERRM='Cancelled edit accepted' then raise;end if;end;
 if not exists(select 1 from public.invoices where id=j and cancelled_at is not null and cancellation_reason='Order cancelled' and invoice_number='SLNP/2098-99/1' and total=147.51) then raise exception 'Cancellation did not preserve data';end if;
 perform public.save_invoice(p||jsonb_build_object('id',k));
 if not exists(select 1 from public.invoices where id=k and invoice_number='SLNP/2098-99/2') then raise exception 'Cancelled number was reused';end if;
 for n in 3..10 loop perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid()));end loop;
 begin perform public.cancel_invoice(k,'Wrong version',99);raise exception 'Stale cancellation accepted';exception when raise_exception then if SQLERRM='Stale cancellation accepted' then raise;end if;end;
 begin perform public.cancel_invoice(k,' ',1);raise exception 'Empty reason accepted';exception when raise_exception then if SQLERRM='Empty reason accepted' then raise;end if;end;
 perform public.cancel_invoice(k,'Cancel invoice 2 after invoice 10',1);
 perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid()));
 if not exists(select 1 from public.invoices where invoice_number='SLNP/2098-99/11') or not exists(select 1 from public.invoices where id=k and cancelled_at is not null and invoice_number='SLNP/2098-99/2') then raise exception 'Cancellation changed numbering';end if;
 perform set_config('test.invoice_id',i::text,true);
 begin perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid(),'items',jsonb_build_array(jsonb_build_object('title','Bad','hsn','39201012','quantity','1.001','unit','Kgs','unit_price','100'))));raise exception 'Invalid precision accepted';exception when raise_exception then if SQLERRM='Invalid precision accepted' then raise;end if;end;
 begin update public.invoices set total=0 where id=i;raise exception 'Direct total tampering allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
 if exists(select 1 from public.invoices) or exists(select 1 from public.customers) or exists(select 1 from public.business) then raise exception 'Non-owner can read data';end if;
 begin perform public.cancel_invoice(k,'Unauthorized',2);raise exception 'Non-owner cancellation allowed';exception when raise_exception then if SQLERRM='Non-owner cancellation allowed' then raise;end if;end;
 begin perform public.save_invoice(p);raise exception 'Non-owner write allowed';exception when raise_exception then if SQLERRM='Non-owner write allowed' then raise;end if;end;
end $$;
reset role;
do $$ declare v_id uuid := current_setting('test.invoice_id')::uuid;
begin
 begin update public.invoices set invoice_number='SLNP/2097-98/999' where id=v_id;raise exception 'Number changed';exception when raise_exception then if SQLERRM='Number changed' then raise;end if;end;
 begin update public.invoices set financial_year=2098 where id=v_id;raise exception 'FY changed';exception when raise_exception then if SQLERRM='FY changed' then raise;end if;end;
 begin update public.invoices set invoice_date='2098-04-01' where id=v_id;raise exception 'Cross-year date accepted';exception when check_violation then null;end;
 update public.invoices set invoice_date='2097-04-01' where id=v_id;
 update public.invoices set invoice_date='2098-03-31' where id=v_id;
 begin delete from public.invoices where id=v_id;raise exception 'Deletion accepted';exception when raise_exception then if SQLERRM='Deletion accepted' then raise;end if;end;
end $$;
rollback;
