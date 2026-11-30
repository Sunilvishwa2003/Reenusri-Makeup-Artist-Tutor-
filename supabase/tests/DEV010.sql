begin;

insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000010001'),('00000000-0000-4000-8000-000000010002');
insert into public.admin_profiles(id,display_name) values
 ('00000000-0000-4000-8000-000000010001','QA Inbox One'),('00000000-0000-4000-8000-000000010002','QA Inbox Two');
insert into public.services(id,title,slug,publication_status,is_bookable) values
 ('00000000-0000-4000-8000-000000010010','QA Notification Service','qa-notification-service','published',true);
insert into public.courses(id,title,slug,publication_status,accepts_enquiries) values
 ('00000000-0000-4000-8000-000000010020','QA Notification Course','qa-notification-course','published',true);
insert into public.course_batches(id,course_id,title,start_date,admission_status,publication_status)
 values('00000000-0000-4000-8000-000000010021','00000000-0000-4000-8000-000000010020','QA Notification Batch',current_date+1,'open','published');

set local role anon;
do $$
declare key uuid:='00000000-0000-4000-8000-000000010030'; payload jsonb; receipt text;
begin
  begin perform count(*) from public.notifications; raise exception 'Anonymous inbox read'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.notification_consents; raise exception 'Anonymous consent read'; exception when insufficient_privilege then null; end;
  begin perform public.notification_claim(1); raise exception 'Anonymous worker access'; exception when insufficient_privilege then null; end;
  payload:=jsonb_build_object('customer_name','QA Booking Opt In','customer_phone','9890101001','customer_email','customer-one@example.invalid',
    'service_ids',array['00000000-0000-4000-8000-000000010010'],'event_type','Wedding','event_date',current_date+3,
    'event_location','QA Studio','number_of_people',1,'consent',true);
  receipt:=public.submit_notification_intake('booking',key,payload,'{"email":true,"whatsapp":false,"reminders":true}');
  if receipt is distinct from public.submit_notification_intake('booking',key,payload,'{"email":false,"whatsapp":true}') then
    raise exception 'Booking receipt changed after a retry';
  end if;
  perform public.submit_notification_intake('enquiry','00000000-0000-4000-8000-000000010031',
    '{"customer_name":"QA No Opt In","customer_phone":"9890101002","customer_email":"customer-two@example.invalid","enquiry_type":"general","message":"QA test","consent":true}',
    '{"email":false}');
  perform public.submit_notification_intake('course','00000000-0000-4000-8000-000000010032',
    '{"slug":"qa-notification-course","name":"QA Course Student","phone":"9890101003","email":"course@example.invalid","consent":true,"batch":"00000000-0000-4000-8000-000000010021"}',
    '{"email":true,"reminders":true}');
  begin
    perform public.submit_notification_intake('course',gen_random_uuid(),
      '{"slug":"qa-notification-course","name":"QA Invalid Consent","phone":"9890101004"}','{"email":true}');
    raise exception 'Course intake bypassed privacy consent';
  exception when invalid_parameter_value then null; end;
end;
$$;
reset role;

insert into public.bookings(id,customer_name,customer_email,status,scheduled_start_at,scheduled_end_at)
 values('00000000-0000-4000-8000-000000010040','QA Reminder','reminder@example.invalid','confirmed',now()+interval '23 hours 45 minutes',now()+interval '24 hours 45 minutes');
insert into public.notification_consents(booking_id,email_allowed,whatsapp_allowed,reminders_allowed)
 values('00000000-0000-4000-8000-000000010040',true,false,true);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000010001',true);
set local role authenticated;
do $$
declare version timestamptz; student public.enquiries%rowtype; another uuid;
begin
  if (select count(*) from public.notifications)<>4 or (select count(*) from public.notifications where read_at is null)<>4 then
    raise exception 'Inbox generation was incomplete or exposed another administrator inbox';
  end if;
  select id into another from public.notifications order by created_at limit 1;
  perform public.cms_notification_read(another);
  if (select count(*) from public.notifications where read_at is null)<>3 then raise exception 'Single read was not saved'; end if;
  perform public.cms_notification_read();
  if exists(select 1 from public.notifications where read_at is null) then raise exception 'Mark all failed'; end if;
  select updated_at into version from public.notification_settings;
  perform public.cms_notification_settings(version,'{"email_enabled":true,"whatsapp_enabled":false,"in_app_enabled":true,"disabled_events":[],
    "admin_recipients":[],"appointment_hours":[24],"course_hours":[24],"course_anchor":"09:00","failure_alerts":true,
    "preferred_language":"en","retry_limit":2,"retention_days":180}');
  begin
    perform public.cms_notification_template('{"event_type":"booking_requested","audience":"customer","channel":"email","language":"en","name":"QA bad",
      "subject":"Bad {{not_a_variable}}","body":"QA","enabled":true,"provider_variables":[]}');
    raise exception 'Unrestricted template variables were accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cms_notification_template('{"event_type":"booking_requested","audience":"customer","channel":"email","language":"en","name":"QA Template",
    "subject":"Request {{booking_reference}}","body":"Hi {{customer_name}}","enabled":true,"provider_variables":[]}');
  select * into student from public.enquiries where request_key='00000000-0000-4000-8000-000000010032';
  perform public.cms_update_course_enquiry(student.id,student.updated_at,'admission_confirmed',null,'00000000-0000-4000-8000-000000010021');
  begin perform public.notification_claim(1); raise exception 'App administrator gained worker rights'; exception when insufficient_privilege then null; end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000010002',true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.notifications where read_at is null)<>5 then raise exception 'One inbox changed another administrator read flags'; end if;
end;
$$;
reset role;

do $$
declare appointment public.bookings%rowtype; receipt public.bookings%rowtype; adm uuid;
begin
  select * into receipt from public.bookings where request_key='00000000-0000-4000-8000-000000010030';
  if not exists(select 1 from public.notification_consents where booking_id=receipt.id and email_allowed and not whatsapp_allowed and reminders_allowed) then
    raise exception 'Retry replaced transactional communication preferences';
  end if;
  if (select count(*) from private.customer_notification_events where event='booking_requested' and booking_id=receipt.id)<>1 then
    raise exception 'Duplicated transactional event';
  end if;
  update public.notification_settings set course_hours=array[ceil(extract(epoch from ((((current_date+1)+time '09:00') at time zone 'Asia/Kolkata')-now()))/3600)::int];
  perform private.plan_notifications(now());
  if not exists(select 1 from private.customer_notification_events where event='booking_reminder' and booking_id='00000000-0000-4000-8000-000000010040')
    or not exists(select 1 from private.customer_notification_events where event='course_batch_reminder') then raise exception 'Reminder generation failed'; end if;
  perform set_config('qa010.booking',receipt.id::text,true);
  select id into adm from public.course_admissions where batch_id='00000000-0000-4000-8000-000000010021';
  perform set_config('qa010.admission',adm::text,true);
end;
$$;

select set_config('request.jwt.claim.sub','',true);
do $$
declare job public.notification_outbox%rowtype; payload jsonb; notices jsonb;
begin
  perform count(*) from public.notification_claim(10);
  if exists(select 1 from public.notification_outbox where channel='whatsapp') then raise exception 'Disabled channel queued jobs'; end if;
  select o.* into job from public.notification_outbox o join private.customer_notification_events e on e.id=o.event_id
    where e.booking_id=current_setting('qa010.booking')::uuid and e.event='booking_requested';
  if job.status<>'processing' or job.lease_key is null then raise exception 'Queue claim failed'; end if;
  if exists(select 1 from public.notification_claim(10) where id=job.id) then raise exception 'Job leased twice'; end if;
  payload:=public.notification_prepare(job.id,job.lease_key);
  if payload->>'recipient'<>'customer-one@example.invalid' or payload->'template'->>'name'<>'QA Template' then raise exception 'Recipient or template resolution failed'; end if;
  if public.notification_prepare(job.id,gen_random_uuid()) is not null then raise exception 'Invalid lease used'; end if;
  if public.notification_prepare(job.id,job.lease_key,true) is null then raise exception 'Valid recheck failed'; end if;
  notices:=jsonb_build_array(jsonb_build_object('event_key','qa-delivered','message_id','qa-resend-101','status','delivered','observed_at',now()));
  perform public.notification_webhook('resend',notices);
  perform public.notification_finish(job.id,job.lease_key,'{"outcome":"provider_accepted","provider":"resend","message_id":"qa-resend-101","simulated":false}');
  perform public.notification_webhook('resend',notices);
  perform public.notification_webhook('resend',jsonb_build_array(jsonb_build_object('event_key','qa-late-accepted','message_id','qa-resend-101','status','provider_accepted','observed_at',now()+interval '1 minute')));
  if not exists(select 1 from public.notification_outbox where id=job.id and status='delivered' and attempt_count=1 and masked_recipient not like '%example%')
    or (select count(*) from private.notification_webhook_events where event_key='qa-delivered')<>1 then raise exception 'Callback dedupe, delivery ordering or recipient masking failed'; end if;

  select o.* into job from public.notification_outbox o where o.event_type='enquiry_received';
  payload:=public.notification_prepare(job.id,job.lease_key);
  if payload is not null
    or not exists(select 1 from public.notification_outbox where id=job.id and status='skipped' and failure_code='consent_unavailable') then
    raise exception 'Consent check failed with state % and code %',
      (select status from public.notification_outbox where id=job.id),(select failure_code from public.notification_outbox where id=job.id);
  end if;

  select o.* into job from public.notification_outbox o where o.event_type='booking_reminder';
  update public.bookings set status='reschedule_requested' where id='00000000-0000-4000-8000-000000010040';
  if public.notification_prepare(job.id,job.lease_key) is not null
    or not exists(select 1 from public.notification_outbox where id=job.id and status='cancelled')
    or not exists(select 1 from private.customer_notification_events where event='reschedule_requested') then raise exception 'Outdated appointment reminder stayed eligible'; end if;
  update public.bookings set status='cancelled' where id='00000000-0000-4000-8000-000000010040';
  select o.* into job from public.notification_outbox o where o.event_type='course_batch_reminder';
  update public.course_batches set start_date=start_date+1 where id='00000000-0000-4000-8000-000000010021';
  if public.notification_prepare(job.id,job.lease_key) is not null
    or not exists(select 1 from public.notification_outbox where id=job.id and status='cancelled')
    or not exists(select 1 from private.customer_notification_events where event='course_batch_changed') then raise exception 'Outdated course reminder stayed eligible'; end if;
  update public.course_batches set admission_status='cancelled' where id='00000000-0000-4000-8000-000000010021';
  if not exists(select 1 from private.customer_notification_events where event='course_batch_cancelled' and admission_id=current_setting('qa010.admission')::uuid) then
    raise exception 'Batch cancellation event was missing';
  end if;

  select o.* into job from public.notification_outbox o where o.event_type='course_enquiry_created';
  perform public.notification_prepare(job.id,job.lease_key);
  perform public.notification_finish(job.id,job.lease_key,'{"outcome":"transient","provider":"resend","code":"provider_temporarily_unavailable"}');
  if not exists(select 1 from public.notification_outbox where id=job.id and status='retry_scheduled' and available_at>clock_timestamp()) then raise exception 'No retry backoff'; end if;
  update public.notification_outbox set available_at=now() where id=job.id;
  perform count(*) from public.notification_claim(10);
  select * into job from public.notification_outbox where id=job.id;
  perform public.notification_prepare(job.id,job.lease_key);
  perform public.notification_finish(job.id,job.lease_key,'{"outcome":"failed","provider":"resend","code":"provider_rejected"}');
  if not exists(select 1 from public.notification_outbox where id=job.id and status='failed' and attempt_count=2) then raise exception 'Permanent provider error was not terminal'; end if;

  select o.* into job from public.notification_outbox o where event_type='course_admission_confirmed';
  update public.notification_outbox set lease_until=now()-interval '1 second',started_at=now()-interval '4 minutes' where id=job.id;
  perform count(*) from public.notification_claim(10);
  if not exists(select 1 from public.notification_outbox where id=job.id and status='unknown') then raise exception 'An interrupted attempt was claimed again'; end if;
  select o.* into job from public.notification_outbox o where event_type='course_batch_cancelled';
  update public.notification_outbox set lease_until=now()-interval '1 second' where id=job.id;
  perform count(*) from public.notification_claim(10);
  if not exists(select 1 from public.notification_outbox where id=job.id and status='processing' and lease_key is distinct from job.lease_key) then
    raise exception 'Unstarted expired lease was not reclaimed';
  end if;
end;
$$;
set local role service_role;
select count(*) from public.notification_claim(2);
reset role;
set constraints all immediate;
rollback;
