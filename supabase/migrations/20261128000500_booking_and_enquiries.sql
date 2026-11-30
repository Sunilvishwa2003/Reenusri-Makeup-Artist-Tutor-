begin;

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

alter table public.site_settings
  add column booking_timezone text not null default 'Asia/Kolkata',
  add column booking_event_types text[] not null default array['Wedding','Engagement','Reception','Party','Photoshoot','Other'],
  add column contact_map_url text check (length(contact_map_url) <= 1500),
  add column customer_retention_days integer check (customer_retention_days between 1 and 3650),
  add column customer_privacy_notice text check (length(customer_privacy_notice) <= 2000);

create function private.customer_reference(prefix text) returns text language sql volatile set search_path = '' as $$
  select prefix || '-' || to_char(now() at time zone coalesce((select booking_timezone from public.site_settings limit 1),'Asia/Kolkata'),'YYYY')
    || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,14))
$$;

alter table public.enquiries
  add column enquiry_type text not null default 'general' check (enquiry_type in ('general','service','bridal','course','other')),
  add column service_id uuid references public.services(id) on delete restrict,
  add column request_digest bytea;
update public.enquiries set enquiry_type = 'course' where course_id is not null;
update public.enquiries set reference = private.customer_reference('ENQ') where reference is null;
alter table public.enquiries alter column reference set default private.customer_reference('ENQ'),
  add check ((enquiry_type = 'course') = (course_id is not null)),
  add check (course_id is null or service_id is null);
create index enquiries_type_created_idx on public.enquiries(enquiry_type,created_at desc);
create index enquiries_service_created_idx on public.enquiries(service_id,created_at desc);

create function private.classify_course_enquiry() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.course_id is not null then new.enquiry_type := 'course'; end if;
  return new;
end;
$$;
create trigger classify_course_enquiry before insert on public.enquiries for each row execute function private.classify_course_enquiry();

alter table public.bookings
  drop constraint bookings_status_check,
  add constraint bookings_status_check check (status in ('pending','confirmed','reschedule_requested','rejected','cancelled','completed')),
  add column booking_reference text not null default private.customer_reference('RMB') unique,
  add column preferred_artist_id uuid references public.artists(id) on delete restrict,
  add column assigned_artist_id uuid references public.artists(id) on delete restrict,
  add column event_type text check (length(event_type) <= 80),
  add column event_date date,
  add column preferred_start_time time,
  add column scheduled_start_at timestamptz,
  add column scheduled_end_at timestamptz,
  add column event_location text check (length(event_location) <= 160),
  add column venue_address text check (length(venue_address) <= 500),
  add column number_of_people integer check (number_of_people between 1 and 100),
  add column customer_requirements text check (length(customer_requirements) <= 3000),
  add column estimated_amount_inr numeric(14,2) check (estimated_amount_inr >= 0),
  add column final_amount_inr numeric(14,2) check (final_amount_inr >= 0),
  add column privacy_consent_at timestamptz,
  add column confirmed_at timestamptz,
  add column completed_at timestamptz,
  add column cancelled_at timestamptz,
  add column booking_source text check (booking_source in ('website','whatsapp','phone','instagram','walk_in','other')),
  add column source_enquiry_id uuid unique references public.enquiries(id) on delete restrict,
  add column admin_notes text check (length(admin_notes) <= 4000),
  add column status_reason text check (length(status_reason) <= 500),
  add column request_key uuid unique,
  add column request_digest bytea,
  add check ((scheduled_start_at is null and scheduled_end_at is null) or
    (scheduled_start_at is not null and scheduled_end_at is not null and scheduled_end_at > scheduled_start_at)),
  add check (booking_source <> 'website' or privacy_consent_at is not null);
update public.bookings set event_date = requested_date, assigned_artist_id = artist_id where requested_date is not null or artist_id is not null;
create index booking_event_idx on public.bookings(event_date,id);
create index booking_appointment_idx on public.bookings(scheduled_start_at,id) where scheduled_start_at is not null;
create index booking_assignee_idx on public.bookings(assigned_artist_id,event_date);
alter table public.bookings add constraint booking_artist_conflict exclude using gist
  (assigned_artist_id with =, tstzrange(scheduled_start_at,scheduled_end_at,'[)') with &&)
  where (status = 'confirmed' and assigned_artist_id is not null and scheduled_start_at is not null and scheduled_end_at is not null);

create table public.booking_services (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  service_name text not null,
  price_inr numeric(12,2) check (price_inr > 0),
  price_type text not null check (price_type in ('enquire','fixed','from')),
  duration_minutes integer check (duration_minutes > 0),
  unique(booking_id,service_id)
);
create index booking_services_service_idx on public.booking_services(service_id,booking_id);
insert into public.booking_services(booking_id,service_id,service_name,price_inr,price_type,duration_minutes)
select b.id,s.id,s.title,s.price_inr,s.price_type,s.duration_minutes from public.bookings b join public.services s on s.id=b.service_id;

create table public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  previous_status text,
  new_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  reason text,
  created_at timestamptz not null default clock_timestamp()
);
create index booking_history_booking_idx on public.booking_status_history(booking_id,created_at,id);

create table public.artist_availability (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists(id) on delete restrict,
  day_of_week integer not null check(day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  is_available boolean not null default true,
  effective_from date,
  effective_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(end_time > start_time),
  check(effective_until >= effective_from)
);
create index artist_availability_day_idx on public.artist_availability(artist_id,day_of_week);

create table public.artist_blocked_dates (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists(id) on delete restrict,
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text check(length(reason) <= 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(end_at > start_at)
);
create index blocked_dates_artist_time_idx on public.artist_blocked_dates(artist_id,start_at,end_at);

create table private.customer_notification_events (
  id uuid primary key default gen_random_uuid(),
  event text not null check(event in ('booking_requested','booking_confirmed','booking_rejected','reschedule_requested','booking_cancelled','enquiry_received')),
  booking_id uuid references public.bookings(id) on delete restrict,
  enquiry_id uuid references public.enquiries(id) on delete restrict,
  created_at timestamptz not null default clock_timestamp(),
  check(num_nonnulls(booking_id,enquiry_id)=1)
);
revoke all on private.customer_notification_events from public,anon,authenticated;

create table private.customer_request_rate (
  hour_start timestamptz not null,
  bucket text not null,
  hits integer not null,
  primary key(hour_start,bucket)
);
revoke all on private.customer_request_rate from public,anon,authenticated;

do $$
declare table_name text;
begin
  foreach table_name in array array['booking_services','booking_status_history','artist_availability','artist_blocked_dates'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on table public.%I from public,anon,authenticated',table_name);
    execute format('grant select on table public.%I to authenticated',table_name);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_cms_admin()))',table_name);
  end loop;
end;
$$;
create trigger availability_touch before update on public.artist_availability for each row execute function private.touch_cms_row();
create trigger availability_audit after insert or update or delete on public.artist_availability for each row execute function private.audit_cms_change();
create trigger blocked_dates_touch before update on public.artist_blocked_dates for each row execute function private.touch_cms_row();
create trigger blocked_dates_audit after insert or update or delete on public.artist_blocked_dates for each row execute function private.audit_cms_change();

create function private.booking_timezone() returns text language sql stable set search_path = '' as $$
  select coalesce((select booking_timezone from public.site_settings limit 1),'Asia/Kolkata')
$$;

create function private.lock_artist_calendar(p_artist uuid) returns void language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('artist-calendar:' || p_artist::text,0))
$$;

create function private.customer_request_limit(p_phone text) returns void language plpgsql set search_path = '' as $$
declare slot timestamptz := date_trunc('hour',now()); current_hits integer;
begin
  delete from private.customer_request_rate where hour_start < slot - interval '2 days';
  insert into private.customer_request_rate values(slot,encode(sha256(convert_to(ltrim(p_phone,'+'),'UTF8')),'hex'),1)
    on conflict(hour_start,bucket) do update set hits=customer_request_rate.hits+1 returning hits into current_hits;
  if current_hits > 5 then raise exception 'Request limit reached.' using errcode = 'P0429'; end if;
  insert into private.customer_request_rate values(slot,'all',1)
    on conflict(hour_start,bucket) do update set hits=customer_request_rate.hits+1 returning hits into current_hits;
  if current_hits > 120 then raise exception 'Request limit reached.' using errcode = 'P0429'; end if;
end;
$$;

create function private.service_is_visible(p_id uuid,p_bookable boolean) returns boolean language sql stable set search_path = '' as $$
  select exists(select 1 from public.services s where s.id=p_id and s.archived_at is null and s.publication_status='published'
    and (not p_bookable or s.is_bookable) and (s.category_id is null or exists(
      select 1 from public.categories c where c.id=s.category_id and c.archived_at is null and c.publication_status='published')))
$$;

create function private.artist_offers_services(p_artist uuid,p_services uuid[]) returns boolean language sql stable set search_path = '' as $$
  select exists(select 1 from public.artists a where a.id=p_artist and a.archived_at is null and a.publication_status='published')
    and not exists(select 1 from unnest(p_services) id where not exists(
      select 1 from public.artist_services a where a.artist_id=p_artist and a.service_id=id))
$$;

create function private.create_booking_request(p_request uuid,p_values jsonb,p_source text,p_enquiry uuid default null)
returns table(id uuid,reference text) language plpgsql set search_path = '' as $$
declare
  form record;
  previous public.bookings%rowtype;
  digest bytea := sha256(convert_to(p_values::text,'UTF8'));
  requested uuid[];
  saved uuid;
begin
  if p_request is null or jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>10000
    or p_source is null or p_source not in ('website','whatsapp','phone','instagram','walk_in','other') then
    raise exception 'Invalid booking request.' using errcode='22023';
  end if;
  select * into form from jsonb_to_record(p_values) as input(customer_name text,customer_phone text,customer_email text,
    service_ids uuid[],preferred_artist_id uuid,event_type text,event_date date,preferred_start_time time,
    event_location text,venue_address text,number_of_people int,customer_requirements text,consent boolean);
  if length(btrim(form.customer_name)) not between 1 and 100 or form.customer_name is null or form.customer_name ~ '[[:cntrl:]]'
    or form.customer_phone is null or form.customer_phone !~ '^\+?[1-9][0-9]{7,14}$'
    or (form.customer_email is not null and (length(form.customer_email)>254 or form.customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or coalesce(cardinality(form.service_ids),0) not between 1 and 12 or array_position(form.service_ids,null) is not null
    or form.event_type is null or length(form.event_type)>80 or form.event_date is null or not isfinite(form.event_date)
    or coalesce(length(btrim(form.event_location)),0) not between 1 and 160 or length(form.venue_address)>500
    or coalesce(form.number_of_people,0) not between 1 and 100 or length(form.customer_requirements)>3000
    or (p_source='website' and form.consent is distinct from true) then
    raise exception 'Invalid booking request.' using errcode='22023';
  end if;
  requested := array(select distinct item from unnest(form.service_ids) item order by item);
  perform pg_advisory_xact_lock(hashtextextended('booking-request:' || p_request::text,0));
  select * into previous from public.bookings b where b.request_key=p_request;
  if found then
    if previous.request_digest is distinct from digest or previous.booking_source <> p_source
      or previous.source_enquiry_id is distinct from p_enquiry then
      raise exception 'Invalid booking request.' using errcode='22023';
    end if;
    return query select previous.id,previous.booking_reference;
    return;
  end if;

  if form.event_date < (now() at time zone private.booking_timezone())::date
    or not exists(select 1 from public.site_settings where form.event_type=any(booking_event_types)) then
    raise exception 'Choose an available event type and a future event date.' using errcode='22023';
  end if;
  perform 1 from public.services s where s.id=any(requested) order by s.id for share;
  if exists(select 1 from unnest(requested) item where not private.service_is_visible(item,true)) then
    raise exception 'A selected service is unavailable.' using errcode='22023';
  end if;
  if form.preferred_artist_id is not null and not private.artist_offers_services(form.preferred_artist_id,requested) then
    raise exception 'The selected artist does not offer every selected service.' using errcode='22023';
  end if;
  if p_source='website' then perform private.customer_request_limit(form.customer_phone); end if;

  insert into public.bookings as b(customer_name,customer_phone,customer_email,preferred_artist_id,event_type,event_date,preferred_start_time,
    event_location,venue_address,number_of_people,customer_requirements,booking_source,source_enquiry_id,privacy_consent_at,
    request_key,request_digest,estimated_amount_inr)
  select btrim(form.customer_name),form.customer_phone,form.customer_email,form.preferred_artist_id,form.event_type,form.event_date,
    form.preferred_start_time,btrim(form.event_location),nullif(btrim(form.venue_address),''),form.number_of_people,
    nullif(btrim(form.customer_requirements),''),p_source,p_enquiry,case when form.consent then clock_timestamp() end,p_request,digest,
    (select case when bool_and(price_type='fixed' and price_inr is not null) then sum(price_inr) end
     from public.services where services.id=any(requested))
  returning b.id into saved;
  insert into public.booking_services(booking_id,service_id,service_name,price_inr,price_type,duration_minutes)
    select saved,s.id,s.title,s.price_inr,s.price_type,s.duration_minutes from public.services s where s.id=any(requested);
  return query select b.id,b.booking_reference from public.bookings b where b.id=saved;
end;
$$;

create function public.submit_booking_request(p_request uuid,p_values jsonb) returns text
language sql security definer set search_path = '' as $$
  select reference from private.create_booking_request(p_request,p_values,'website')
$$;

create function public.cms_create_booking(p_request uuid,p_values jsonb,p_source text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if p_source='website' then raise exception 'Select an offline booking source.' using errcode='22023'; end if;
  return (select id from private.create_booking_request(p_request,p_values,p_source));
end;
$$;

create function public.submit_customer_enquiry(p_request uuid,p_values jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare form record; prior public.enquiries%rowtype; digest bytea := sha256(convert_to(p_values::text,'UTF8')); receipt text;
begin
  if p_request is null or jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>6000 then
    raise exception 'Invalid enquiry.' using errcode='22023';
  end if;
  select * into form from jsonb_to_record(p_values) as input(customer_name text,customer_phone text,customer_email text,
    enquiry_type text,service_id uuid,subject text,message text,consent boolean);
  if form.consent is distinct from true or coalesce(length(btrim(form.customer_name)),0) not between 1 and 100 or form.customer_name ~ '[[:cntrl:]]'
    or not coalesce(form.customer_phone ~ '^\+?[1-9][0-9]{7,14}$',false)
    or (form.customer_email is not null and (length(form.customer_email)>254 or form.customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or coalesce(form.enquiry_type,'') not in ('general','service','bridal','other')
    or length(form.subject)>160 or coalesce(length(btrim(form.message)),0) not between 1 and 2000 then
    raise exception 'Invalid enquiry.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('course-enquiry:' || p_request::text,0));
  select * into prior from public.enquiries where request_key=p_request;
  if found then
    if prior.request_digest is distinct from digest then raise exception 'Invalid enquiry.' using errcode='22023'; end if;
    return prior.reference;
  end if;
  if form.service_id is not null and not private.service_is_visible(form.service_id,false) then
    raise exception 'A selected service is unavailable.' using errcode='22023';
  end if;
  perform private.customer_request_limit(form.customer_phone);
  insert into public.enquiries (request_key,request_digest,enquiry_type,service_id,customer_name,customer_phone,customer_email,subject,message,privacy_consent_at)
    values(p_request,digest,form.enquiry_type,form.service_id,btrim(form.customer_name),form.customer_phone,form.customer_email,
      nullif(btrim(form.subject),''),btrim(form.message),clock_timestamp())
    returning reference into receipt;
  return receipt;
end;
$$;

create function public.cms_convert_enquiry(p_id uuid,p_expected timestamptz,p_request uuid,p_values jsonb,p_source text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare original public.enquiries%rowtype; saved uuid;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if p_source='website' then raise exception 'Select an offline booking source.' using errcode='22023'; end if;
  select * into original from public.enquiries where id=p_id and enquiry_type in ('service','bridal') for update;
  if not found then raise exception 'This enquiry cannot be converted.' using errcode='22023'; end if;
  select id into saved from public.bookings where source_enquiry_id=p_id;
  if found then return saved; end if;
  if original.updated_at is distinct from p_expected then raise exception 'Reload this enquiry before converting.' using errcode='40001'; end if;
  return (select id from private.create_booking_request(p_request,p_values,p_source,p_id));
end;
$$;

create function private.local_booking_time(p_time timestamp,p_zone text) returns timestamptz
language plpgsql stable set search_path = '' as $$
declare instant timestamptz := p_time at time zone p_zone;
begin
  if not isfinite(p_time) or (instant at time zone p_zone) is distinct from p_time then
    raise exception 'Choose a valid local time.' using errcode='22023';
  end if;
  return instant;
end;
$$;

create function private.check_booking_schedule(p_booking public.bookings) returns void language plpgsql set search_path = '' as $$
declare zone text := private.booking_timezone(); local_start timestamp; local_end timestamp; selected uuid[]; minimum_minutes bigint;
begin
  if p_booking.assigned_artist_id is null or p_booking.event_date is null or p_booking.scheduled_start_at is null
    or p_booking.scheduled_end_at is null or p_booking.scheduled_start_at < clock_timestamp()
    or p_booking.scheduled_end_at <= p_booking.scheduled_start_at
    or not isfinite(p_booking.scheduled_end_at) then
    raise exception 'Assign an artist and a valid future appointment time.' using errcode='23514';
  end if;
  perform private.lock_artist_calendar(p_booking.assigned_artist_id);
  perform 1 from public.artists where id=p_booking.assigned_artist_id for share;
  select array_agg(service_id),sum(duration_minutes) into selected,minimum_minutes
    from public.booking_services where booking_id=p_booking.id;
  if selected is null and p_booking.service_id is not null then selected := array[p_booking.service_id]; end if;
  if selected is null or not private.artist_offers_services(p_booking.assigned_artist_id,selected) then
    raise exception 'The assigned artist must offer every selected service.' using errcode='23514';
  end if;
  if minimum_minutes is not null and extract(epoch from (p_booking.scheduled_end_at - p_booking.scheduled_start_at))/60 < minimum_minutes then
    raise exception 'The appointment is shorter than the saved service durations.' using errcode='23514';
  end if;
  local_start := p_booking.scheduled_start_at at time zone zone;
  local_end := p_booking.scheduled_end_at at time zone zone;
  if local_start::date <> p_booking.event_date or local_end::date <> local_start::date
    or not exists(select 1 from public.artist_availability a where a.artist_id=p_booking.assigned_artist_id
      and a.day_of_week=extract(dow from local_start)::int and a.is_available
      and (a.effective_from is null or a.effective_from <= local_start::date)
      and (a.effective_until is null or a.effective_until >= local_start::date)
      and a.start_time <= local_start::time and a.end_time >= local_end::time) then
    raise exception 'The appointment is outside the artist working hours.' using errcode='23514';
  end if;
  if exists(select 1 from public.artist_availability a where a.artist_id=p_booking.assigned_artist_id
      and a.day_of_week=extract(dow from local_start)::int and not a.is_available
      and (a.effective_from is null or a.effective_from <= local_start::date)
      and (a.effective_until is null or a.effective_until >= local_start::date)
      and a.start_time < local_end::time and a.end_time > local_start::time)
    or exists(select 1 from public.artist_blocked_dates a where a.artist_id=p_booking.assigned_artist_id
      and a.start_at < p_booking.scheduled_end_at and a.end_at > p_booking.scheduled_start_at) then
    raise exception 'The artist has a blocked period at that time.' using errcode='23514';
  end if;
end;
$$;

create function private.enforce_booking_lifecycle() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op='INSERT' then
    if new.booking_source is not null and new.status <> 'pending' then
      raise exception 'New booking requests start as pending.' using errcode='23514';
    end if;
    return new;
  end if;
  if old.status in ('completed','cancelled','rejected') and
    (new.status,new.assigned_artist_id,new.scheduled_start_at,new.scheduled_end_at,new.event_date,new.final_amount_inr)
       is distinct from (old.status,old.assigned_artist_id,old.scheduled_start_at,old.scheduled_end_at,old.event_date,old.final_amount_inr) then
    raise exception 'Closed appointments are locked.' using errcode='23514';
  end if;
  if new.status <> old.status then
    if not ((old.status='pending' and new.status in ('confirmed','rejected','cancelled','reschedule_requested'))
       or (old.status='confirmed' and new.status in ('completed','cancelled','reschedule_requested'))
       or (old.status='reschedule_requested' and new.status in ('confirmed','cancelled','rejected'))) then
      raise exception 'This booking status change is not allowed.' using errcode='23514';
    end if;
    if new.booking_source is not null and new.status in ('rejected','cancelled','reschedule_requested') and nullif(btrim(new.status_reason),'') is null then
      raise exception 'Enter a reason for changing the booking status.' using errcode='23514';
    end if;
    if new.status='confirmed' then new.confirmed_at := clock_timestamp(); end if;
    if new.status='cancelled' then new.cancelled_at := clock_timestamp(); end if;
    if new.status='completed' then
      if new.scheduled_end_at > clock_timestamp() then raise exception 'The appointment has not ended.' using errcode='23514'; end if;
      new.completed_at := clock_timestamp();
    end if;
  end if;
  -- Retain the status-only interface for imported queue rows without scheduling data.
  if new.status='confirmed' and (new.booking_source is not null or new.scheduled_start_at is not null or new.scheduled_end_at is not null)
    and (new.status,new.assigned_artist_id,new.scheduled_start_at,new.scheduled_end_at,new.event_date)
       is distinct from (old.status,old.assigned_artist_id,old.scheduled_start_at,old.scheduled_end_at,old.event_date) then
    perform private.check_booking_schedule(new);
  end if;
  if old.status='confirmed' and new.status='confirmed'
    and (new.assigned_artist_id,new.scheduled_start_at,new.scheduled_end_at,new.event_date)
       is distinct from (old.assigned_artist_id,old.scheduled_start_at,old.scheduled_end_at,old.event_date) then
    raise exception 'Request a reschedule before moving a confirmed appointment.' using errcode='23514';
  end if;
  return new;
end;
$$;
create trigger enforce_booking_lifecycle before insert or update on public.bookings for each row execute function private.enforce_booking_lifecycle();

create function private.record_booking_event() returns trigger language plpgsql set search_path = '' as $$
declare prior text; event_name text;
begin
  if tg_op='UPDATE' then
    if old.status=new.status then return null; end if;
    prior := old.status;
  end if;
  insert into public.booking_status_history(booking_id,previous_status,new_status,changed_by,reason)
    values(new.id,prior,new.status,auth.uid(),new.status_reason);
  event_name := case new.status when 'pending' then 'booking_requested' when 'confirmed' then 'booking_confirmed'
    when 'rejected' then 'booking_rejected' when 'reschedule_requested' then 'reschedule_requested' when 'cancelled' then 'booking_cancelled' end;
  if event_name is not null then insert into private.customer_notification_events(event,booking_id) values(event_name,new.id); end if;
  return null;
end;
$$;
create trigger record_booking_event after insert or update of status on public.bookings for each row execute function private.record_booking_event();

create function private.record_enquiry_event() returns trigger language plpgsql set search_path = '' as $$
begin
  insert into private.customer_notification_events(event,enquiry_id) values('enquiry_received',new.id);
  return null;
end;
$$;
create trigger record_enquiry_event after insert on public.enquiries for each row execute function private.record_enquiry_event();

create function public.cms_update_booking(p_id uuid,p_expected timestamptz,p_values jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; form record; zone text := private.booking_timezone(); start_at timestamptz; end_at timestamptz;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>7000 then raise exception 'Invalid booking update.' using errcode='22023'; end if;
  select * into b from public.bookings where id=p_id for update;
  if not found or b.updated_at is distinct from p_expected then
    raise exception 'The booking changed. Reload before saving.' using errcode='40001';
  end if;
  select * into form from jsonb_to_record(p_values) as input(status text,assigned_artist_id uuid,
    event_date date,start_local timestamp,end_local timestamp,final_amount_inr numeric,admin_notes text,reason text);
  if coalesce(form.status,'') not in ('pending','confirmed','reschedule_requested','rejected','cancelled','completed')
    or (form.start_local is null) <> (form.end_local is null)
    or (form.event_date is not null and not isfinite(form.event_date))
    or length(form.admin_notes)>4000 or length(form.reason)>500 or form.final_amount_inr not between 0 and 999999999999.99 then
    raise exception 'Invalid booking update.' using errcode='22023';
  end if;
  if form.start_local is not null then
    -- Reuse an unchanged instant when its local time is ambiguous in the business zone.
    start_at := case when form.start_local = b.scheduled_start_at at time zone zone then b.scheduled_start_at
      else private.local_booking_time(form.start_local,zone) end;
    end_at := case when form.end_local = b.scheduled_end_at at time zone zone then b.scheduled_end_at
      else private.local_booking_time(form.end_local,zone) end;
    if end_at <= start_at then raise exception 'The appointment end must be after its start.' using errcode='23514'; end if;
  end if;
  if form.assigned_artist_id is distinct from b.assigned_artist_id and form.assigned_artist_id is not null
    and not private.artist_offers_services(form.assigned_artist_id,array(select s.service_id from public.booking_services s where s.booking_id=p_id)) then
    raise exception 'The assigned artist must offer every selected service.' using errcode='23514';
  end if;
  -- The old queue can still read imported details. New scheduling must use the same checks.
  if b.booking_source is null and b.status <> 'confirmed' and form.status='confirmed' and start_at is null then
    raise exception 'Assign an artist and a valid future appointment time.' using errcode='23514';
  end if;
  update public.bookings set status=form.status,assigned_artist_id=form.assigned_artist_id,event_date=form.event_date,
    scheduled_start_at=start_at,scheduled_end_at=end_at,final_amount_inr=form.final_amount_inr,
    admin_notes=nullif(btrim(form.admin_notes),''),status_reason=nullif(btrim(form.reason),'') where id=p_id;
end;
$$;

create function public.cms_booking_settings(p_expected timestamptz,p_values jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare form record;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>8000 then raise exception 'Invalid settings.' using errcode='22023'; end if;
  select * into form from jsonb_to_record(p_values) as input(timezone text,event_types text[],map_url text,retention_days int,privacy_notice text);
  if not exists(select 1 from pg_timezone_names where name=form.timezone and (name='UTC' or name ~ '^[A-Za-z_]+/[A-Za-z0-9_+/-]+$'))
    or coalesce(cardinality(form.event_types),0) not between 1 and 20
    or exists(select 1 from unnest(form.event_types) item where item is null or length(btrim(item)) not between 1 and 80 or item ~ '[[:cntrl:]]')
    or (select count(distinct lower(btrim(item))) from unnest(form.event_types) item) <> cardinality(form.event_types)
    or (form.map_url is not null and (length(form.map_url)>1500 or form.map_url !~ '^https://(www\.google\.com/maps/embed[?]|www\.openstreetmap\.org/export/embed\.html[?])[^[:space:]<>]+$'))
    or form.retention_days not between 1 and 3650 or length(form.privacy_notice)>2000 then
    raise exception 'Invalid booking settings.' using errcode='22023';
  end if;
  update public.site_settings set booking_timezone=form.timezone,booking_event_types=form.event_types,contact_map_url=form.map_url,
    customer_retention_days=form.retention_days,customer_privacy_notice=form.privacy_notice where updated_at=p_expected;
  if not found then raise exception 'The settings changed. Reload before saving.' using errcode='40001'; end if;
end;
$$;

create function public.cms_save_artist_availability(p_kind text,p_values jsonb,p_id uuid default null,p_expected timestamptz default null,p_remove boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare form record; saved uuid; actor uuid := auth.uid(); current_artist uuid; current_version timestamptz;
  start_at timestamptz; end_at timestamptz; zone text := private.booking_timezone();
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('hours','block') or jsonb_typeof(p_values) is distinct from 'object' or length(p_values::text)>2500
    or (p_remove and p_id is null) then raise exception 'Invalid availability update.' using errcode='22023'; end if;
  if p_id is not null then
    if p_kind='hours' then
      select artist_id,updated_at into current_artist,current_version from public.artist_availability where id=p_id for update;
    else
      select artist_id,updated_at into current_artist,current_version from public.artist_blocked_dates where id=p_id for update;
    end if;
    if current_version is null or current_version is distinct from p_expected then
      raise exception 'The availability changed. Reload before saving.' using errcode='40001';
    end if;
    perform private.lock_artist_calendar(current_artist);
  end if;
  if p_remove then
    if p_kind='hours' then delete from public.artist_availability where id=p_id;
    else delete from public.artist_blocked_dates where id=p_id; end if;
    return p_id;
  end if;
  select * into form from jsonb_to_record(p_values) as input(artist_id uuid,day_of_week int,working_start time,working_end time,is_available boolean,
    effective_from date,effective_until date,start_local timestamp,end_local timestamp,reason text);
  if form.artist_id is null or (current_artist is not null and current_artist <> form.artist_id)
    or not exists(select 1 from public.artists where id=form.artist_id and archived_at is null) then
    raise exception 'Select an active artist.' using errcode='22023';
  end if;
  if current_artist is null then perform private.lock_artist_calendar(form.artist_id); end if;
  if p_kind='hours' then
    if coalesce(form.day_of_week,-1) not between 0 and 6 or form.working_start is null or form.working_end is null
      or form.working_end <= form.working_start or form.effective_until < form.effective_from
      or (form.effective_from is not null and not isfinite(form.effective_from))
      or (form.effective_until is not null and not isfinite(form.effective_until)) then
      raise exception 'Choose valid working hours and effective dates.' using errcode='23514';
    end if;
    if p_id is null then
      insert into public.artist_availability(artist_id,day_of_week,start_time,end_time,is_available,effective_from,effective_until)
        values(form.artist_id,form.day_of_week,form.working_start,form.working_end,coalesce(form.is_available,true),form.effective_from,form.effective_until)
        returning id into saved;
    else
      update public.artist_availability set day_of_week=form.day_of_week,start_time=form.working_start,end_time=form.working_end,
        is_available=coalesce(form.is_available,true),effective_from=form.effective_from,effective_until=form.effective_until where id=p_id returning id into saved;
    end if;
  else
    if form.start_local is null or form.end_local is null or length(form.reason)>500 then
      raise exception 'Choose a valid blocked time range.' using errcode='23514';
    end if;
    start_at := private.local_booking_time(form.start_local,zone);
    end_at := private.local_booking_time(form.end_local,zone);
    if end_at <= start_at then raise exception 'Choose a valid blocked time range.' using errcode='23514'; end if;
    if exists(select 1 from public.bookings b where b.assigned_artist_id=form.artist_id and b.status='confirmed'
      and b.scheduled_start_at < end_at and b.scheduled_end_at > start_at) then
      raise exception 'Resolve confirmed appointments before blocking this time.' using errcode='23P01';
    end if;
    if p_id is null then
      insert into public.artist_blocked_dates(artist_id,start_at,end_at,reason,created_by)
        values(form.artist_id,start_at,end_at,nullif(btrim(form.reason),''),actor) returning id into saved;
    else
      update public.artist_blocked_dates set start_at=cms_save_artist_availability.start_at,end_at=cms_save_artist_availability.end_at,
        reason=nullif(btrim(form.reason),'') where id=p_id returning id into saved;
    end if;
  end if;
  return saved;
end;
$$;

create function public.cms_booking_list(p_filters jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare filter record; result jsonb; keyword text;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if jsonb_typeof(p_filters) is distinct from 'object' or length(p_filters::text)>1500 then raise exception 'Invalid filters.' using errcode='22023'; end if;
  select * into filter from jsonb_to_record(p_filters) as input(q text,service uuid,artist uuid,status text,from_date date,to_date date,sort text,page int);
  keyword := nullif(btrim(left(filter.q,100)),'');
  if keyword is not null then keyword := '%' || replace(replace(replace(keyword,'\','\\'),'%','\%'),'_','\_') || '%'; end if;
  with matching as (
    select b.id,b.booking_reference,b.customer_name,b.event_date,b.status,b.created_at,a.title assigned_artist,
      coalesce((select array_agg(s.service_name order by s.service_name) from public.booking_services s where s.booking_id=b.id),
        (select array[s.title] from public.services s where s.id=b.service_id),'{}') services
    from public.bookings b left join public.artists a on a.id=b.assigned_artist_id
    where (keyword is null or b.booking_reference ilike keyword or b.customer_name ilike keyword or b.customer_phone ilike keyword)
      and (filter.service is null or b.service_id=filter.service or exists(select 1 from public.booking_services s where s.booking_id=b.id and s.service_id=filter.service))
      and (filter.artist is null or b.assigned_artist_id=filter.artist)
      and (filter.status is null or b.status=filter.status)
      and (filter.from_date is null or b.event_date >= filter.from_date) and (filter.to_date is null or b.event_date <= filter.to_date)
  ), limited as (
    select * from matching order by
      case when filter.sort='event' then event_date end asc nulls last,
      case when filter.sort='name' then customer_name end asc,
      created_at desc,id
    limit 15 offset (greatest(1,least(coalesce(filter.page,1),10000))-1)*15
  )
  select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(limited)) from limited),'[]'::jsonb),
    'count',(select count(*) from matching),'stats',(select jsonb_build_object(
      'total',count(*),'pending',count(*) filter(where status='pending'),'confirmed',count(*) filter(where status='confirmed'),
      'upcoming',count(*) filter(where status='confirmed' and scheduled_start_at >= now()),
      'completed',count(*) filter(where status='completed'),'cancelled',count(*) filter(where status='cancelled')) from public.bookings))
    into result;
  return result;
end;
$$;

create function public.cms_booking_calendar(p_from date,p_until date,p_artist uuid default null,p_status text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare zone text := private.booking_timezone(); from_at timestamptz; until_at timestamptz;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if p_from is null or p_until is null or not isfinite(p_from) or not isfinite(p_until) or p_until-p_from not between 1 and 42 then
    raise exception 'Invalid calendar period.' using errcode='22023';
  end if;
  from_at := p_from::timestamp at time zone zone;
  until_at := p_until::timestamp at time zone zone;
  return jsonb_build_object(
    'appointments',(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (
      select b.id,b.booking_reference,b.status,b.event_date,b.scheduled_start_at,b.scheduled_end_at,a.title artist
      from public.bookings b left join public.artists a on a.id=b.assigned_artist_id
      where (p_artist is null or p_artist=b.assigned_artist_id) and b.status not in ('pending','reschedule_requested')
        and (p_status is null and b.status in ('confirmed','completed') or b.status=p_status)
        and b.scheduled_start_at < until_at and b.scheduled_end_at > from_at order by b.scheduled_start_at,b.id) r),
    'unscheduled',(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (
      select b.id,b.booking_reference,b.status,b.event_date,b.scheduled_start_at,b.scheduled_end_at,a.title artist
      from public.bookings b left join public.artists a on a.id=coalesce(b.assigned_artist_id,b.preferred_artist_id)
      where (p_artist is null or p_artist=coalesce(b.assigned_artist_id,b.preferred_artist_id))
        and (p_status is null or b.status=p_status)
        and b.status in ('pending','reschedule_requested') and b.event_date>=p_from and b.event_date<p_until
      order by b.event_date,b.created_at,b.id) r),
    'blocks',(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (
      select d.id,d.start_at,d.end_at,d.reason,a.title artist from public.artist_blocked_dates d join public.artists a on a.id=d.artist_id
      where (p_artist is null or p_artist=d.artist_id) and d.start_at<until_at and d.end_at>from_at order by d.start_at,d.id) r)
  );
end;
$$;

revoke all on function public.submit_booking_request(uuid,jsonb),public.submit_customer_enquiry(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_booking_request(uuid,jsonb),public.submit_customer_enquiry(uuid,jsonb) to anon,authenticated;
revoke all on function public.cms_create_booking(uuid,jsonb,text),public.cms_convert_enquiry(uuid,timestamptz,uuid,jsonb,text),
  public.cms_update_booking(uuid,timestamptz,jsonb),public.cms_booking_settings(timestamptz,jsonb),
  public.cms_save_artist_availability(text,jsonb,uuid,timestamptz,boolean),public.cms_booking_list(jsonb),
  public.cms_booking_calendar(date,date,uuid,text) from public,anon,authenticated;
grant execute on function public.cms_create_booking(uuid,jsonb,text),public.cms_convert_enquiry(uuid,timestamptz,uuid,jsonb,text),
  public.cms_update_booking(uuid,timestamptz,jsonb),public.cms_booking_settings(timestamptz,jsonb),
  public.cms_save_artist_availability(text,jsonb,uuid,timestamptz,boolean),public.cms_booking_list(jsonb),
  public.cms_booking_calendar(date,date,uuid,text) to authenticated;
revoke all on function private.customer_reference(text),private.classify_course_enquiry(),private.booking_timezone(),
  private.lock_artist_calendar(uuid),private.customer_request_limit(text),private.service_is_visible(uuid,boolean),
  private.artist_offers_services(uuid,uuid[]),private.create_booking_request(uuid,jsonb,text,uuid),
  private.local_booking_time(timestamp,text),private.check_booking_schedule(public.bookings),
  private.enforce_booking_lifecycle(),private.record_booking_event(),private.record_enquiry_event() from public,anon,authenticated;
commit;
