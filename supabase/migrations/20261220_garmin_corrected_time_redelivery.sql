begin;

create or replace function public.capture_garmin_private_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  activity text := new.payload->>'activityId';
  incoming jsonb := new.payload->'privateEvidence';
  review public.garmin_private_reviews;
  candidate public.garmin_private_reviews;
  provider_user text;
  activity_key bytea;
  previous_details jsonb;
begin
  if activity is null or activity = '' or jsonb_typeof(incoming) is distinct from 'object' then
    return new;
  end if;

  -- Publication takes an exclusive lock on the same connection before checking evidence.
  select c.garmin_user_id into provider_user from public.garmin_connections c
  where c.user_id = new.owner_id and c.activity_export_revoked_at is null
    and c.deregistered_at is null and c.disconnect_lease_until is null for share;
  if not found then return new; end if;
  activity_key := pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_array(provider_user, activity)::text, 'UTF8'));
  if exists (select 1 from public.garmin_publications p where p.source_key = activity_key)
    or exists (select 1 from public.record_submissions s where s.user_id = new.owner_id
      and s.garmin_source_key = pg_catalog.encode(activity_key, 'hex')) then
    return new;
  end if;

  insert into public.garmin_private_reviews(owner_id, activity_id) values (new.owner_id, activity)
    on conflict (owner_id, activity_id) do nothing;
  select * into strict review from public.garmin_private_reviews
    where owner_id = new.owner_id and activity_id = activity for update;

  if not (review.evidence ? new.feed) then
    review.evidence := review.evidence || jsonb_build_object(new.feed, incoming);
  elsif review.evidence->new.feed is distinct from incoming and not (new.feed = any(review.conflicting_feeds)) then
    previous_details := review.evidence->'activityDetails';
    if new.feed = 'activityDetails' and review.status = 'rejected'
      and review.reason in ('invalid-activity-time', 'invalid-elapsed-time', 'sample-time-inconsistent')
      and previous_details->>'sampleCheck' in ('sample-time-inconsistent', 'samples-consistent')
      and cardinality(review.conflicting_feeds) = 0
      and previous_details - 'elapsedSeconds' - 'sampleCheck' = incoming - 'elapsedSeconds' - 'sampleCheck'
      and incoming->>'sampleCheck' = 'samples-consistent' then
      candidate := review;
      candidate.evidence := jsonb_set(review.evidence, '{activityDetails}', incoming);
      candidate := public.evaluate_garmin_private_review(candidate, new.received_at);
      if candidate.status = 'consistent' then
        review := candidate;
      else
        review.conflicting_feeds := array_append(review.conflicting_feeds, new.feed);
      end if;
    else
      review.conflicting_feeds := array_append(review.conflicting_feeds, new.feed);
    end if;
  else
    return new;
  end if;

  review := public.evaluate_garmin_private_review(review, new.received_at);
  update public.garmin_private_reviews set
    evidence = review.evidence, conflicting_feeds = review.conflicting_feeds,
    status = review.status, reason = review.reason,
    distance_km = review.distance_km, ascent_m = review.ascent_m, elapsed_hhmm = review.elapsed_hhmm
  where owner_id = new.owner_id and activity_id = activity;
  return new;
end;
$$;

commit;
