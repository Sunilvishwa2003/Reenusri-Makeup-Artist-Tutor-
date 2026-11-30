begin;

alter table public.courses
  add column duration_value integer,
  add column duration_unit text,
  add column price_type text not null default 'enquire',
  add column learning_outcomes text[] not null default '{}',
  add column requirements text[] not null default '{}',
  add column seo_title text,
  add column seo_description text,
  add column syllabus_version uuid not null default gen_random_uuid();

update public.courses set
  duration_value = case when duration_minutes <= 100000 then duration_minutes end,
  duration_unit = case when duration_minutes <= 100000 then 'minutes' end,
  price_type = case when price_inr is not null then 'fixed' else 'enquire' end,
  level = case when lower(trim(level)) in ('beginner','intermediate','advanced','professional','all levels') then lower(trim(level)) else level end,
  training_mode = case when lower(trim(training_mode)) in ('in-person','in person','offline') then 'offline'
    when lower(trim(training_mode)) in ('online','hybrid') then lower(trim(training_mode)) else training_mode end;

alter table public.courses
  add constraint courses_duration_check check
    ((duration_value is null and duration_unit is null) or
     (duration_value is not null and duration_value between 1 and 100000 and duration_unit is not null and duration_unit in ('minutes','hours','days','weeks','months'))),
  add constraint courses_price_type_check check (price_type in ('fixed','from','enquire') and (price_type = 'enquire') = (price_inr is null)),
  add constraint courses_learning_list_check check (cardinality(learning_outcomes) <= 30 and cardinality(requirements) <= 30),
  add constraint courses_seo_check check (char_length(seo_title) <= 160 and char_length(seo_description) <= 320);

create function private.check_course_classification() returns trigger language plpgsql set search_path = '' as $$
begin
  -- Existing free-form values remain readable until the classification itself is edited.
  if (tg_op = 'INSERT' or new.level is distinct from old.level)
      and new.level not in ('beginner','intermediate','advanced','professional','all levels') then
    raise exception 'Select a valid course level.' using errcode = '23514';
  end if;
  if (tg_op = 'INSERT' or new.training_mode is distinct from old.training_mode)
      and new.training_mode not in ('online','offline','hybrid') then
    raise exception 'Select a valid training mode.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger check_course_classification before insert or update of level,training_mode on public.courses
  for each row execute function private.check_course_classification();

create index courses_public_level_order_idx on public.courses(level,display_order,id) where publication_status = 'published' and archived_at is null;
create index courses_public_mode_order_idx on public.courses(training_mode,display_order,id) where publication_status = 'published' and archived_at is null;
alter table public.course_artists add column is_primary boolean not null default false;
create unique index course_primary_artist_idx on public.course_artists(course_id) where is_primary;

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null check(char_length(trim(title)) between 1 and 160),
  description text check(char_length(description) <= 2000),
  display_order integer not null default 0 check(display_order between 0 and 1000),
  publication_status text not null default 'draft' check(publication_status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index course_modules_course_order_idx on public.course_modules(course_id,display_order,id);
create table public.course_topics (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null check(char_length(trim(title)) between 1 and 400),
  description text check(char_length(description) <= 1000),
  display_order integer not null default 0 check(display_order between 0 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index course_topics_module_order_idx on public.course_topics(module_id,display_order,id);

with migrated as (
  insert into public.course_modules(course_id,title,publication_status)
  select id,'Syllabus','published' from public.courses where exists(select 1 from unnest(syllabus) t where trim(t) <> '')
  returning id,course_id
)
insert into public.course_topics(module_id,title,display_order)
select migrated.id, left(trim(topic),400), ord-1
from migrated join public.courses c on c.id = migrated.course_id
cross join lateral unnest(c.syllabus) with ordinality as original(topic,ord)
where trim(topic) <> '' and ord <= 1000;

create table public.course_batches (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null check(char_length(trim(title)) between 1 and 160),
  start_date date not null,
  end_date date check(end_date >= start_date),
  schedule text check(char_length(schedule) <= 2000),
  training_mode text check(training_mode in ('online','offline','hybrid')),
  training_location text check(char_length(training_location) <= 320),
  capacity integer check(capacity between 1 and 1000000),
  admission_status text not null default 'upcoming' check(admission_status in ('upcoming','open','closed','in_progress','completed','cancelled')),
  publication_status text not null default 'draft' check(publication_status in ('draft','published')),
  display_order integer not null default 0 check(display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,course_id)
);
create index course_batches_course_date_idx on public.course_batches(course_id,start_date,display_order,id);
create index course_batches_public_date_idx on public.course_batches(start_date,display_order,id) where publication_status = 'published' and archived_at is null;

insert into public.course_batches(course_id,title,start_date,end_date,training_mode,publication_status,published_at)
select id,'Course batch',batch_start,batch_end,
  case when training_mode in ('online','offline','hybrid') then training_mode end,
  publication_status, case when publication_status = 'published' then coalesce(published_at,now()) end
from public.courses where batch_start is not null;

alter table public.enquiries
  drop constraint enquiries_status_check,
  add constraint enquiries_status_check check(status in ('new','contacted','in_progress','resolved','interested','admission_confirmed','not_interested','closed')),
  add column batch_id uuid,
  add column preferred_training_mode text check(preferred_training_mode in ('online','offline','hybrid')),
  add column makeup_experience text check(char_length(makeup_experience) <= 1000),
  add column admin_notes text check(char_length(admin_notes) <= 4000),
  add column privacy_consent_at timestamptz,
  add column request_key uuid unique,
  add column reference text unique,
  add unique(id,course_id),
  add foreign key(batch_id,course_id) references public.course_batches(id,course_id) on delete restrict,
  add check(batch_id is null or course_id is not null);
create index enquiries_batch_status_idx on public.enquiries(batch_id,status,created_at desc);
create index enquiries_course_status_idx on public.enquiries(course_id,status,created_at desc);

create table public.course_admissions (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null,
  course_id uuid not null,
  batch_id uuid not null,
  confirmed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  foreign key (enquiry_id,course_id) references public.enquiries(id,course_id) on delete restrict,
  foreign key (batch_id,course_id) references public.course_batches(id,course_id) on delete restrict
);
create unique index course_admissions_active_enquiry_idx on public.course_admissions(enquiry_id) where cancelled_at is null;
create index course_admissions_active_batch_idx on public.course_admissions(batch_id) where cancelled_at is null;

create table private.course_enquiry_rate (
  hour_start timestamptz not null,
  bucket text not null,
  hits integer not null,
  primary key(hour_start,bucket)
);
revoke all on table private.course_enquiry_rate from public,anon,authenticated;

alter table public.gallery add column course_id uuid references public.courses(id) on delete restrict;
alter table public.testimonials add column course_id uuid references public.courses(id) on delete restrict;
alter table public.faqs add column course_id uuid references public.courses(id) on delete restrict,
  add column is_academy boolean not null default false,
  add check(course_id is null or (service_id is null and category_id is null)),
  add check(not is_academy or (service_id is null and category_id is null));
create index gallery_course_idx on public.gallery(course_id,display_order,id) where course_id is not null;
create index testimonials_course_idx on public.testimonials(course_id,display_order,id) where course_id is not null;
create index faqs_course_idx on public.faqs(course_id,display_order,id) where course_id is not null;
alter table public.site_settings add column academy_heading text check(char_length(academy_heading) <= 160),
  add column academy_intro text check(char_length(academy_intro) <= 2000);

create function private.course_is_public(p_course uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from public.courses where id = p_course and publication_status = 'published' and archived_at is null)
$$;
revoke all on function private.course_is_public(uuid) from public;
grant execute on function private.course_is_public(uuid) to anon,authenticated;

alter table public.course_modules enable row level security;
revoke all on public.course_modules from public,anon,authenticated;
grant select on public.course_modules to authenticated,anon;
create policy course_modules_admin_read on public.course_modules for select to authenticated using((select private.is_cms_admin()));
create trigger cms_audit after insert or update or delete on public.course_modules for each row execute function private.audit_cms_change();
alter table public.course_topics enable row level security;
revoke all on public.course_topics from public,anon,authenticated;
grant select on public.course_topics to authenticated,anon;
create policy course_topics_admin_read on public.course_topics for select to authenticated using((select private.is_cms_admin()));
create trigger cms_audit after insert or update or delete on public.course_topics for each row execute function private.audit_cms_change();
alter table public.course_batches enable row level security;
revoke all on public.course_batches from public,anon,authenticated;
grant select on public.course_batches to authenticated,anon;
create policy course_batches_admin_read on public.course_batches for select to authenticated using((select private.is_cms_admin()));
create trigger cms_audit after insert or update or delete on public.course_batches for each row execute function private.audit_cms_change();
alter table public.course_admissions enable row level security;
revoke all on public.course_admissions from public,anon,authenticated;
grant select on public.course_admissions to authenticated;
create policy course_admissions_admin_read on public.course_admissions for select to authenticated using((select private.is_cms_admin()));
create trigger cms_audit after insert or update or delete on public.course_admissions for each row execute function private.audit_cms_change();

create policy course_modules_public_read on public.course_modules for select to anon,authenticated
  using(publication_status = 'published' and private.course_is_public(course_id));
create policy course_topics_public_read on public.course_topics for select to anon,authenticated
  using(exists(select 1 from public.course_modules m where m.id = module_id and m.publication_status = 'published' and private.course_is_public(m.course_id)));
create policy course_batches_public_read on public.course_batches for select to anon,authenticated
  using(publication_status = 'published' and archived_at is null and admission_status <> 'cancelled' and private.course_is_public(course_id));

alter policy gallery_public_read on public.gallery using(publication_status = 'published' and archived_at is null
  and (category_id is null or exists(select 1 from public.categories c where c.id = category_id))
  and (course_id is null or private.course_is_public(course_id)));
alter policy testimonials_public_read on public.testimonials using(publication_status = 'published' and archived_at is null
  and is_approved and (course_id is null or private.course_is_public(course_id)));
alter policy faqs_public_read on public.faqs using(publication_status = 'published' and archived_at is null
  and (service_id is null or exists(select 1 from public.services s where s.id = service_id))
  and (category_id is null or exists(select 1 from public.categories c where c.id = category_id))
  and (course_id is null or private.course_is_public(course_id)));

create or replace function private.is_public_cms_media(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    exists (select 1 from public.site_settings r where r.logo_path = p_path)
    or exists (select 1 from public.homepage_sections r where r.image_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.artists r where r.profile_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.courses r where r.image_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.testimonials r where r.image_path = p_path and r.is_approved and r.publication_status = 'published' and r.archived_at is null
      and (r.course_id is null or private.course_is_public(r.course_id)))
    or exists (select 1 from public.categories r where r.image_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (
      select 1 from public.services r left join public.categories c on r.category_id = c.id
      where r.cover_path = p_path and r.publication_status = 'published' and r.archived_at is null
        and (c.id is null or (c.publication_status = 'published' and c.archived_at is null))
    )
    or exists (
      select 1 from public.gallery r left join public.categories c on r.category_id = c.id
      where (r.media_path = p_path or r.thumbnail_path = p_path) and r.publication_status = 'published' and r.archived_at is null
        and (c.id is null or (c.publication_status = 'published' and c.archived_at is null))
        and (r.course_id is null or private.course_is_public(r.course_id))
    )
$$;

drop function public.portfolio_items(text,text,text,text,integer,integer,boolean,boolean,uuid[]);
create function public.portfolio_items(
  p_category text default null, p_search text default null, p_service text default null, p_artist text default null,
  p_offset integer default 0, p_limit integer default 13, p_images boolean default false, p_featured boolean default false,
  p_ids uuid[] default null, p_course text default null, p_training boolean default false
)
returns table (
  id uuid, slug text, title text, description text, alt_text text, media_type text, storage_path text,
  thumbnail_path text, width integer, height integer, thumb_width integer, thumb_height integer,
  category_title text, service_title text, service_slug text, service_bookable boolean, artist_title text, artist_slug text
)
language sql stable security invoker set search_path = '' as $$
  select g.id, g.slug, g.title, g.description, g.alt_text, g.media_type, a.path,
    thumb.path, a.width, a.height, thumb.width, thumb.height, c.title, s.title, s.slug,
    coalesce(s.is_bookable, false), ar.title, ar.slug
  from public.gallery g
  join public.media_assets a on a.path = g.media_path
  left join public.media_assets thumb on thumb.path = g.thumbnail_path
  left join public.categories c on c.id = g.category_id and c.publication_status = 'published' and c.archived_at is null
  left join public.services s on s.id = g.service_id and s.publication_status = 'published' and s.archived_at is null
    and (s.category_id is null or exists (select 1 from public.categories sc
      where sc.id = s.category_id and sc.publication_status = 'published' and sc.archived_at is null))
  left join public.artists ar on ar.id = g.artist_id and ar.publication_status = 'published' and ar.archived_at is null
  left join public.courses training on training.id = g.course_id and training.publication_status = 'published' and training.archived_at is null
  where (g.course_id is null or training.id is not null)
    and (p_course is null or training.slug = p_course)
    and (not p_training or training.id is not null)
    and g.publication_status = 'published' and g.archived_at is null and g.media_type is not null
    and (g.category_id is null or c.id is not null)
    and (p_category is null or c.slug = p_category)
    and (p_service is null or s.slug = p_service)
    and (p_artist is null or ar.slug = p_artist)
    and (p_search is null or strpos(lower(g.title), lower(left(p_search, 80))) > 0
      or strpos(lower(s.title), lower(left(p_search, 80))) > 0)
    and (not p_images or g.media_type = 'image')
    and (not p_featured or g.is_featured)
    and (p_ids is null or g.id = any(p_ids))
  order by g.display_order, g.id
  offset greatest(0, least(coalesce(p_offset, 0), 12000))
  limit greatest(1, least(coalesce(p_limit, 13), 24))
$$;
revoke all on function public.portfolio_items(text,text,text,text,integer,integer,boolean,boolean,uuid[],text,boolean) from public;
grant execute on function public.portfolio_items(text,text,text,text,integer,integer,boolean,boolean,uuid[],text,boolean) to anon, authenticated;

create function private.prepare_course_batch() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.course_id is distinct from old.course_id then raise exception 'A saved batch cannot be moved to another course.' using errcode = '23514'; end if;
    new.updated_at := clock_timestamp();
    if new.capacity is not null and new.capacity < (select count(*) from public.course_admissions where batch_id = old.id and cancelled_at is null) then
      raise exception 'Capacity cannot be lower than confirmed admissions.' using errcode = '23514';
    end if;
  end if;
  new.published_at := case when new.publication_status = 'published' then coalesce(new.published_at,clock_timestamp()) end;
  return new;
end;
$$;
create trigger prepare_course_batch before insert or update on public.course_batches for each row execute function private.prepare_course_batch();

create function private.check_enquiry_admission() returns trigger language plpgsql set search_path = '' as $$
declare current_status text; current_batch uuid; admitted_batch uuid;
begin
  select status,batch_id into current_status,current_batch from public.enquiries where id = new.id;
  select batch_id into admitted_batch from public.course_admissions where enquiry_id = new.id and cancelled_at is null;
  if (current_status = 'admission_confirmed' and (admitted_batch is null or current_batch is distinct from admitted_batch))
    or (current_status <> 'admission_confirmed' and admitted_batch is not null) then
    raise exception 'Use the admission workflow to manage confirmed seats.' using errcode = '23514';
  end if;
  return null;
end;
$$;
create constraint trigger check_enquiry_admission after insert or update of status,batch_id on public.enquiries
  deferrable initially deferred for each row execute function private.check_enquiry_admission();

create or replace function public.cms_save(
  p_table text, p_values jsonb, p_id uuid default null, p_expected timestamptz default null,
  p_artist_ids uuid[] default null, p_service_ids uuid[] default null, p_course_ids uuid[] default null,
  p_confirm_title boolean default false, p_source_title text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  allowed text[];
  keys text[];
  columns_sql text;
  row_sql text;
  assignments text;
  saved_id uuid;
  version timestamptz;
  primary_artist uuid;
  set_primary boolean := false;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_table = 'courses' and p_values ? '_primary_artist_id' then
    set_primary := true;
    primary_artist := (p_values->>'_primary_artist_id')::uuid;
    p_values := p_values - '_primary_artist_id';
  end if;
  allowed := case p_table
    when 'categories' then array['title', 'slug', 'kind', 'description', 'image_path', 'publication_status', 'display_order']
    when 'services' then array['title', 'slug', 'category_id', 'short_description', 'description', 'cover_path', 'inclusions', 'price_inr', 'price_type', 'duration_minutes', 'is_featured', 'is_bookable', 'seo_title', 'seo_description', 'publication_status', 'display_order']
    when 'artists' then array['title', 'slug', 'professional_title', 'profile_path', 'biography', 'experience', 'specializations', 'certifications', 'achievements', 'instagram_url', 'facebook_url', 'youtube_url', 'is_featured', 'publication_status', 'display_order']
    when 'courses' then array['duration_value', 'duration_unit', 'price_type', 'learning_outcomes', 'requirements', 'seo_title', 'seo_description', 'title', 'slug', 'image_path', 'short_description', 'description', 'syllabus', 'level', 'duration_minutes', 'price_inr', 'training_mode', 'batch_start', 'batch_end', 'available_seats', 'certification', 'eligibility', 'is_featured', 'accepts_enquiries', 'publication_status', 'display_order']
    when 'gallery' then array['course_id', 'title', 'slug', 'thumbnail_path', 'description', 'alt_text', 'media_path', 'category_id', 'service_id', 'artist_id', 'is_featured', 'publication_status', 'display_order']
    when 'service_packages' then array['title', 'service_id', 'description', 'inclusions', 'price_inr', 'price_type', 'duration_minutes', 'publication_status', 'display_order']
    when 'testimonials' then array['course_id', 'title', 'quote', 'rating', 'image_path', 'context', 'is_featured', 'is_approved', 'publication_status', 'display_order']
    when 'faqs' then array['course_id', 'is_academy', 'title', 'answer', 'service_id', 'category_id', 'publication_status', 'display_order']
    when 'homepage_sections' then array['title', 'portfolio_limit', 'heading', 'description', 'image_path', 'primary_cta', 'secondary_cta', 'featured_ids', 'publication_status', 'display_order']
    when 'site_settings' then array['academy_heading', 'academy_intro', 'business_name', 'logo_path', 'email', 'phone', 'whatsapp', 'address', 'business_hours', 'instagram_url', 'facebook_url', 'youtube_url', 'seo_title', 'seo_description']
    when 'course_batches' then array['course_id','title','start_date','end_date','schedule','training_mode','training_location','capacity','admission_status','publication_status','display_order']
    when 'bookings' then array['status']
    when 'enquiries' then array['admin_notes', 'status']
    else null
  end;
  if allowed is null or jsonb_typeof(p_values) is distinct from 'object' or p_values = '{}'::jsonb
    or (p_id is null and p_table in ('site_settings', 'homepage_sections', 'bookings', 'enquiries')) then
    raise exception 'Invalid CMS action.' using errcode = '22023';
  end if;
  keys := array(select jsonb_object_keys(p_values));
  if not keys <@ allowed then raise exception 'Invalid CMS fields.' using errcode = '22023'; end if;

  if p_id is not null then
    execute format('select updated_at from public.%I where id = $1 for update', p_table) into version using p_id;
    if version is null or p_expected is distinct from version then
      raise exception 'This record was changed in another session. Reload and try again.' using errcode = '40001';
    end if;
    if p_table = 'services' then
      if p_confirm_title and (nullif(btrim(p_values->>'title'), '') is null
        or p_values->>'title' ~ '(\.\.\.|…)') then
        raise exception 'Enter the confirmed full display title.' using errcode = '23514';
      end if;
      if p_confirm_title then
        update public.service_catalogue_sources set needs_title_review = false where service_id = p_id and needs_title_review;
      end if;
    end if;
  end if;

  select string_agg(format('%I', key), ', '), string_agg(format('r.%I', key), ', '),
    string_agg(format('%1$I = r.%1$I', key), ', ')
  into columns_sql, row_sql, assignments from unnest(keys) key;

  if p_id is null then
    execute format(
      'insert into public.%1$I (%2$s) select %3$s from jsonb_populate_record(null::public.%1$I, $1) r returning id',
      p_table, columns_sql, row_sql
    ) into saved_id using p_values;
  else
    execute format(
      'update public.%1$I as item set %2$s from jsonb_populate_record(null::public.%1$I, $1) r where item.id = $2 returning item.id',
      p_table, assignments
    ) into saved_id using p_values, p_id;
  end if;

  if p_table = 'services' then
    if p_source_title is not null then
      if char_length(btrim(p_source_title)) not between 1 and 200 then
        raise exception 'Enter a valid original title.' using errcode = '23514';
      end if;
      insert into public.service_catalogue_sources (service_id, source_title) values (saved_id, btrim(p_source_title))
        on conflict (service_id) do update set source_title = excluded.source_title
        where service_catalogue_sources.catalogue_key is null and service_catalogue_sources.source_title is distinct from excluded.source_title;
    end if;
    if p_artist_ids is not null then
      delete from public.artist_services where service_id = saved_id and not (artist_id = any(p_artist_ids));
      insert into public.artist_services (artist_id, service_id)
        select artist_id, saved_id from unnest(p_artist_ids) artist_id on conflict do nothing;
    end if;
  elsif p_table = 'courses' then
    if p_artist_ids is not null then
      delete from public.course_artists where course_id = saved_id and not (artist_id = any(p_artist_ids));
      insert into public.course_artists(course_id, artist_id)
        select saved_id, artist_id from unnest(p_artist_ids) artist_id on conflict do nothing;
    end if;
    if set_primary then
      if primary_artist is not null and not exists (
        select 1 from public.course_artists where course_id = saved_id and artist_id = primary_artist
      ) then raise exception 'Assign the selected primary instructor first.' using errcode = '23514'; end if;
      update public.course_artists set is_primary = false where course_id = saved_id and is_primary and artist_id is distinct from primary_artist;
      update public.course_artists set is_primary = true where course_id = saved_id and artist_id = primary_artist and not is_primary;
    end if;
  elsif p_table = 'artists' then
    if p_service_ids is not null then
      delete from public.artist_services where artist_id = saved_id and not (service_id = any(p_service_ids));
      insert into public.artist_services (artist_id, service_id)
        select saved_id, service_id from unnest(p_service_ids) service_id on conflict do nothing;
    end if;
    if p_course_ids is not null then
      delete from public.course_artists where artist_id = saved_id and not (course_id = any(p_course_ids));
      insert into public.course_artists (artist_id, course_id)
        select saved_id, course_id from unnest(p_course_ids) course_id on conflict do nothing;
    end if;
  end if;
  return saved_id;
end;
$$;

create function public.cms_save_course_syllabus(p_course uuid, p_expected uuid, p_modules jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare current_version uuid; next_version uuid := gen_random_uuid(); item jsonb; topic jsonb;
  module_key uuid; topic_key uuid; module_ids uuid[] := '{}'; topic_ids uuid[]; module_order int := 0; topic_order int;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  select syllabus_version into current_version from public.courses where id = p_course and archived_at is null for update;
  if not found or p_expected is distinct from current_version then raise exception 'Syllabus changed. Reload and try again.' using errcode = '40001'; end if;
  if jsonb_typeof(p_modules) is distinct from 'array' or jsonb_array_length(p_modules) > 30 then
    raise exception 'Invalid syllabus format.' using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(p_modules) loop
    module_key := coalesce((item->>'id')::uuid,gen_random_uuid());
    if module_key = any(module_ids) or jsonb_typeof(item->'topics') is distinct from 'array' or jsonb_array_length(item->'topics') > 50 then
      raise exception 'Invalid syllabus module.' using errcode = '22023';
    end if;
    if (item->>'id') is not null and not exists(select 1 from public.course_modules m where m.id = module_key and m.course_id = p_course) then
      raise exception 'Unknown syllabus module.' using errcode = '22023';
    end if;
    insert into public.course_modules(id,course_id,title,description,display_order,publication_status)
      values(module_key,p_course,trim(item->>'title'),nullif(trim(item->>'description'),''),module_order,item->>'publication_status')
      on conflict(id) do update set title=excluded.title,description=excluded.description,display_order=excluded.display_order,
        publication_status=excluded.publication_status,updated_at=clock_timestamp();
    module_order := module_order + 1;
    module_ids := array_append(module_ids,module_key);
    topic_ids := '{}';
    topic_order := 0;
    for topic in select value from jsonb_array_elements(item->'topics') loop
      topic_key := coalesce((topic->>'id')::uuid,gen_random_uuid());
      if topic_key = any(topic_ids) or ((topic->>'id') is not null and not exists(
        select 1 from public.course_topics t where t.id = topic_key and t.module_id = module_key
      )) then raise exception 'Invalid syllabus topic.' using errcode = '22023'; end if;
      insert into public.course_topics(id,module_id,title,description,display_order)
        values(topic_key,module_key,trim(topic->>'title'),nullif(trim(topic->>'description'),''),topic_order)
        on conflict(id) do update set title=excluded.title,description=excluded.description,display_order=excluded.display_order,updated_at=clock_timestamp();
      topic_order := topic_order + 1;
      topic_ids := array_append(topic_ids,topic_key);
    end loop;
    delete from public.course_topics where module_id = module_key and not (id = any(topic_ids));
  end loop;
  delete from public.course_modules where course_id = p_course and not(id = any(module_ids));
  -- A separate revision detects syllabus edits without requiring a field change to the course form.
  update public.courses set syllabus_version = next_version where id = p_course;
  return next_version;
end;
$$;

create function public.public_course_batches(p_courses uuid[] default null,p_each integer default 3,p_limit integer default 36)
returns table(id uuid,course_id uuid,course_title text,course_slug text,title text,start_date date,end_date date,
  schedule text,training_mode text,training_location text,admission_status text,available_seats integer,can_enquire boolean)
language sql stable security definer set search_path = '' as $$
  with upcoming as (
    select b.*, c.title as course_title,c.slug as course_slug,c.accepts_enquiries,
      row_number() over(partition by b.course_id order by b.start_date,b.display_order,b.id) slot
    from public.course_batches b join public.courses c on c.id = b.course_id
    where b.publication_status = 'published' and b.archived_at is null
      and c.publication_status = 'published' and c.archived_at is null
      and b.start_date >= (now() at time zone 'Asia/Kolkata')::date
      and b.admission_status in ('upcoming','open','closed')
      and (p_courses is null or b.course_id = any(p_courses))
  )
  select u.id,u.course_id,u.course_title,u.course_slug,u.title,u.start_date,u.end_date,u.schedule,u.training_mode,u.training_location,
    u.admission_status, case when u.capacity is not null then greatest(u.capacity - a.occupied,0) end,
    u.accepts_enquiries and u.admission_status = 'open' and (u.capacity is null or a.occupied < u.capacity)
  from upcoming u cross join lateral(
    select count(*)::integer occupied from public.course_admissions x where x.batch_id = u.id and x.cancelled_at is null
  ) a
  where u.slot <= greatest(1,least(coalesce(p_each,3),30))
  order by u.start_date,u.display_order,u.id limit greatest(1,least(coalesce(p_limit,36),150))
$$;

create function public.submit_course_enquiry(p_request uuid,p_slug text,p_name text,p_phone text,p_email text default null,
  p_batch uuid default null,p_mode text default null,p_experience text default null,p_message text default null,p_consent boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare selection public.courses%rowtype; chosen public.course_batches%rowtype; prior public.enquiries%rowtype;
  phone text := trim(p_phone); created_ref text; rate int; slot timestamptz := date_trunc('hour',now());
begin
  if p_request is null or p_consent is distinct from true or p_slug is null or length(p_slug)>120 or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or nullif(trim(p_name),'') is null or length(trim(p_name))>100 or phone is null or phone !~ '^\+?[1-9][0-9]{7,14}$'
    or (p_email is not null and (length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or (p_mode is not null and p_mode not in ('online','offline','hybrid'))
    or length(p_experience)>1000 or length(p_message)>2000 then
    raise exception 'The enquiry is invalid.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('course-enquiry:' || p_request::text,0));
  select * into prior from public.enquiries where request_key = p_request;
  if found then
    if prior.customer_phone = phone and exists(select 1 from public.courses where id = prior.course_id and slug = p_slug) then return prior.reference; end if;
    raise exception 'The enquiry is invalid.' using errcode = '22023';
  end if;

  select * into selection from public.courses where slug = p_slug and accepts_enquiries and publication_status = 'published' and archived_at is null for share;
  if not found then raise exception 'This course is unavailable for enquiries.' using errcode = '22023'; end if;
  if p_batch is not null then
    select * into chosen from public.course_batches where id = p_batch and course_id = selection.id
      and publication_status = 'published' and archived_at is null and admission_status = 'open'
      and start_date >= (now() at time zone 'Asia/Kolkata')::date for share;
    if not found or (chosen.capacity is not null and chosen.capacity <= (select count(*) from public.course_admissions where batch_id = chosen.id and cancelled_at is null)) then
      raise exception 'This batch is unavailable for enquiries.' using errcode = '22023';
    end if;
  end if;

  delete from private.course_enquiry_rate where hour_start < slot - interval '2 days';
  insert into private.course_enquiry_rate(hour_start,bucket,hits)
    values(slot,encode(sha256(convert_to(ltrim(phone,'+'),'UTF8')),'hex'),1)
    on conflict(hour_start,bucket) do update set hits = course_enquiry_rate.hits+1 returning hits into rate;
  if rate > 5 then raise exception 'Please wait before sending another enquiry.' using errcode = 'P0429'; end if;
  insert into private.course_enquiry_rate(hour_start,bucket,hits) values(slot,'all',1)
    on conflict(hour_start,bucket) do update set hits = course_enquiry_rate.hits+1 returning hits into rate;
  if rate > 120 then raise exception 'Please wait before sending another enquiry.' using errcode = 'P0429'; end if;

  created_ref := 'COURSE-' || upper(left(replace(gen_random_uuid()::text,'-',''),16));
  insert into public.enquiries(customer_name,customer_phone,customer_email,course_id,batch_id,subject,message,preferred_training_mode,
    makeup_experience,privacy_consent_at,request_key,reference)
  values(trim(p_name),phone,nullif(trim(p_email),''),selection.id,p_batch,'Course admission enquiry',nullif(trim(p_message),''),
    p_mode,nullif(trim(p_experience),''),clock_timestamp(),p_request,created_ref);
  return created_ref;
end;
$$;

create function public.cms_update_course_enquiry(p_id uuid,p_expected timestamptz,p_status text,p_notes text default null,p_batch uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare enquiry public.enquiries%rowtype; chosen public.course_batches%rowtype; enrolled public.course_admissions%rowtype;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('new','contacted','interested','admission_confirmed','not_interested','closed','in_progress','resolved') or length(p_notes)>4000 then
    raise exception 'Invalid enquiry update.' using errcode = '22023';
  end if;
  select * into enquiry from public.enquiries where id = p_id and course_id is not null for update;
  if not found or p_expected is distinct from enquiry.updated_at then
    raise exception 'This enquiry changed. Reload and try again.' using errcode = '40001';
  end if;
  select * into enrolled from public.course_admissions where enquiry_id = p_id and cancelled_at is null;
  if p_status = 'admission_confirmed' then
    if enrolled.id is not null and enrolled.batch_id is distinct from p_batch then
      raise exception 'Release the confirmed seat before changing its batch.' using errcode = '23514';
    end if;
    if enrolled.id is null then
      perform 1 from public.courses where id = enquiry.course_id and publication_status = 'published' and archived_at is null for share;
      if not found then raise exception 'Publish the course before confirming admissions.' using errcode = '23514'; end if;
      select * into chosen from public.course_batches where id = p_batch and course_id = enquiry.course_id
        and publication_status = 'published' and archived_at is null and admission_status = 'open'
        and start_date >= (now() at time zone 'Asia/Kolkata')::date for update;
      if not found then raise exception 'Select a published batch with open admissions.' using errcode = '23514'; end if;
      if chosen.capacity is not null and chosen.capacity <= (select count(*) from public.course_admissions where batch_id = chosen.id and cancelled_at is null) then
        raise exception 'This batch has no seats left.' using errcode = '23514';
      end if;
      insert into public.course_admissions(enquiry_id,course_id,batch_id) values(p_id,enquiry.course_id,p_batch);
    end if;
  elsif enrolled.id is not null then
    perform 1 from public.course_batches where id = enrolled.batch_id for update;
    update public.course_admissions set cancelled_at = clock_timestamp() where id = enrolled.id;
  end if;
  update public.enquiries set status=p_status,admin_notes=nullif(trim(p_notes),''),batch_id=p_batch where id=p_id;
end;
$$;

revoke all on function public.cms_save_course_syllabus(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.cms_save_course_syllabus(uuid,uuid,jsonb) to authenticated;
revoke all on function public.public_course_batches(uuid[],integer,integer) from public,anon,authenticated;
grant execute on function public.public_course_batches(uuid[],integer,integer) to anon,authenticated;
revoke all on function public.submit_course_enquiry(uuid,text,text,text,text,uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.submit_course_enquiry(uuid,text,text,text,text,uuid,text,text,text,boolean) to anon,authenticated;
revoke all on function public.cms_update_course_enquiry(uuid,timestamptz,text,text,uuid) from public,anon,authenticated;
grant execute on function public.cms_update_course_enquiry(uuid,timestamptz,text,text,uuid) to authenticated;

commit;
