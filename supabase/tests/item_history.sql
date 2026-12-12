-- Synthetic records and settings changes roll back, including invoice sequences.
begin;
insert into auth.users(id,email) values('11111111-1111-4111-8111-111111111111','invoice-test@example.invalid') on conflict(id) do nothing;
insert into public.business_memberships(business_id,user_id,role)
 values('00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','owner') on conflict do nothing;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$
declare a uuid; b uuid; p jsonb; n integer; saved_business jsonb; saved_defaults jsonb;
begin
 insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','History test A','Test','36','36ABCDE1234F1Z5') returning id into a;
 insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','History test B','Test','36','36ABCDE1234F1Z5') returning id into b;
 p:=jsonb_build_object('business_id','00000000-0000-4000-8000-000000000001','invoice_date','2096-12-01','customer_id',a,'billing',jsonb_build_object('name','Test','address','Test','state_code','36'),'shipping',jsonb_build_object('name','Test','address','Test','state_code','36'),'transport','0','items',jsonb_build_array(jsonb_build_object('title','HDPE SACKS','description','Plain Bags','hsn','39239090','quantity','10','unit','Nos','unit_price','24.75')));
 perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid()));
 perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid(),'invoice_date','2096-12-02'));
 perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid(),'customer_id',b));
 select count(*) into n from public.search_invoice_items(a,'description','plain');
 if n<>1 then raise exception 'Customer isolation or duplicate suppression failed: %',n; end if;
 if not exists(select 1 from public.search_invoice_items(a,'description','PLAIN') where invoice_date='2096-12-02' and title='HDPE SACKS' and quantity=10 and unit_price=24.75 and unit='Nos' and hsn='39239090') then raise exception 'Newest full variant or case insensitive search failed'; end if;
 if exists(select 1 from public.search_invoice_items(a,'title','Plain')) then raise exception 'Title search matched description'; end if;
 if exists(select 1 from public.search_invoice_items(a,'description','%')) then raise exception 'Search treated percent as wildcard'; end if;
 if exists(select 1 from public.search_invoice_items(a,'description','   ')) then raise exception 'Blank search returned suggestions'; end if;
 for n in 1..26 loop
  perform public.save_invoice(p||jsonb_build_object('id',gen_random_uuid(),'items',jsonb_build_array(jsonb_build_object('title','HDPE VARIANT '||n,'description','Plain Bags','hsn','39239090','quantity','10','unit','Nos','unit_price',n))));
 end loop;
 if (select count(*) from public.search_invoice_items(a,'description','plain',0,25))<>25 or (select count(*) from public.search_invoice_items(a,'description','plain',25,25))<>2 then raise exception 'History pagination failed'; end if;
 select to_jsonb(business)-'id' into saved_business from public.business where id='00000000-0000-4000-8000-000000000001';
 select to_jsonb(invoice_defaults)-'id' into saved_defaults from public.invoice_defaults where business_id='00000000-0000-4000-8000-000000000001';
 perform public.save_business_settings('00000000-0000-4000-8000-000000000001',saved_business,saved_defaults||'{"notes":"Test notes","vehicle_number":"TS00XX0000","item_title":"Default test item","item_hsn":"39239090","item_unit":"Kgs"}'::jsonb);
 if not exists(select 1 from public.invoice_defaults where notes='Test notes' and item_unit='Kgs') then raise exception 'Defaults did not save'; end if;
 if exists(select 1 from public.invoices where customer_id=a and seller ? 'invoice_defaults') then raise exception 'Defaults contaminated seller snapshots'; end if;
 begin
  perform public.save_business_settings('00000000-0000-4000-8000-000000000001',saved_business||'{"name":"SHOULD ROLLBACK"}'::jsonb,saved_defaults||'{"item_unit":"Bad"}'::jsonb);
  raise exception 'Invalid defaults accepted';
 exception when check_violation then null;
 end;
 if exists(select 1 from public.business where name='SHOULD ROLLBACK') then raise exception 'Partial settings write escaped transaction'; end if;
 perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
 if exists(select 1 from public.invoice_defaults) or exists(select 1 from public.search_invoice_items(a,'description','plain')) then raise exception 'Non-owner can read defaults or history'; end if;
 begin perform public.save_business_settings('00000000-0000-4000-8000-000000000001',saved_business,saved_defaults);raise exception 'Non-owner settings write allowed';exception when raise_exception then if SQLERRM='Non-owner settings write allowed' then raise;end if;end;
end $$;
rollback;
