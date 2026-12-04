-- The test runner applies the schema twice before this transaction.
begin;
set local role authenticated;
do $$
declare w uuid; invite text; docs jsonb := '{"orders":[],"ledger":[],"journal":{}}'; saved jsonb;
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 w:=public.lab_create_workspace();
 assert (select count(*)=4 from public.lab_docs where workspace_id=w);
 assert exists(select from public.lab_my_workspaces() where workspace_id=w);
 invite:=public.lab_make_invite(w);
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
 assert not exists(select from public.lab_docs);
 assert not exists(select from public.lab_my_workspaces());
 assert not has_table_privilege('authenticated','public.lab_docs','UPDATE');
 assert not has_function_privilege('anon','public.lab_save_snapshot(uuid,jsonb,jsonb)','EXECUTE');
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
 assert public.lab_join_workspace(invite)=w;
 assert exists(select from public.lab_docs where workspace_id=w and doc_key='metrics');
 saved:=public.lab_save_snapshot(w,docs,'{"orders":0,"ledger":0,"journal":0}');
 assert saved='{"orders":1,"ledger":1,"journal":1}'::jsonb;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 begin
  perform public.lab_save_snapshot(w,docs,'{"orders":1,"ledger":0,"journal":1}');
  raise exception 'Missing version conflict';
 exception when raise_exception then
  if sqlerrm not like 'Version conflict%' then raise; end if;
 end;
 assert (select version=1 from public.lab_docs where workspace_id=w and doc_key='orders');
 assert public.lab_save_doc(w,'metrics','{"volumeReference":{"amount":100}}',0)=1;
 begin
  perform public.lab_join_workspace(invite);
  raise exception 'Reused invite';
 exception when raise_exception then
  if sqlerrm<>'Invalid or expired invitation' then raise; end if;
 end;
end;
$$;
rollback;
