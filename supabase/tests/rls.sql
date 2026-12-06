-- Run after migrations in a disposable Supabase local database:
--   supabase test db
create extension if not exists pgtap with schema extensions;
begin;
select plan(4);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-one@example.test', 'not-a-real-password-hash', now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-two@example.test', 'not-a-real-password-hash', now(), '{"provider":"email","providers":["email"]}', '{}')
on conflict (id) do nothing;

insert into public.email_analyses (id, user_id, source, subject, verdict, risk_score, coverage_percent, summary)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'text', 'Owner one', 'SAFE', 10, 50, 'test'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'text', 'Owner two', 'SAFE', 10, 50, 'test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is((select count(*) from public.email_analyses), 1::bigint, 'authenticated user sees only their own analyses');
select is((with removed as (delete from public.email_analyses where id = '20000000-0000-4000-8000-000000000002' returning id) select count(*) from removed), 0::bigint, 'authenticated user cannot delete another owner record');
select throws_ok(
  $$insert into public.email_analyses (user_id, source, verdict, risk_score, coverage_percent, summary) values ('10000000-0000-4000-8000-000000000001', 'text', 'SAFE', 0, 0, 'forged')$$,
  '42501', null, 'authenticated users cannot forge analysis records'
);
reset role;
select is((select count(*) from public.email_analyses where id = '20000000-0000-4000-8000-000000000002'), 1::bigint, 'other owner record remains after unauthorized delete');

select * from finish();
rollback;
