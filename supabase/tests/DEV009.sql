-- Run in an isolated migrated database. The transaction rolls back every fixture.
begin;

insert into auth.users(id) values ('00000000-0000-4000-8000-000000009001');
insert into public.admin_profiles(id,display_name) values ('00000000-0000-4000-8000-000000009001','QA Booking Admin');
insert into public.bookings(customer_name,status,event_date,scheduled_start_at,scheduled_end_at)
  values ('QA Imported Past Appointment','confirmed',current_date-2,current_date-2+time '10:00',current_date-2+time '11:00');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009001',true);
set local role authenticated;
do $$
declare service uuid; other uuid; draft_service uuid; artist uuid; unassigned uuid; day date := current_date+30;
  setting_version timestamptz; hours_id uuid; block_id uuid;
begin
  select updated_at into setting_version from public.site_settings;
  perform public.cms_booking_settings(setting_version,'{"timezone":"Asia/Kolkata","event_types":["Wedding","QA Event"],"retention_days":365}');
  service := public.cms_save('services','{"title":"QA Studio Makeup","slug":"qa-booking-studio","publication_status":"published","is_bookable":true,"price_type":"fixed","price_inr":1200,"duration_minutes":60}');
  other := public.cms_save('services','{"title":"QA Evening Makeup","slug":"qa-booking-evening","publication_status":"published","is_bookable":true,"price_type":"fixed","price_inr":800,"duration_minutes":30}');
  draft_service := public.cms_save('services','{"title":"QA Hidden Makeup","slug":"qa-booking-hidden","is_bookable":true}');
  artist := public.cms_save('artists','{"title":"QA Booking Artist","slug":"qa-booking-artist","publication_status":"published"}',p_service_ids=>array[service,other]);
  unassigned := public.cms_save('artists','{"title":"QA Unassigned Artist","slug":"qa-booking-unassigned","publication_status":"published"}');
  hours_id := public.cms_save_artist_availability('hours',jsonb_build_object('artist_id',artist,'day_of_week',extract(dow from day)::int,
    'working_start','09:00','working_end','18:00','is_available',true,'effective_from',day,'effective_until',day));
  block_id := public.cms_save_artist_availability('block',jsonb_build_object('artist_id',artist,'start_local',day::text || 'T15:00',
    'end_local',day::text || 'T16:00','reason','QA private leave'));
  if not exists(select 1 from public.artist_blocked_dates where id=block_id and created_by=auth.uid()) or hours_id is null then
    raise exception 'Availability failed to persist';
  end if;
  perform set_config('qa009.service',service::text,true);
  perform set_config('qa009.other',other::text,true);
  perform set_config('qa009.draft',draft_service::text,true);
  perform set_config('qa009.artist',artist::text,true);
  perform set_config('qa009.unassigned',unassigned::text,true);
  perform set_config('qa009.block',block_id::text,true);
  perform set_config('qa009.date',day::text,true);
  perform set_config('qa009.input',jsonb_build_object('customer_name','QA Studio Customer','customer_phone','9890009901',
    'service_ids',array[service,other],'preferred_artist_id',artist,'event_type','QA Event','event_date',day,'preferred_start_time','10:00',
    'event_location','QA Studio Area','number_of_people',2,'consent',true)::text,true);
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$
declare input jsonb := current_setting('qa009.input')::jsonb; key uuid := gen_random_uuid(); first_ref text; second_ref text; enquiry_ref text;
  message jsonb := '{"customer_name":"QA General Customer","customer_phone":"9890009903","enquiry_type":"general","message":"QA normal request","consent":true}';
begin
  begin perform count(*) from public.bookings; raise exception 'Anonymous booking reads allowed'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.enquiries; raise exception 'Anonymous enquiry reads allowed'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.artist_availability; raise exception 'Anonymous schedule reads allowed'; exception when insufficient_privilege then null; end;
  begin perform public.cms_booking_list('{}'); raise exception 'Anonymous dashboard access allowed'; exception when insufficient_privilege then null; end;
  begin perform public.cms_update_booking(gen_random_uuid(),now(),'{}'); raise exception 'Anonymous updates allowed'; exception when insufficient_privilege then null; end;
  begin
    perform public.submit_booking_request(gen_random_uuid(),input || '{"consent":false}');
    raise exception 'Accepted a booking without privacy consent';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_booking_request(gen_random_uuid(),input || '{"event_date":"2020-01-01"}');
    raise exception 'Accepted a past date';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_booking_request(gen_random_uuid(),input || jsonb_build_object('service_ids',array[current_setting('qa009.draft')::uuid]));
    raise exception 'Accepted an unpublished service';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_booking_request(gen_random_uuid(),input || jsonb_build_object('preferred_artist_id',current_setting('qa009.unassigned')::uuid));
    raise exception 'Accepted an artist who does not offer the selected services';
  exception when invalid_parameter_value then null; end;
  first_ref := public.submit_booking_request(key,input);
  if first_ref !~ '^RMB-[0-9]{4}-[0-9A-F]{14}$' or first_ref is distinct from public.submit_booking_request(key,input) then
    raise exception 'Booking reference format or retry failed';
  end if;
  begin
    perform public.submit_booking_request(key,input || '{"event_location":"QA other location"}');
    raise exception 'Returned a receipt for a changed payload';
  exception when invalid_parameter_value then null; end;
  second_ref := public.submit_booking_request(gen_random_uuid(),input || '{"customer_phone":"9890009902","customer_name":"QA Second Customer"}');
  if first_ref=second_ref then raise exception 'Duplicate booking references generated'; end if;
  enquiry_ref := public.submit_customer_enquiry(gen_random_uuid(),message);
  if enquiry_ref !~ '^ENQ-[0-9]{4}-[0-9A-F]{14}$' then raise exception 'Enquiry reference format is invalid'; end if;
  enquiry_ref := public.submit_customer_enquiry(gen_random_uuid(),message || jsonb_build_object('enquiry_type','service','service_id',current_setting('qa009.service')::uuid));
  perform set_config('qa009.enquiry',enquiry_ref,true);
  for i in 1..4 loop
    perform public.submit_customer_enquiry(gen_random_uuid(),message || '{"customer_phone":"+9890009901"}');
  end loop;
  begin
    perform public.submit_customer_enquiry(gen_random_uuid(),message || '{"customer_phone":"9890009901"}');
    raise exception 'Throttling did not span booking and enquiry forms';
  exception when sqlstate 'P0429' then null; end;
  perform set_config('qa009.first',first_ref,true);
  perform set_config('qa009.second',second_ref,true);
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009002',true);
set local role authenticated;
do $$
begin
  if exists(select 1 from public.bookings where booking_reference=current_setting('qa009.first'))
    or exists(select 1 from public.artist_availability where artist_id=current_setting('qa009.artist')::uuid)
    or exists(select 1 from public.booking_services where service_id=current_setting('qa009.service')::uuid) then
    raise exception 'A signed-in non-administrator can read private records';
  end if;
  begin perform public.cms_booking_calendar(current_date,current_date+1); raise exception 'Non-admin calendar access allowed'; exception when insufficient_privilege then null; end;
  begin perform count(*) from private.customer_notification_events; raise exception 'Non-admin outbox access allowed'; exception when insufficient_privilege then null; end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009001',true);
set local role authenticated;
do $$
declare
  first public.bookings%rowtype; second public.bookings%rowtype; related public.enquiries%rowtype; prior public.services%rowtype;
  artist uuid := current_setting('qa009.artist')::uuid;
  day date := current_setting('qa009.date')::date;
  input jsonb := current_setting('qa009.input')::jsonb;
  slot jsonb := jsonb_build_object('status','confirmed','assigned_artist_id',artist,'event_date',day,'start_local',day || 'T10:00','end_local',day || 'T11:30','final_amount_inr',2400,'admin_notes','QA private note');
  converted uuid; manual uuid; block_version timestamptz; found_rows jsonb; calendar jsonb;
  historic public.bookings%rowtype;
begin
  select * into first from public.bookings where booking_reference=current_setting('qa009.first');
  select * into second from public.bookings where booking_reference=current_setting('qa009.second');
  if first.status<>'pending' or second.status<>'pending' or first.estimated_amount_inr<>2000
    or first.privacy_consent_at is null or first.scheduled_start_at is not null or
    (select count(*) from public.booking_services where booking_id=first.id)<>2 then raise exception 'Booking queue or DB snapshot is incomplete'; end if;
  select * into prior from public.services where id=current_setting('qa009.service')::uuid;
  perform public.cms_save('services','{"title":"QA Updated Studio Makeup","price_inr":1700}',prior.id,prior.updated_at);
  if not exists(select 1 from public.booking_services where booking_id=first.id and service_id=prior.id and service_name='QA Studio Makeup' and price_inr=1200) then
    raise exception 'Editing the catalog changed the historical service snapshot';
  end if;
  begin
    perform public.cms_update_booking(first.id,first.updated_at,slot || jsonb_build_object('start_local',day || 'T15:00','end_local',day || 'T16:30'));
    raise exception 'Confirmed during artist leave';
  exception when check_violation then null; end;
  begin
    perform public.cms_update_booking(first.id,first.updated_at,slot || jsonb_build_object('start_local',day || 'T08:00','end_local',day || 'T09:30'));
    raise exception 'Confirmed outside working hours';
  exception when check_violation then null; end;
  begin
    perform public.cms_update_booking(first.id,first.updated_at,slot || jsonb_build_object('end_local',day || 'T10:45'));
    raise exception 'Confirmed without sufficient duration';
  exception when check_violation then null; end;
  perform public.cms_update_booking(first.id,first.updated_at,slot);
  begin
    perform public.cms_update_booking(second.id,second.updated_at,slot);
    raise exception 'Two overlapping bookings were confirmed';
  exception when exclusion_violation then null; end;
  if (select status from public.bookings where id=second.id)<>'pending' then raise exception 'The failed confirmation was not rolled back'; end if;
  begin
    perform public.cms_save_artist_availability('block',jsonb_build_object('artist_id',artist,'start_local',day || 'T10:15','end_local',day || 'T10:30'));
    raise exception 'Added leave over a confirmed appointment';
  exception when exclusion_violation then null; end;
  found_rows := public.cms_booking_list(jsonb_build_object('q','9890009901','service',prior.id,'status','confirmed','artist',artist,'from_date',day,'to_date',day));
  if (found_rows->>'count')::int<>1 or jsonb_array_length(found_rows->'rows')<>1 then raise exception 'Admin search or filters omitted the booking'; end if;
  calendar := public.cms_booking_calendar(day,day+1,artist);
  if jsonb_array_length(calendar->'appointments')<>1 or jsonb_array_length(calendar->'unscheduled')<>1 or jsonb_array_length(calendar->'blocks')<>1 then
    raise exception 'Calendar did not separate booked times, requests and blocks';
  end if;
  select * into first from public.bookings where id=first.id;
  begin
    perform public.cms_update_booking(first.id,first.updated_at,slot || '{"status":"completed"}');
    raise exception 'Completed an appointment before the end time';
  exception when check_violation then null; end;
  perform public.cms_update_booking(first.id,first.updated_at,slot || '{"status":"reschedule_requested","reason":"QA customer request"}');
  perform public.cms_update_booking(second.id,second.updated_at,slot);
  select * into second from public.bookings where id=second.id;
  perform public.cms_update_booking(second.id,second.updated_at,slot || '{"status":"cancelled","reason":"QA cancellation"}');
  select * into first from public.bookings where id=first.id;
  perform public.cms_update_booking(first.id,first.updated_at,slot);
  if (select count(*) from public.booking_status_history where booking_id=first.id)<>4
    or not exists(select 1 from public.booking_status_history where booking_id=first.id and reason='QA customer request' and changed_by=auth.uid()) then
    raise exception 'Status changes were not recorded atomically';
  end if;
  select updated_at into block_version from public.artist_blocked_dates where id=current_setting('qa009.block')::uuid;
  perform public.cms_save_artist_availability('block','{}',current_setting('qa009.block')::uuid,block_version,true);
  select * into related from public.enquiries where reference=current_setting('qa009.enquiry');
  converted := public.cms_convert_enquiry(related.id,related.updated_at,gen_random_uuid(),input || '{"consent":false}','phone');
  if converted is distinct from public.cms_convert_enquiry(related.id,related.updated_at,gen_random_uuid(),input,'phone')
    or not exists(select 1 from public.bookings where id=converted and source_enquiry_id=related.id and privacy_consent_at is null) then
    raise exception 'Enquiry conversion did not preserve linkage, deduplication or consent';
  end if;
  perform public.cms_save('enquiries','{"status":"closed","admin_notes":"QA enquiry handled"}',related.id,related.updated_at);
  manual := public.cms_create_booking(gen_random_uuid(),input || '{"consent":false}','walk_in');
  if not exists(select 1 from public.bookings where id=manual and booking_source='walk_in' and privacy_consent_at is null) then
    raise exception 'Offline request stored an incorrect source or consent';
  end if;
  perform public.cms_update_booking(manual,(select updated_at from public.bookings where id=manual),
    jsonb_build_object('status','rejected','event_date',day,'reason','QA request rejected'));
  select * into historic from public.bookings where customer_name='QA Imported Past Appointment';
  perform public.cms_update_booking(historic.id,historic.updated_at,jsonb_build_object(
    'status','completed','event_date',historic.event_date,
    'start_local',historic.scheduled_start_at at time zone 'Asia/Kolkata',
    'end_local',historic.scheduled_end_at at time zone 'Asia/Kolkata'));
  select * into historic from public.bookings where id=historic.id;
  if historic.completed_at is null then raise exception 'Completion timestamp was not recorded'; end if;
  begin
    perform public.cms_update_booking(historic.id,historic.updated_at,slot);
    raise exception 'Accepted a scheduling change to a completed appointment';
  exception when check_violation then null; end;
end;
$$;
reset role;
do $$
begin
  if not exists(select 1 from private.customer_notification_events where event='booking_requested')
    or not exists(select 1 from private.customer_notification_events where event='booking_confirmed')
    or not exists(select 1 from private.customer_notification_events where event='booking_rejected')
    or not exists(select 1 from private.customer_notification_events where event='reschedule_requested')
    or not exists(select 1 from private.customer_notification_events where event='booking_cancelled')
    or not exists(select 1 from private.customer_notification_events where event='enquiry_received') then
    raise exception 'Missing transactionally prepared events';
  end if;
end;
$$;
rollback;
