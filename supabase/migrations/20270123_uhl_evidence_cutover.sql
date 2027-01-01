-- S2 phase 2 after frontend and verified private copies. Preserve original references.
begin;
set local lock_timeout='3s';
do $$begin
 if not exists(select from storage.buckets where id='record-proofs' and not public)
 or not exists(select from storage.buckets where id='claim-proofs' and public)
 or not exists(select from storage.buckets where id='uhl-evidence' and not public)
 then raise exception 'Storage access state mismatch'; end if;
 if exists(select from storage.objects src where src.bucket_id='claim-proofs'
  and src.name not like 'profile-%' and (src.name !~ '^claim-[0-9]+/[a-zA-Z0-9._-]+$'
  or not exists(select from storage.objects dest where dest.bucket_id='uhl-evidence'
   and dest.name='legacy/'||src.name and dest.metadata->>'size'=src.metadata->>'size')))
 then raise exception 'Missing private copy or unknown object'; end if;
end$$;
drop policy uhl_record_transition on storage.objects;
drop policy "Allow authenticated uploads to claim-proofs" on storage.objects;
drop policy "Allow public read access to claim-proofs" on storage.objects;
drop policy "Public can view claim proofs" on storage.objects;
drop policy "Public can view record proofs" on storage.objects;
create policy uhl_profile_image_read on storage.objects for select to public
 using(bucket_id='claim-proofs' and name like 'profile-%');
create policy uhl_profile_image_upload on storage.objects for insert to authenticated
 with check(bucket_id='claim-proofs' and name ~ '^profile-[0-9]+-[0-9]+[.][a-zA-Z0-9]+$'
 and exists(select from public.hikers h where h.claimed_by_user_id=auth.uid()
 and split_part(name,'-',2)=h.id::text));
create policy uhl_legacy_record_read on storage.objects for select to authenticated
 using(bucket_id='record-proofs' and exists(select from public.admin_users where user_id=auth.uid()));
create policy uhl_legacy_upload_scope on storage.objects as restrictive for insert to anon,authenticated
 with check(bucket_id not in ('record-proofs','claim-proofs') or
 (bucket_id='claim-proofs' and name ~ '^profile-[0-9]+-[0-9]+[.][a-zA-Z0-9]+$'));
create policy uhl_claim_reference on public.claim_requests as restrictive for insert to authenticated
 with check(proof_url like 'uhl-private:'||auth.uid()::text||'/claim/%');
create policy uhl_record_reference on public.record_submissions as restrictive for insert to authenticated
 with check(proof_image_url like 'uhl-private:'||auth.uid()::text||'/record/%'
 or proof_image_url like 'activity-original:%' or proof_image_url like 'activity-screenshot:%');
commit;
