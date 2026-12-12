-- Temporary fixture data is rolled back.
begin;
insert into auth.users(id,email) values('11111111-1111-4111-8111-111111111111','invoice-test@example.invalid') on conflict(id) do nothing;
insert into public.business_memberships(business_id,user_id,role)
 values('00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','owner') on conflict do nothing;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ declare c uuid;
begin
 begin insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','GSTIN test','Test','36',''); raise exception 'Empty GSTIN accepted';exception when check_violation then null;end;
 begin insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','GSTIN test','Test','36','   '); raise exception 'Blank GSTIN accepted';exception when check_violation then null;end;
 begin insert into public.customers(business_id,name,address,state_code) values('00000000-0000-4000-8000-000000000001','GSTIN test','Test','36'); raise exception 'Missing GSTIN accepted';exception when not_null_violation then null;end;
 begin insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','GSTIN test','Test','36','36SHORT'); raise exception 'Malformed GSTIN accepted';exception when check_violation then null;end;
 insert into public.customers(business_id,name,address,state_code,gstin) values('00000000-0000-4000-8000-000000000001','GSTIN test','Test','36','36ABCDE1234F1Z5') returning id into c;
 begin update public.customers set gstin='' where id=c;raise exception 'GSTIN removal accepted';exception when check_violation then null;end;
end $$;
rollback;
