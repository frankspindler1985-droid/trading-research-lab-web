begin;
-- Trading Research Lab: private family workspace schema.
-- Run in a private Supabase project SQL editor; NEVER publish your CSV data or service-role key.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.lab_workspaces (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.lab_members (
  workspace_id uuid not null references public.lab_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role='editor'),
  joined_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);
create table if not exists public.lab_docs (
  workspace_id uuid not null references public.lab_workspaces(id) on delete cascade,
  doc_key text not null check (doc_key in ('orders','ledger','journal','metrics')),
  payload jsonb not null default '[]'::jsonb,
  version int not null default 0,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now(),
  primary key(workspace_id,doc_key)
);
create table if not exists public.lab_invitations (
  code_hash text primary key,
  workspace_id uuid not null references public.lab_workspaces(id) on delete cascade,
  expires_at timestamptz not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
-- Upgrade installations created before volume references were introduced.
alter table public.lab_docs drop constraint if exists lab_docs_doc_key_check;
alter table public.lab_docs add constraint lab_docs_doc_key_check
  check (doc_key in ('orders','ledger','journal','metrics'));
insert into public.lab_docs(workspace_id,doc_key,payload)
  select id,'metrics','{}'::jsonb from public.lab_workspaces
  on conflict (workspace_id,doc_key) do nothing;
alter table public.lab_workspaces enable row level security;
alter table public.lab_members enable row level security;
alter table public.lab_docs enable row level security;
alter table public.lab_invitations enable row level security;
revoke all on public.lab_workspaces,public.lab_members,public.lab_docs,public.lab_invitations from anon;
revoke all on public.lab_workspaces,public.lab_members,public.lab_docs,public.lab_invitations from authenticated;
grant select on public.lab_docs to authenticated;
-- Access checks happen inside a SECURITY DEFINER function to avoid recursive RLS on membership.
create or replace function public.lab_is_member(w uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lab_members m where m.workspace_id=w and m.user_id=auth.uid());
$$;
revoke all on function public.lab_is_member(uuid) from public;
grant execute on function public.lab_is_member(uuid) to authenticated;
drop policy if exists "members read shared documents" on public.lab_docs;
create policy "members read shared documents" on public.lab_docs
  for select to authenticated using (public.lab_is_member(workspace_id));
-- Everyone in this household is an editor: both users can read, write and invite.
create or replace function public.lab_create_workspace()
returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  insert into public.lab_workspaces(created_by) values (auth.uid()) returning id into w;
  insert into public.lab_members(workspace_id,user_id,role) values(w,auth.uid(),'editor');
  insert into public.lab_docs(workspace_id,doc_key,payload,version)
     values(w,'orders','[]',0),(w,'ledger','[]',0),(w,'journal','{}',0),(w,'metrics','{}',0);
  return w;
end;
$$;
create or replace function public.lab_make_invite(w uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare invite text;
begin
  if not public.lab_is_member(w) then raise exception 'Access denied'; end if;
  invite := encode(extensions.gen_random_bytes(18),'hex');
  insert into public.lab_invitations(code_hash,workspace_id,expires_at,created_by)
     values(encode(extensions.digest(invite,'sha256'),'hex'),w,now()+interval '7 days',auth.uid());
  return invite;
end;
$$;
create or replace function public.lab_join_workspace(invite text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare w uuid;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  delete from public.lab_invitations
    where code_hash=encode(extensions.digest(invite,'sha256'),'hex') and expires_at>now() returning workspace_id into w;
  if w is null then raise exception 'Invalid or expired invitation'; end if;
  insert into public.lab_members(workspace_id,user_id,role)
     values(w,auth.uid(),'editor') on conflict do nothing;
  return w;
end;
$$;
create or replace function public.lab_save_doc(w uuid,k text,content jsonb,expected_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare new_version int;
begin
  if not public.lab_is_member(w) then raise exception 'Access denied'; end if;
  if k not in ('orders','ledger','journal','metrics') then raise exception 'Unsupported document'; end if;
  if jsonb_typeof(content) is distinct from
     (case when k in ('orders','ledger') then 'array' else 'object' end)
  then raise exception 'Invalid document type'; end if;
  if pg_column_size(content)>1500000 then raise exception 'Document too large'; end if;
  update public.lab_docs set payload=content,version=version+1,changed_by=auth.uid(),changed_at=now()
    where workspace_id=w and doc_key=k and version=expected_version returning version into new_version;
  if new_version is null then raise exception 'Version conflict. Reload remote changes before saving'; end if;
  return new_version;
end;
$$;
revoke all on function public.lab_create_workspace(),public.lab_make_invite(uuid),public.lab_join_workspace(text),public.lab_save_doc(uuid,text,jsonb,integer) from public;
grant execute on function public.lab_create_workspace(),public.lab_make_invite(uuid),public.lab_join_workspace(text),public.lab_save_doc(uuid,text,jsonb,integer) to authenticated;
-- Supabase may grant RPC functions to anon explicitly by default. Revoke that grant.
revoke execute on function public.lab_is_member(uuid),public.lab_create_workspace(),public.lab_make_invite(uuid),public.lab_join_workspace(text),public.lab_save_doc(uuid,text,jsonb,integer) from anon;
-- NOTE: Back up locally before using "upload"; downloaded snapshot replaces local data by explicit consent.

-- Preserve the existing production function's two-column return signature.
-- CREATE OR REPLACE cannot change OUT columns on an already deployed function.
create or replace function public.lab_my_workspaces()
returns table(workspace_id uuid, joined_at timestamptz)
language sql stable security definer set search_path = '' as $
  select m.workspace_id,m.joined_at from public.lab_members m
    where m.user_id=auth.uid() and auth.uid() is not null
    order by m.joined_at,m.workspace_id;
$;

-- All three version checks and writes share the RPC transaction.
create or replace function public.lab_save_snapshot(w uuid, documents jsonb, expected jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare k text; saved jsonb := '{}'::jsonb; v integer;
begin
  foreach k in array array['orders','ledger','journal'] loop
    v := public.lab_save_doc(w,k,documents->k,(expected->>k)::int);
    saved := saved || jsonb_build_object(k,v);
  end loop;
  return saved;
end;
$$;
revoke all on function public.lab_my_workspaces(),public.lab_save_snapshot(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.lab_my_workspaces(),public.lab_save_snapshot(uuid,jsonb,jsonb) to authenticated;
commit;
