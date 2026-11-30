begin;

alter table private.customer_notification_events add column reminder_hours smallint check(reminder_hours between 1 and 168);
alter table public.notification_outbox add column manual_retry_used boolean not null default false;

create function public.cms_notification_settings(p_expected timestamptz,p_values jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare form record;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>12000 then raise exception 'Invalid settings.' using errcode='22023'; end if;
  select * into form from jsonb_to_record(p_values) as x(email_enabled boolean,whatsapp_enabled boolean,in_app_enabled boolean,
    disabled_events text[],admin_recipients uuid[],appointment_hours int[],course_hours int[],course_anchor time,
    failure_alerts boolean,preferred_language text,retry_limit int,retention_days int);
  if coalesce(cardinality(form.disabled_events),0)>30 or coalesce(cardinality(form.admin_recipients),0)>100
    or coalesce(cardinality(form.appointment_hours),0)>8 or coalesce(cardinality(form.course_hours),0)>8
    or exists(select 1 from unnest(form.appointment_hours||form.course_hours) as n where n is null or n not between 1 and 168)
    or exists(select 1 from unnest(form.disabled_events) e where not exists(select 1 from private.notification_event_labels() l where l.event_type=e))
    or exists(select 1 from unnest(form.admin_recipients) r where not exists(select 1 from public.admin_profiles a where a.is_active and a.id=r))
    or coalesce(form.preferred_language,'') !~ '^[a-z]{2,3}(_[A-Z]{2})?$'
    or form.course_anchor is null or form.course_anchor>=time '24:00' or form.retry_limit not between 1 and 5
    or form.retention_days not between 30 and 730 then raise exception 'Invalid settings.' using errcode='22023'; end if;
  update public.notification_settings set email_enabled=form.email_enabled,whatsapp_enabled=form.whatsapp_enabled,
    in_app_enabled=form.in_app_enabled,disabled_events=form.disabled_events,admin_recipients=form.admin_recipients,
    appointment_hours=form.appointment_hours,course_hours=form.course_hours,course_anchor=form.course_anchor,
    failure_alerts=form.failure_alerts,preferred_language=form.preferred_language,retry_limit=form.retry_limit,retention_days=form.retention_days
    where updated_at=p_expected;
  if not found then raise exception 'Notification settings changed.' using errcode='40001'; end if;
end;
$$;

create function public.cms_notification_template(p_values jsonb,p_expected timestamptz default null,p_restore boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare form record; prior public.notification_templates%rowtype;
  variables text := 'customer_name|booking_reference|service_name|artist_name|appointment_date|appointment_time|venue|course_name|batch_start_date|business_name|business_phone|business_email';
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>10000 then raise exception 'Invalid template.' using errcode='22023'; end if;
  select * into form from jsonb_to_record(p_values) as x(event_type text,audience text,channel text,name text,subject text,body text,
    language text,enabled boolean,provider_template text,provider_variables text[]);
  if not exists(select 1 from private.notification_event_labels() l where l.event_type=form.event_type)
    or coalesce(form.audience,'') not in ('customer','admin') or coalesce(form.channel,'') not in ('email','whatsapp')
    or (form.audience='admin' and (form.channel<>'email' or form.event_type not in ('booking_requested','enquiry_received','course_enquiry_created')))
    or coalesce(form.language,'') !~ '^[a-z]{2,3}(_[A-Z]{2})?$' then raise exception 'Invalid template.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('notification-template:'||form.event_type||':'||form.audience||':'||form.channel||':'||form.language,0));
  select * into prior from public.notification_templates t where t.event_type=form.event_type and t.audience=form.audience
    and t.channel=form.channel and t.language=form.language for update;
  if prior.updated_at is distinct from p_expected then raise exception 'The template changed.' using errcode='40001'; end if;
  if p_restore then
    if prior.id is not null then
      insert into public.audit_logs(admin_id,entity,record_key,operation) values(auth.uid(),'notification_templates',prior.id::text,'delete');
      delete from public.notification_templates where id=prior.id;
    end if;
    return;
  end if;
  if coalesce(length(btrim(form.name)),0) not between 1 and 120 or coalesce(length(btrim(form.body)),0) not between 1 and 4000
    or (form.channel='email' and coalesce(length(btrim(form.subject)),0) not between 1 and 180)
    or regexp_replace(coalesce(form.subject,'')||form.body,'\{\{\s*('||variables||')\s*\}\}','','g') ~ '[{}]'
    or coalesce(cardinality(form.provider_variables),0)>20
    or exists(select 1 from unnest(form.provider_variables) v where v is null or v !~ ('^('||variables||')$'))
    or form.channel='whatsapp' and form.enabled and coalesce(form.provider_template,'') !~ '^[a-z0-9_]{1,100}$'
    then raise exception 'Invalid template.' using errcode='22023'; end if;
  insert into public.notification_templates(event_type,audience,channel,language,name,subject,body,enabled,provider_template,provider_variables)
    values(form.event_type,form.audience,form.channel,form.language,btrim(form.name),form.subject,btrim(form.body),form.enabled,form.provider_template,form.provider_variables)
    on conflict(event_type,audience,channel,language) do update set name=excluded.name,subject=excluded.subject,body=excluded.body,enabled=excluded.enabled,
      provider_template=excluded.provider_template,provider_variables=excluded.provider_variables;
end;
$$;

create function public.notification_provider_check(p_channel text,p_status text,p_config_id text) returns void language plpgsql
security definer set search_path='' as $$
begin
  if coalesce(p_channel,'') not in ('email','whatsapp') or coalesce(p_status,'') not in ('verified','error')
    or coalesce(p_config_id,'') !~ '^[a-f0-9]{64}$' then raise exception 'Invalid provider status.' using errcode='22023'; end if;
  update public.notification_settings set provider_checks=jsonb_set(provider_checks,array[p_channel],
    jsonb_build_object('status',p_status,'checkedAt',now(),'configId',p_config_id));
  if p_status='error' then
    insert into public.notifications(recipient_id,category,event_type,title,dedupe_key)
      select a.id,'system','provider_configuration','Notification provider verification failed',
        'provider-check:'||p_channel||':'||current_date::text
      from public.admin_profiles a cross join public.notification_settings cfg
      where a.is_active and cfg.in_app_enabled and (cardinality(cfg.admin_recipients)=0 or a.id=any(cfg.admin_recipients))
      on conflict(recipient_id,dedupe_key) do nothing;
  end if;
end;
$$;

create function private.plan_notifications(p_now timestamptz) returns void language plpgsql set search_path='' as $$
declare cfg public.notification_settings%rowtype; zone text := private.booking_timezone();
begin
  select * into cfg from public.notification_settings;
  if not (cfg.email_enabled or cfg.whatsapp_enabled or cfg.in_app_enabled) then return; end if;
  if not 'booking_reminder'=any(cfg.disabled_events) then
    insert into private.customer_notification_events(event,booking_id,occurs_at,due_at,reminder_hours,event_key)
      select 'booking_reminder',b.id,b.scheduled_start_at,b.scheduled_start_at-make_interval(hours=>h),h,
        'booking-reminder:'||b.id::text||':'||extract(epoch from coalesce(b.confirmed_at,b.scheduled_start_at))::text||':'||h::text
      from public.bookings b join public.notification_consents c on c.booking_id=b.id
      cross join unnest(cfg.appointment_hours) h
      where b.status='confirmed' and b.scheduled_start_at>p_now and b.scheduled_start_at<p_now+interval '8 days'
        and b.scheduled_start_at-make_interval(hours=>h)>=p_now-interval '1 hour'
        and c.revoked_at is null and c.reminders_allowed and (cfg.in_app_enabled or c.email_allowed and cfg.email_enabled or c.whatsapp_allowed and cfg.whatsapp_enabled)
      on conflict(event_key) do nothing;
  end if;
  if not 'course_batch_reminder'=any(cfg.disabled_events) then
    insert into private.customer_notification_events(event,enquiry_id,admission_id,occurs_at,due_at,reminder_hours,schedule_version,event_key)
      select 'course_batch_reminder',a.enquiry_id,a.id,t.start_at,t.start_at-make_interval(hours=>h),h,b.notification_version,
        'course-reminder:'||a.id::text||':'||b.notification_version::text||':'||h::text||':'||extract(epoch from t.start_at)::text
      from public.course_admissions a join public.course_batches b on b.id=a.batch_id
      join public.courses co on co.id=a.course_id
      join public.notification_consents c on c.enquiry_id=a.enquiry_id
      cross join lateral (select (b.start_date+cfg.course_anchor) at time zone zone as start_at) t
      cross join unnest(cfg.course_hours) h
      where a.cancelled_at is null and b.publication_status='published' and b.archived_at is null
        and co.publication_status='published' and co.archived_at is null and b.admission_status in ('upcoming','open','closed')
        and t.start_at>p_now and t.start_at<p_now+interval '8 days' and t.start_at-make_interval(hours=>h)>=p_now-interval '1 hour'
        and c.revoked_at is null and c.reminders_allowed and (cfg.in_app_enabled or c.email_allowed and cfg.email_enabled or c.whatsapp_allowed and cfg.whatsapp_enabled)
      on conflict(event_key) do nothing;
  end if;
end;
$$;

create function private.notify_due_inbox() returns trigger language plpgsql set search_path='' as $$
declare cfg public.notification_settings%rowtype; caption text; reference text;
begin
  if new.event not in ('booking_reminder','course_batch_reminder') or old.expanded_at is not null or new.expanded_at is null
    or new.occurs_at<=now() or new.due_at<now()-interval '1 hour' then return null; end if;
  select * into cfg from public.notification_settings;
  if not cfg.in_app_enabled or new.event=any(cfg.disabled_events) then return null; end if;
  if new.booking_id is not null then
    select b.booking_reference into reference from public.bookings b join public.notification_consents c on c.booking_id=b.id
      where b.id=new.booking_id and b.status='confirmed' and b.scheduled_start_at=new.occurs_at
      and (b.confirmed_at is null or b.confirmed_at<=new.created_at) and new.reminder_hours=any(cfg.appointment_hours)
      and c.revoked_at is null and c.reminders_allowed;
    caption:='Upcoming appointment';
  else
    select q.reference into reference from public.course_admissions a join public.course_batches b on b.id=a.batch_id
      join public.enquiries q on q.id=a.enquiry_id join public.notification_consents c on c.enquiry_id=q.id
      join public.courses co on co.id=a.course_id
      where a.id=new.admission_id and a.cancelled_at is null and q.status='admission_confirmed'
        and b.notification_version=new.schedule_version and b.admission_status in ('upcoming','open','closed')
        and b.publication_status='published' and b.archived_at is null and co.publication_status='published' and co.archived_at is null
        and new.occurs_at=(b.start_date+cfg.course_anchor) at time zone private.booking_timezone()
        and new.reminder_hours=any(cfg.course_hours) and c.revoked_at is null and c.reminders_allowed;
    caption:='Upcoming course batch';
  end if;
  if not found then return null; end if;
  insert into public.notifications(event_id,recipient_id,category,event_type,title,reference,related_id,dedupe_key)
    select new.id,a.id,'reminders',new.event,caption,reference,coalesce(new.booking_id,new.enquiry_id),new.event_key
    from public.admin_profiles a where a.is_active and (cardinality(cfg.admin_recipients)=0 or a.id=any(cfg.admin_recipients))
    on conflict(recipient_id,dedupe_key) do nothing;
  return null;
end;
$$;
create trigger notification_due_inbox after update of expanded_at on private.customer_notification_events
  for each row execute function private.notify_due_inbox();

create function private.log_notification_delivery() returns trigger language plpgsql set search_path='' as $$
declare cfg public.notification_settings%rowtype;
begin
  if tg_op='UPDATE' and new.status=old.status and new.failure_code is not distinct from old.failure_code then return null; end if;
  insert into public.notification_delivery_logs(outbox_id,status,code) values(new.id,new.status,new.failure_code);
  if new.status in ('failed','unknown') then
    select * into cfg from public.notification_settings;
    if cfg.in_app_enabled and cfg.failure_alerts then
      insert into public.notifications(event_id,recipient_id,category,event_type,title,reference,related_id,dedupe_key)
        select new.event_id,a.id,'failures',new.event_type,
          case when new.simulated then 'Simulated delivery issue' else 'Notification delivery needs attention' end,
          new.reference,new.id,'failure:'||new.id::text
        from public.admin_profiles a where a.is_active and (cardinality(cfg.admin_recipients)=0 or a.id=any(cfg.admin_recipients))
        on conflict(recipient_id,dedupe_key) do nothing;
    end if;
  end if;
  return null;
end;
$$;
create trigger notification_delivery_audit after insert or update of status,failure_code on public.notification_outbox
  for each row execute function private.log_notification_delivery();

create function public.notification_claim(p_limit integer default 5) returns table(id uuid,lease_key uuid)
language plpgsql security definer set search_path='' as $$
declare cfg public.notification_settings%rowtype; run_at timestamptz:=clock_timestamp(); e record; reference text;
begin
  select * into cfg from public.notification_settings;
  perform private.plan_notifications(run_at);
  for e in select ev.* from private.customer_notification_events ev where ev.expanded_at is null and ev.due_at<=run_at
    order by ev.due_at,ev.id limit 100 for update skip locked loop
    select coalesce(
      (select b.booking_reference from public.bookings b where b.id=e.booking_id),
      (select q.reference from public.enquiries q where q.id=e.enquiry_id)) into reference;
    if not e.event=any(cfg.disabled_events) and e.due_at>=run_at-interval '24 hours' then
      if cfg.email_enabled then
        insert into public.notification_outbox(event_id,event_type,reference,channel)
          values(e.id,e.event,reference,'email') on conflict do nothing;
        if e.event in ('booking_requested','enquiry_received','course_enquiry_created') then
          insert into public.notification_outbox(event_id,event_type,reference,channel,admin_id)
            select e.id,e.event,reference,'email',a.id from public.admin_profiles a where a.is_active and a.id=any(cfg.admin_recipients)
            on conflict do nothing;
        end if;
      end if;
      if cfg.whatsapp_enabled then
        insert into public.notification_outbox(event_id,event_type,reference,channel)
          values(e.id,e.event,reference,'whatsapp') on conflict do nothing;
      end if;
    end if;
    update private.customer_notification_events ev set expanded_at=run_at where ev.id=e.id;
  end loop;
  update public.notification_outbox o set
    status=case when o.started_at is null then 'retry_scheduled' else 'unknown' end,
    failure_code=case when o.started_at is null then 'lease_expired_before_attempt' else 'interrupted_attempt' end,
    lease_key=null,lease_until=null,available_at=run_at,updated_at=run_at
    where o.id in (select j.id from public.notification_outbox j where j.status='processing' and j.lease_until<=run_at
      order by j.lease_until limit 100 for update skip locked);
  return query with possible as (
    select o.id from public.notification_outbox o where o.status in ('queued','retry_scheduled') and o.available_at<=run_at
    order by o.available_at,o.id limit greatest(1,least(coalesce(p_limit,5),10)) for update skip locked
  )
  update public.notification_outbox o set status='processing',lease_key=gen_random_uuid(),lease_until=run_at+interval '3 minutes',
    started_at=null,updated_at=run_at
    from possible where o.id=possible.id returning o.id,o.lease_key;
end;
$$;

create function public.notification_prepare(p_id uuid,p_lease uuid,p_recheck boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare job public.notification_outbox%rowtype; event private.customer_notification_events%rowtype; cfg public.notification_settings%rowtype;
  b public.bookings%rowtype; e public.enquiries%rowtype; c public.notification_consents%rowtype; a public.course_admissions%rowtype;
  batch public.course_batches%rowtype; site public.site_settings%rowtype; tmpl public.notification_templates%rowtype;
  zone text:=private.booking_timezone(); run_at timestamptz:=clock_timestamp(); recipient text; reason text; target_audience text:='customer';
  next_status text:='skipped'; person text; title text; service text; appointment timestamptz; venue text; artist text; batch_date date;
begin
  select * into job from public.notification_outbox j where j.id=p_id and j.status='processing' and j.lease_key=p_lease
    and j.lease_until>run_at and ((j.started_at is not null)=p_recheck) for update;
  if not found then return null; end if;
  select * into cfg from public.notification_settings;
  select * into event from private.customer_notification_events where id=job.event_id;
  select * into site from public.site_settings;
  if event.event=any(cfg.disabled_events) or job.channel='email' and not cfg.email_enabled or job.channel='whatsapp' and not cfg.whatsapp_enabled then
    reason:='channel_or_event_disabled';
  elsif event.due_at<run_at-interval '24 hours' then reason:='event_expired';
  end if;
  if event.booking_id is not null then
    select * into b from public.bookings where id=event.booking_id;
    select * into c from public.notification_consents where booking_id=event.booking_id;
    select string_agg(s.service_name,', ' order by s.service_name) into service from public.booking_services s where s.booking_id=b.id;
    select ar.title into artist from public.artists ar where ar.id=b.assigned_artist_id;
    person:=b.customer_name; appointment:=b.scheduled_start_at; venue:=coalesce(b.venue_address,b.event_location);
    recipient:=case job.channel when 'email' then b.customer_email else b.customer_phone end;
    if reason is null and job.admin_id is null then
      if b.status is distinct from (case event.event when 'booking_requested' then 'pending' when 'booking_confirmed' then 'confirmed'
        when 'booking_rejected' then 'rejected' when 'reschedule_requested' then 'reschedule_requested' when 'booking_cancelled' then 'cancelled'
        when 'booking_completed' then 'completed' when 'booking_reminder' then 'confirmed' end)
        or event.event in ('booking_confirmed','booking_reminder') and (b.scheduled_start_at is distinct from event.occurs_at or b.confirmed_at>event.created_at)
        or event.event='booking_reminder' and (b.scheduled_start_at<=run_at or event.due_at<run_at-interval '1 hour'
          or not event.reminder_hours=any(cfg.appointment_hours)) then reason:='schedule_changed'; next_status:='cancelled';
      end if;
    end if;
  else
    select * into e from public.enquiries where id=event.enquiry_id;
    select * into c from public.notification_consents where enquiry_id=event.enquiry_id;
    select s.title into service from public.services s where s.id=e.service_id;
    select co.title into title from public.courses co where co.id=e.course_id;
    person:=e.customer_name; recipient:=case job.channel when 'email' then e.customer_email else e.customer_phone end;
    if event.admission_id is not null then
      select * into a from public.course_admissions where id=event.admission_id;
      select * into batch from public.course_batches where id=a.batch_id;
      batch_date:=batch.start_date;
      if reason is null and (a.id is null or a.cancelled_at is not null or e.status<>'admission_confirmed'
        or batch.publication_status<>'published' or batch.archived_at is not null
        or not exists(select 1 from public.courses co where co.id=a.course_id and co.publication_status='published' and co.archived_at is null)
        or (batch.admission_status='cancelled') is distinct from (event.event='course_batch_cancelled')
        or event.schedule_version is not null and event.schedule_version<>batch.notification_version
        or event.event='course_batch_reminder' and (batch.admission_status not in ('upcoming','open','closed')
          or event.occurs_at<=run_at or event.due_at<run_at-interval '1 hour'
          or event.occurs_at is distinct from (batch.start_date+cfg.course_anchor) at time zone zone
          or not event.reminder_hours=any(cfg.course_hours))) then reason:='schedule_changed'; next_status:='cancelled'; end if;
    end if;
  end if;
  if job.admin_id is not null then
    target_audience:='admin';
    select u.email into recipient from auth.users u join public.admin_profiles p on p.id=u.id
      where p.id=job.admin_id and p.is_active and p.id=any(cfg.admin_recipients);
  elsif reason is null and (c.id is null or c.revoked_at is not null or job.channel='email' and not c.email_allowed
    or job.channel='whatsapp' and not c.whatsapp_allowed or event.reminder_hours is not null and not c.reminders_allowed) then
    reason:='consent_unavailable';
  end if;
  if reason is null and (recipient is null or
    (job.channel='email' and (length(recipient)>254 or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or (job.channel='whatsapp' and recipient !~ '^\+[1-9][0-9]{7,14}$')) then reason:='recipient_unavailable'; end if;
  if reason is null then
    select * into tmpl from public.notification_templates t where t.event_type=event.event and t.channel=job.channel and t.audience=target_audience
      and t.language=cfg.preferred_language;
    if (tmpl.id is not null and not tmpl.enabled) or (job.channel='whatsapp' and tmpl.provider_template is null) then reason:='template_disabled';
    elsif tmpl.id is null and split_part(cfg.preferred_language,'_',1)<>'en' then reason:='template_language_unavailable'; end if;
  end if;
  if reason is not null then
    update public.notification_outbox set status=next_status,failure_code=reason,lease_key=null,lease_until=null,updated_at=run_at where id=p_id;
    return null;
  end if;
  if not p_recheck then
    update public.notification_outbox set started_at=run_at,last_attempt_at=run_at,attempt_count=attempt_count+1,
      masked_recipient=case job.channel when 'email' then left(recipient,1)||'•••@•••' else '•••'||right(recipient,4) end,updated_at=run_at where id=p_id;
  end if;
  return jsonb_build_object('recipient',recipient,'event',event.event,'channel',job.channel,'audience',target_audience,'language',cfg.preferred_language,
    'template',case when tmpl.id is not null then to_jsonb(tmpl) end,'timezone',zone,'appointment',appointment,'batch_date',batch_date,
    'logo_path',site.logo_path,'values',jsonb_strip_nulls(jsonb_build_object(
      'customer_name',case when target_audience='customer' then person end,
      'booking_reference',job.reference,'service_name',service,'artist_name',artist,'venue',case when target_audience='customer' then venue end,
      'course_name',title,'business_name',site.business_name,'business_phone',site.phone,'business_email',site.email)));
end;
$$;

create function private.apply_notification_webhook(p_provider text,p_message_id text) returns void language plpgsql set search_path='' as $$
declare signal private.notification_webhook_events%rowtype;
begin
  select * into signal from private.notification_webhook_events e where e.provider=p_provider and e.provider_message_id=p_message_id
    order by case e.status when 'delivered' then 3 when 'failed' then 2 else 1 end desc,e.observed_at desc,e.id desc limit 1;
  if not found then return; end if;
  update public.notification_outbox o set status=signal.status,provider_observed_at=signal.observed_at,
    failure_code=case when signal.status='failed' then 'provider_reported_failure' end,updated_at=clock_timestamp()
    where o.provider=p_provider and o.provider_message_id=p_message_id and not o.simulated
      and (o.status in ('provider_accepted','unknown') or o.status='failed' and signal.status in ('failed','delivered') or o.status='delivered' and signal.status='delivered');
end;
$$;

create function public.notification_finish(p_id uuid,p_lease uuid,p_result jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare job public.notification_outbox%rowtype; cfg public.notification_settings%rowtype;
  result record; next_status text; next_at timestamptz:=clock_timestamp();
begin
  if jsonb_typeof(p_result) is distinct from 'object' or length(p_result::text)>900 then raise exception 'Invalid delivery result.' using errcode='22023'; end if;
  select * into result from jsonb_to_record(p_result) as x(outcome text,provider text,message_id text,code text,simulated boolean);
  if coalesce(result.outcome,'') not in ('provider_accepted','transient','failed','unknown','skipped')
    or coalesce(result.provider,'') not in ('resend','whatsapp','mock')
    or result.outcome='provider_accepted' and coalesce(length(result.message_id),0) not between 1 and 200
    or result.outcome<>'provider_accepted' and result.message_id is not null
    or result.code is not null and result.code !~ '^[a-z_]{2,64}$'
    or (result.provider='mock') is distinct from coalesce(result.simulated,false) then raise exception 'Invalid delivery result.' using errcode='22023'; end if;
  if result.message_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('notification-provider:'||result.provider||':'||result.message_id,0));
  end if;
  select * into job from public.notification_outbox where id=p_id and status='processing' and lease_key=p_lease and started_at is not null
    and lease_until>next_at for update;
  if not found or (result.provider not in ('mock',case job.channel when 'email' then 'resend' else 'whatsapp' end)) then return false; end if;
  select * into cfg from public.notification_settings;
  next_status:=result.outcome;
  if result.outcome='transient' then
    next_status:=case when job.attempt_count<cfg.retry_limit then 'retry_scheduled' else 'failed' end;
    if next_status='retry_scheduled' then next_at:=next_at+make_interval(secs=>least(3600,60*power(2,job.attempt_count-1)::int)); end if;
  end if;
  update public.notification_outbox set status=next_status,provider=result.provider,provider_message_id=result.message_id,
    failure_code=result.code,simulated=coalesce(result.simulated,false),lease_key=null,lease_until=null,available_at=next_at,
    updated_at=clock_timestamp() where id=p_id;
  if result.message_id is not null and result.provider<>'mock' then perform private.apply_notification_webhook(result.provider,result.message_id); end if;
  return true;
end;
$$;

create function public.notification_webhook(p_provider text,p_events jsonb) returns void language plpgsql security definer set search_path='' as $$
declare item record;
begin
  if coalesce(p_provider,'') not in ('resend','whatsapp') or jsonb_typeof(p_events) is distinct from 'array'
    or jsonb_array_length(p_events)>100 then raise exception 'Invalid webhook.' using errcode='22023'; end if;
  for item in select * from jsonb_to_recordset(p_events) as x(event_key text,message_id text,status text,observed_at timestamptz)
      order by message_id,event_key loop
    if coalesce(length(item.event_key),0) not between 1 and 250 or coalesce(length(item.message_id),0) not between 1 and 200
      or coalesce(item.status,'') not in ('provider_accepted','delivered','failed') or item.observed_at is null
      or not isfinite(item.observed_at) or item.observed_at>now()+interval '10 minutes' then
      raise exception 'Invalid webhook event.' using errcode='22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('notification-provider:'||p_provider||':'||item.message_id,0));
    insert into private.notification_webhook_events(provider,event_key,provider_message_id,status,observed_at)
      values(p_provider,item.event_key,item.message_id,item.status,item.observed_at)
      on conflict(provider,event_key) do nothing;
    if found then perform private.apply_notification_webhook(p_provider,item.message_id); end if;
  end loop;
end;
$$;

create function public.cms_notification_retry(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  update public.notification_outbox o set status='retry_scheduled',manual_retry_used=true,available_at=clock_timestamp(),
    started_at=null,lease_key=null,lease_until=null,updated_at=clock_timestamp()
    where o.id=p_id and o.status='failed' and not o.manual_retry_used and o.provider_message_id is null
      and o.failure_code in ('provider_temporarily_unavailable','template_check_unavailable') and not o.simulated
      and exists(select 1 from private.customer_notification_events e where e.id=o.event_id and e.due_at>=now()-interval '24 hours');
  if found then
    insert into public.audit_logs(admin_id,entity,record_key,operation) values(auth.uid(),'notification_outbox',p_id::text,'update');
    return true;
  end if;
  return false;
end;
$$;

create function public.notification_prune() returns void language plpgsql security definer set search_path='' as $$
declare cutoff timestamptz;
begin
  select now()-make_interval(days=>retention_days) into cutoff from public.notification_settings;
  delete from public.notifications where id in (select id from public.notifications where created_at<cutoff order by created_at limit 500);
  delete from private.notification_webhook_events where id in (select id from private.notification_webhook_events where created_at<cutoff order by created_at limit 500);
  delete from private.customer_notification_events e where e.id in (select old.id from private.customer_notification_events old
    where old.created_at<cutoff and not exists(select 1 from public.notification_outbox j where j.event_id=old.id and j.status in ('queued','processing','retry_scheduled'))
    order by old.created_at limit 500);
end;
$$;

revoke all on function private.plan_notifications(timestamptz),private.notify_due_inbox(),private.log_notification_delivery(),private.apply_notification_webhook(text,text)
 from public,anon,authenticated;
revoke all on function public.cms_notification_settings(timestamptz,jsonb),public.cms_notification_template(jsonb,timestamptz,boolean),
  public.cms_notification_retry(uuid) from public,anon,authenticated;
grant execute on function public.cms_notification_settings(timestamptz,jsonb),public.cms_notification_template(jsonb,timestamptz,boolean),
  public.cms_notification_retry(uuid) to authenticated;
revoke all on function public.notification_provider_check(text,text,text),public.notification_claim(integer),public.notification_prepare(uuid,uuid,boolean),
  public.notification_finish(uuid,uuid,jsonb),public.notification_webhook(text,jsonb),public.notification_prune() from public,anon,authenticated;
grant execute on function public.notification_provider_check(text,text,text),public.notification_claim(integer),public.notification_prepare(uuid,uuid,boolean),
  public.notification_finish(uuid,uuid,jsonb),public.notification_webhook(text,jsonb),public.notification_prune() to service_role;
commit;
