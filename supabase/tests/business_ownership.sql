-- Run as the database owner. Every fixture and mutation rolls back.
begin;
insert into auth.users(id,email) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','business-a@example.invalid'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','business-b@example.invalid'),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','member@example.invalid');
create function pg_temp.assert(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception '%',message; end if; end $$;
create function pg_temp.denied(statement text) returns void language plpgsql as $$
begin
 begin execute statement;
 exception when insufficient_privilege or raise_exception or foreign_key_violation or not_null_violation or check_violation then return;
 end;
 raise exception 'Unauthorized operation succeeded: %',statement;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
set local role authenticated;
select pg_temp.assert(not exists(select 1 from public.business),'New account can read existing businesses');
select pg_temp.denied($q$select public.create_business('{"name":"Invalid"}')$q$);
select pg_temp.assert(not exists(select 1 from public.business_memberships),'Failed onboarding left a membership');
select set_config('test.business_a',public.create_business('{"name":"Business A","gstin":"36ABCDE1234F1Z5","address":"Address A","state_code":"36"}')::text,true);
select pg_temp.assert((select count(*)=1 from public.invoice_defaults),'Onboarding did not create defaults');
select pg_temp.denied($q$select public.create_business('{"name":"Duplicate"}')$q$);
insert into public.customers(business_id,name,gstin,address,state_code)
 values(current_setting('test.business_a')::uuid,'Customer A','36ABCDE1234F1Z5','Test','36');
select set_config('test.customer_a',(select id::text from public.customers),true);
select set_config('test.payload', jsonb_build_object(
 'business_id',current_setting('test.business_a'),'id',gen_random_uuid(),
 'customer_id',current_setting('test.customer_a'),'invoice_date','2088-05-01',
 'billing',jsonb_build_object('name','Buyer','address','Test','state_code','36'),
 'shipping',jsonb_build_object('name','Buyer','address','Test','state_code','36'),
 'transport','0','created_by','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
 'items',jsonb_build_array(jsonb_build_object('title','Business A item','quantity','1','unit_price','100','unit','Nos'))
)::text,true);
select public.save_invoice(current_setting('test.payload')::jsonb);
select pg_temp.assert((select invoice_number='INV/2088-89/1' and created_by=auth.uid() from public.invoices),'Number or trusted creator is incorrect');
select set_config('test.invoice_a',(select id::text from public.invoices),true);
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select pg_temp.assert(not exists(select 1 from public.invoices) and not exists(select 1 from public.customers)
 and not exists(select 1 from public.invoice_defaults) and not exists(select 1 from public.invoice_items)
 and not exists(select 1 from public.invoice_sequences),'Business A data leaked to unassociated account');
select set_config('test.business_b',public.create_business('{"name":"Business B","gstin":"36ABCDE1234F1Z5","address":"Address B","state_code":"36"}')::text,true);
insert into public.customers(business_id,name,gstin,address,state_code)
 values(current_setting('test.business_b')::uuid,'Customer B','36ABCDE1234F1Z5','Test','36');
select set_config('test.customer_b',(select id::text from public.customers),true);
select pg_temp.denied(format('select public.save_invoice(%L::jsonb)',current_setting('test.payload')));
select pg_temp.denied(format('select public.save_invoice(%L::jsonb)',
 (current_setting('test.payload')::jsonb||jsonb_build_object('business_id',current_setting('test.business_b'),'id',gen_random_uuid()))::text));
-- Even with a valid customer, guessing an existing invoice UUID cannot overwrite it.
select pg_temp.denied(format('select public.save_invoice(%L::jsonb)',
 (current_setting('test.payload')::jsonb||jsonb_build_object('business_id',current_setting('test.business_b'),'customer_id',current_setting('test.customer_b')))::text));
select pg_temp.denied(format('select public.cancel_invoice(%L::uuid,%L,1)',current_setting('test.invoice_a'),'Foreign cancellation'));
select pg_temp.denied(format('select public.save_business_settings(%L::uuid,%L::jsonb,%L::jsonb)',current_setting('test.business_a'),'{}','{}'));
select pg_temp.denied(format('insert into public.customers(business_id,name,gstin,address,state_code) values(%L,%L,%L,%L,%L)',current_setting('test.business_a'),'Foreign','36ABCDE1234F1Z5','Test','36'));
select pg_temp.denied(format('update public.customers set business_id=%L',current_setting('test.business_a')));
select pg_temp.denied(format('insert into public.business_memberships(business_id,user_id,role) values(%L,%L,%L)',current_setting('test.business_a'),auth.uid(),'owner'));
select pg_temp.assert(not exists(select 1 from public.search_invoice_items(current_setting('test.customer_a')::uuid,'title','Business A')),'Item history crossed businesses');
select public.save_invoice(current_setting('test.payload')::jsonb||jsonb_build_object(
 'id',gen_random_uuid(),'business_id',current_setting('test.business_b'),'customer_id',current_setting('test.customer_b')));
select pg_temp.assert((select count(*)=1 and min(invoice_number)='INV/2088-89/1' from public.invoices),'Numbering is not independent per business');
-- Provision a member as an admin: joining and approvals intentionally have no client API yet.
reset role;
insert into public.business_memberships(business_id,user_id,role)
 values(current_setting('test.business_a')::uuid,'cccccccc-cccc-4ccc-8ccc-cccccccccccc','member');
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
set local role authenticated;
select pg_temp.assert((select count(*)=1 from public.invoices),'Business member cannot read shared invoices');
select pg_temp.denied(format('select public.save_business_settings(%L::uuid,%L::jsonb,%L::jsonb)',current_setting('test.business_a'),'{}','{}'));
select public.save_invoice(current_setting('test.payload')::jsonb||jsonb_build_object('version',1,'created_by',auth.uid()));
select pg_temp.assert((select created_by='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid and version=2 from public.invoices),'Member edit changed invoice creator');
select public.save_invoice(current_setting('test.payload')::jsonb||jsonb_build_object('id',gen_random_uuid()));
select pg_temp.assert(exists(select 1 from public.invoices where created_by=auth.uid() and invoice_number='INV/2088-89/2'),'Member invoice does not belong to the shared business');
select public.cancel_invoice(current_setting('test.invoice_a')::uuid,'Member cancelled',2);
select pg_temp.assert(exists(select 1 from public.invoices where cancelled_by=auth.uid()),'Cancellation audit is missing');
set local role anon;
select pg_temp.denied('select * from public.business');
select pg_temp.denied('select * from public.business_memberships');
select pg_temp.denied($q$select public.create_business('{}')$q$);
select pg_temp.denied($q$select public.save_invoice('{}')$q$);
reset role;
rollback;
