begin;

alter table private.customer_notification_events drop constraint customer_notification_events_event_check,
  add check(event in ('booking_requested','booking_confirmed','booking_rejected','reschedule_requested','booking_cancelled',
    'booking_completed','booking_reminder','enquiry_received','course_enquiry_created','course_admission_confirmed',
    'course_batch_reminder','course_batch_changed','course_batch_cancelled')),
  add column event_key text not null default gen_random_uuid()::text unique,
  add column admission_id uuid references public.course_admissions(id) on delete restrict,
  add column occurs_at timestamptz,
  add column schedule_version uuid,
  add column due_at timestamptz not null default now(),
  add column expanded_at timestamptz;
-- Preserve earlier events for audit. Delivery applies to new events after rollout.
update private.customer_notification_events set expanded_at=now() where expanded_at is null;
create index notification_events_ready_idx on private.customer_notification_events(due_at,id) where expanded_at is null;
create index notification_events_booking_idx on private.customer_notification_events(booking_id,event,created_at);
alter table public.course_batches add column notification_version uuid not null default gen_random_uuid();

create table public.notification_settings (
  id uuid primary key default '00000000-0000-4000-8000-000000000001' check(id='00000000-0000-4000-8000-000000000001'),
  email_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  in_app_enabled boolean not null default true,
  disabled_events text[] not null default '{}',
  admin_recipients uuid[] not null default '{}',
  appointment_hours integer[] not null default array[24],
  course_hours integer[] not null default array[24],
  course_anchor time not null default '09:00',
  failure_alerts boolean not null default true,
  preferred_language text not null default 'en',
  retry_limit integer not null default 3 check(retry_limit between 1 and 5),
  retention_days integer not null default 180 check(retention_days between 30 and 730),
  provider_checks jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.notification_settings default values;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references private.customer_notification_events(id) on delete set null,
  recipient_id uuid not null references public.admin_profiles(id) on delete cascade,
  category text not null check(category in ('bookings','enquiries','courses','reminders','system','failures')),
  event_type text not null,
  title text not null,
  reference text,
  related_id uuid,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique(recipient_id,dedupe_key)
);
create index notifications_inbox_idx on public.notifications(recipient_id,created_at desc,id);
create index notifications_unread_idx on public.notifications(recipient_id,created_at desc) where read_at is null;

create table public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  audience text not null check(audience in ('customer','admin')),
  channel text not null check(channel in ('email','whatsapp')),
  name text not null check(length(name) between 1 and 120),
  subject text check(length(subject)<=180),
  body text not null check(length(body) between 1 and 4000),
  language text not null check(language ~ '^[a-z]{2,3}(_[A-Z]{2})?$'),
  enabled boolean not null default true,
  provider_template text check(provider_template ~ '^[a-z0-9_]{1,100}$'),
  provider_variables text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_type,audience,channel,language)
);

create table public.notification_consents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings(id) on delete cascade,
  enquiry_id uuid unique references public.enquiries(id) on delete cascade,
  email_allowed boolean not null,
  whatsapp_allowed boolean not null,
  reminders_allowed boolean not null,
  captured_at timestamptz not null default clock_timestamp(),
  revoked_at timestamptz,
  check(num_nonnulls(booking_id,enquiry_id)=1)
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references private.customer_notification_events(id) on delete cascade,
  event_type text not null,
  reference text,
  channel text not null check(channel in ('email','whatsapp')),
  admin_id uuid references public.admin_profiles(id) on delete cascade,
  status text not null default 'queued' check(status in ('queued','processing','provider_accepted','delivered','failed','retry_scheduled','cancelled','skipped','unknown')),
  provider text check(provider in ('resend','whatsapp','mock')),
  provider_message_id text,
  provider_observed_at timestamptz,
  masked_recipient text,
  attempt_count int not null default 0,
  available_at timestamptz not null default now(),
  lease_key uuid,
  lease_until timestamptz,
  started_at timestamptz,
  last_attempt_at timestamptz,
  failure_code text,
  simulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct(event_id,channel,admin_id)
);
create index notification_outbox_ready_idx on public.notification_outbox(available_at,id) where status in ('queued','retry_scheduled');
create index notification_outbox_lease_idx on public.notification_outbox(lease_until) where status='processing';
create index notification_outbox_history_idx on public.notification_outbox(created_at desc,id);
create unique index notification_outbox_provider_message_idx on public.notification_outbox(provider,provider_message_id) where provider_message_id is not null;

create table public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid not null references public.notification_outbox(id) on delete cascade,
  status text not null,
  code text,
  created_at timestamptz not null default clock_timestamp()
);
create index notification_delivery_logs_outbox_idx on public.notification_delivery_logs(outbox_id,created_at desc);

create table private.notification_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check(provider in ('resend','whatsapp')),
  event_key text not null,
  provider_message_id text not null,
  status text not null check(status in ('provider_accepted','delivered','failed')),
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique(provider,event_key)
);
create index notification_webhook_message_idx on private.notification_webhook_events(provider,provider_message_id);
revoke all on private.notification_webhook_events from public,anon,authenticated;

do $$
declare name text;
begin
  foreach name in array array['notifications','notification_settings','notification_templates','notification_consents','notification_outbox','notification_delivery_logs'] loop
    execute format('alter table public.%I enable row level security',name);
    execute format('revoke all on table public.%I from public,anon,authenticated',name);
    execute format('grant select on table public.%I to authenticated',name);
    if name='notifications' then
      execute 'create policy recipient_read on public.notifications for select to authenticated using (recipient_id=(select auth.uid()) and (select private.is_cms_admin()))';
    else
      execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_cms_admin()))',name);
    end if;
  end loop;
end;
$$;

create trigger notification_settings_touch before update on public.notification_settings for each row execute function private.touch_cms_row();
create trigger notification_settings_audit after update on public.notification_settings for each row execute function private.audit_cms_change();
create trigger notification_templates_touch before update on public.notification_templates for each row execute function private.touch_cms_row();
create trigger notification_templates_audit after insert or update on public.notification_templates for each row execute function private.audit_cms_change();

create function private.notification_event_labels()
returns table(event_type text,category text,title text) language sql immutable set search_path='' as $$
  values ('booking_requested','bookings','New booking request'),('booking_confirmed','bookings','Booking confirmed'),
    ('booking_rejected','bookings','Booking declined'),('reschedule_requested','bookings','Appointment reschedule requested'),
    ('booking_cancelled','bookings','Booking cancelled'),('booking_completed','bookings','Appointment completed'),
    ('booking_reminder','reminders','Upcoming appointment'),('enquiry_received','enquiries','New customer enquiry'),
    ('course_enquiry_created','courses','New course enquiry'),('course_admission_confirmed','courses','Course admission confirmed'),
    ('course_batch_reminder','reminders','Upcoming course batch'),('course_batch_changed','courses','Course batch schedule changed'),
    ('course_batch_cancelled','courses','Course batch cancelled')
$$;

create function private.add_notification_inbox() returns trigger language plpgsql set search_path='' as $$
declare settings public.notification_settings%rowtype; label record; reference text;
begin
  select * into settings from public.notification_settings;
  if not settings.in_app_enabled or new.event=any(settings.disabled_events) or new.event in ('booking_reminder','course_batch_reminder') then return null; end if;
  select * into label from private.notification_event_labels() where event_type=new.event;
  if new.booking_id is not null then select booking_reference into reference from public.bookings where id=new.booking_id;
  else select e.reference into reference from public.enquiries e where id=new.enquiry_id; end if;
  insert into public.notifications(event_id,recipient_id,category,event_type,title,reference,related_id,dedupe_key)
    select new.id,a.id,label.category,new.event,label.title,reference,coalesce(new.booking_id,new.enquiry_id),new.event_key
    from public.admin_profiles a where a.is_active and (cardinality(settings.admin_recipients)=0 or a.id=any(settings.admin_recipients))
    on conflict(recipient_id,dedupe_key) do nothing;
  return null;
end;
$$;
create trigger notification_inbox after insert on private.customer_notification_events for each row execute function private.add_notification_inbox();

create or replace function private.record_booking_event() returns trigger language plpgsql set search_path='' as $$
declare prior text; event_name text;
begin
  if tg_op='UPDATE' then
    if old.status=new.status then return null; end if;
    prior := old.status;
    update public.notification_outbox o set status='cancelled',failure_code='schedule_changed',updated_at=now()
      from private.customer_notification_events e where e.id=o.event_id and e.booking_id=new.id and e.event='booking_reminder'
        and (o.status in ('queued','retry_scheduled') or o.status='processing' and o.started_at is null);
  end if;
  insert into public.booking_status_history(booking_id,previous_status,new_status,changed_by,reason)
    values(new.id,prior,new.status,auth.uid(),new.status_reason);
  event_name := case new.status when 'pending' then 'booking_requested' when 'confirmed' then 'booking_confirmed'
    when 'rejected' then 'booking_rejected' when 'reschedule_requested' then 'reschedule_requested'
    when 'cancelled' then 'booking_cancelled' when 'completed' then 'booking_completed' end;
  if event_name is not null then
    insert into private.customer_notification_events(event,booking_id,occurs_at) values(event_name,new.id,new.scheduled_start_at);
  end if;
  return null;
end;
$$;

create or replace function private.record_enquiry_event() returns trigger language plpgsql set search_path='' as $$
begin
  insert into private.customer_notification_events(event,enquiry_id,event_key)
    values(case when new.course_id is null then 'enquiry_received' else 'course_enquiry_created' end,new.id,'enquiry:'||new.id::text)
    on conflict(event_key) do nothing;
  return null;
end;
$$;

create function private.record_course_admission_event() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into private.customer_notification_events(event,enquiry_id,admission_id,event_key)
      values('course_admission_confirmed',new.enquiry_id,new.id,'admission:'||new.id::text)
      on conflict(event_key) do nothing;
  elsif new.cancelled_at is distinct from old.cancelled_at and new.cancelled_at is not null then
    update public.notification_outbox o set status='cancelled',failure_code='admission_cancelled',updated_at=now()
      from private.customer_notification_events e where e.id=o.event_id and e.admission_id=new.id
        and e.event in ('course_batch_reminder','course_batch_changed','course_admission_confirmed')
        and (o.status in ('queued','retry_scheduled') or o.status='processing' and o.started_at is null);
  end if;
  return null;
end;
$$;
create trigger notification_course_admission after insert or update of cancelled_at on public.course_admissions
  for each row execute function private.record_course_admission_event();

create function private.change_course_notification_version() returns trigger language plpgsql set search_path='' as $$
begin
  if (new.start_date,new.end_date,new.schedule,new.training_location,new.training_mode,
    new.admission_status='cancelled',new.publication_status,new.archived_at is null)
    is distinct from (old.start_date,old.end_date,old.schedule,old.training_location,old.training_mode,
    old.admission_status='cancelled',old.publication_status,old.archived_at is null) then new.notification_version:=gen_random_uuid(); end if;
  return new;
end;
$$;
create trigger course_notification_version before update on public.course_batches for each row execute function private.change_course_notification_version();

create function private.record_course_batch_event() returns trigger language plpgsql set search_path='' as $$
declare kind text;
begin
  if new.notification_version=old.notification_version then return null; end if;
  update public.notification_outbox o set status='cancelled',failure_code='schedule_changed',updated_at=now()
    from private.customer_notification_events e join public.course_admissions a on a.id=e.admission_id
    where e.id=o.event_id and a.batch_id=new.id and e.event in ('course_batch_reminder','course_batch_changed')
      and (o.status in ('queued','retry_scheduled') or o.status='processing' and o.started_at is null);
  if new.publication_status<>'published' or new.archived_at is not null then return null; end if;
  if new.admission_status='cancelled' and old.admission_status<>'cancelled' then kind:='course_batch_cancelled';
  elsif new.admission_status<>'cancelled' then kind:='course_batch_changed'; end if;
  if kind is not null then
    insert into private.customer_notification_events(event,enquiry_id,admission_id,schedule_version,event_key)
      select kind,a.enquiry_id,a.id,new.notification_version,kind||':'||a.id::text||':'||new.notification_version::text
      from public.course_admissions a where a.batch_id=new.id and a.cancelled_at is null
      on conflict(event_key) do nothing;
  end if;
  return null;
end;
$$;
create trigger course_notification_batch after update on public.course_batches for each row execute function private.record_course_batch_event();

create function public.submit_notification_intake(p_kind text,p_request uuid,p_values jsonb,p_preferences jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare receipt text; related uuid; existing boolean; prefs record;
begin
  if p_kind is null or p_kind not in ('booking','enquiry','course') or p_request is null or jsonb_typeof(p_values) is distinct from 'object'
    or length(p_values::text)>10000 or jsonb_typeof(p_preferences) is distinct from 'object' or length(p_preferences::text)>180 then
    raise exception 'Invalid request.' using errcode='22023';
  end if;
  if p_kind='course' and p_values->'consent' is distinct from 'true'::jsonb then raise exception 'Invalid request.' using errcode='22023'; end if;
  select * into prefs from jsonb_to_record(p_preferences) as x(email boolean,whatsapp boolean,reminders boolean);
  if p_kind='booking' then
    perform pg_advisory_xact_lock(hashtextextended('booking-request:'||p_request::text,0));
    existing:=exists(select 1 from public.bookings where request_key=p_request);
    receipt:=public.submit_booking_request(p_request,p_values);
    select id into related from public.bookings where request_key=p_request;
    if not existing then insert into public.notification_consents(booking_id,email_allowed,whatsapp_allowed,reminders_allowed)
      values(related,coalesce(prefs.email,false),coalesce(prefs.whatsapp,false),coalesce(prefs.reminders,false)); end if;
  else
    perform pg_advisory_xact_lock(hashtextextended('course-enquiry:'||p_request::text,0));
    existing:=exists(select 1 from public.enquiries where request_key=p_request);
    if p_kind='course' then
      receipt:=public.submit_course_enquiry(p_request,p_values->>'slug',p_values->>'name',p_values->>'phone',
        p_values->>'email',(p_values->>'batch')::uuid,p_values->>'mode',p_values->>'experience',p_values->>'message',true);
    else receipt:=public.submit_customer_enquiry(p_request,p_values); end if;
    select id into related from public.enquiries where request_key=p_request;
    if not existing then insert into public.notification_consents(enquiry_id,email_allowed,whatsapp_allowed,reminders_allowed)
      values(related,coalesce(prefs.email,false),coalesce(prefs.whatsapp,false),p_kind='course' and coalesce(prefs.reminders,false)); end if;
  end if;
  return receipt;
end;
$$;

create function public.cms_notification_read(p_id uuid default null) returns void language plpgsql security definer set search_path='' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  update public.notifications set read_at=clock_timestamp() where recipient_id=auth.uid() and read_at is null and (p_id is null or id=p_id);
end;
$$;

create function public.cms_revoke_notification_consent(p_id uuid,p_kind text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  update public.notification_consents set revoked_at=clock_timestamp() where revoked_at is null
    and (p_kind='booking' and booking_id=p_id or p_kind='enquiry' and enquiry_id=p_id);
end;
$$;
create trigger consent_audit after update on public.notification_consents for each row execute function private.audit_cms_change();

revoke all on function private.notification_event_labels(),private.add_notification_inbox(),private.record_course_admission_event(),
  private.change_course_notification_version(),private.record_course_batch_event() from public,anon,authenticated;
revoke all on function public.submit_notification_intake(text,uuid,jsonb,jsonb),public.cms_notification_read(uuid),
  public.cms_revoke_notification_consent(uuid,text) from public,anon,authenticated;
grant execute on function public.submit_notification_intake(text,uuid,jsonb,jsonb) to anon,authenticated;
grant execute on function public.cms_notification_read(uuid),public.cms_revoke_notification_consent(uuid,text) to authenticated;
commit;
