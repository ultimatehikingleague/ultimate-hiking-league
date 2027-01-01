-- S2 phase 1. Create private bucket uhl-evidence via Storage API before this migration.
begin;
set local lock_timeout='3s';
do $$begin
 if not exists(select from storage.buckets where id='uhl-evidence' and public=false)
 then raise exception 'Missing private evidence bucket'; end if;
end$$;
-- Narrow the two old unrestricted upload policies. Retain all other bucket policies.
drop policy "Authenticated users can upload claim proofs" on storage.objects;
drop policy "Authenticated users can upload record proofs" on storage.objects;
create policy uhl_evidence_upload on storage.objects for insert to authenticated
 with check (bucket_id='uhl-evidence' and (storage.foldername(name))[1]=auth.uid()::text
 and name ~ '^[0-9a-f-]{36}/(claim|record)/[0-9a-f-]{36}[.][a-z0-9]+$');
create policy uhl_evidence_read on storage.objects for select to authenticated
 using (bucket_id='uhl-evidence' and exists(select from public.admin_users where user_id=auth.uid()));
create policy uhl_evidence_scope on storage.objects as restrictive for select to anon,authenticated
 using (bucket_id<>'uhl-evidence' or exists(select from public.admin_users where user_id=auth.uid()));
create policy uhl_evidence_no_mutation on storage.objects as restrictive for update to anon,authenticated
 using (bucket_id<>'uhl-evidence') with check (bucket_id<>'uhl-evidence');
create policy uhl_evidence_no_delete on storage.objects as restrictive for delete to anon,authenticated
 using (bucket_id<>'uhl-evidence');
-- Existing clients can submit regular records only until the cutover.
create policy uhl_record_transition on storage.objects for insert to authenticated
 with check (bucket_id='record-proofs' and split_part(name,'/',2) like auth.uid()::text||'-%'
 and name ~ '^record-[0-9]+/[a-f0-9-]+[.][a-z0-9]+$');
commit;
