-- Bootstrap an empty, disposable PostgreSQL test database only.
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
grant usage on schema auth to authenticated;
-- Emulate the signature installed in the real Trading Research Lab Supabase project.
-- An incompatible CREATE OR REPLACE must fail the CI migration test.
create function public.lab_my_workspaces()
returns table(workspace_id uuid, joined_at timestamptz)
language sql stable as $ select null::uuid, null::timestamptz where false; $;

insert into auth.users values
 ('00000000-0000-0000-0000-000000000001'),
 ('00000000-0000-0000-0000-000000000002'),
 ('00000000-0000-0000-0000-000000000003');
