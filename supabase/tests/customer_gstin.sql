-- Temporary fixture data is rolled back.
begin;
insert into auth.users(id,email) select '11111111-1111-4111-8111-111111111111','invoice-test@example.invalid' where not exists(select 1 from public.app_owner);
insert into public.app_owner(user_id) select '11111111-1111-4111-8111-111111111111' where not exists(select 1 from public.app_owner);
select set_config('request.jwt.claim.sub',(select user_id::text from public.app_owner),true);
set local role authenticated;
do $$ declare c uuid;
begin
 begin insert into public.customers(name,address,state_code,gstin) values('GSTIN test','Test','36',''); raise exception 'Empty GSTIN accepted';exception when check_violation then null;end;
 begin insert into public.customers(name,address,state_code,gstin) values('GSTIN test','Test','36','   '); raise exception 'Blank GSTIN accepted';exception when check_violation then null;end;
 begin insert into public.customers(name,address,state_code) values('GSTIN test','Test','36'); raise exception 'Missing GSTIN accepted';exception when not_null_violation then null;end;
 begin insert into public.customers(name,address,state_code,gstin) values('GSTIN test','Test','36','36SHORT'); raise exception 'Malformed GSTIN accepted';exception when check_violation then null;end;
 insert into public.customers(name,address,state_code,gstin) values('GSTIN test','Test','36','36ABCDE1234F1Z5') returning id into c;
 begin update public.customers set gstin='' where id=c;raise exception 'GSTIN removal accepted';exception when check_violation then null;end;
end $$;
rollback;
