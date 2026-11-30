begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create table public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.is_cms_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admin_profiles
    where id = (select auth.uid()) and is_active);
$$;
revoke all on function private.is_cms_admin() from public;
grant execute on function private.is_cms_admin() to anon, authenticated;

create table public.media_assets (
  path text primary key check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm)$'),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  alt_text text not null default '' check (char_length(alt_text) <= 240),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm')),
  size_bytes integer not null check (size_bytes between 1 and 20971520),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  kind text not null check (kind in ('service', 'gallery')),
  description text,
  image_path text references public.media_assets(path) on delete restrict,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft')
);
create index categories_publication_idx on public.categories (publication_status, display_order, id) where archived_at is null;
create unique index categories_kind_title_idx on public.categories (kind, lower(btrim(title)));
create index categories_image_path_idx on public.categories (image_path);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  category_id uuid references public.categories(id) on delete restrict,
  short_description text,
  description text,
  cover_path text references public.media_assets(path) on delete restrict,
  inclusions text[] not null default '{}',
  price_inr numeric(12,2) check (price_inr > 0),
  price_type text not null default 'enquire' check (price_type in ('enquire', 'fixed', 'from')),
  duration_minutes integer check (duration_minutes > 0),
  is_featured boolean not null default false,
  is_bookable boolean not null default false,
  seo_title text,
  seo_description text,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft'),
  check ((price_type = 'enquire' and price_inr is null) or (price_type in ('fixed', 'from') and price_inr is not null))
);
create index services_publication_idx on public.services (publication_status, display_order, id) where archived_at is null;
create index services_category_id_idx on public.services (category_id);
create index services_cover_path_idx on public.services (cover_path);

create table public.artists (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  professional_title text,
  profile_path text references public.media_assets(path) on delete restrict,
  biography text,
  experience text,
  specializations text[] not null default '{}',
  certifications text[] not null default '{}',
  achievements text[] not null default '{}',
  instagram_url text,
  facebook_url text,
  youtube_url text,
  is_featured boolean not null default false,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft')
);
create index artists_publication_idx on public.artists (publication_status, display_order, id) where archived_at is null;
create index artists_profile_path_idx on public.artists (profile_path);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  image_path text references public.media_assets(path) on delete restrict,
  short_description text,
  description text,
  syllabus text[] not null default '{}',
  level text,
  duration_minutes integer check (duration_minutes > 0),
  price_inr numeric(12,2) check (price_inr > 0),
  training_mode text,
  batch_start date,
  batch_end date,
  available_seats integer check (available_seats >= 0),
  certification text,
  eligibility text,
  is_featured boolean not null default false,
  accepts_enquiries boolean not null default false,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft'),
  check (batch_start is null or batch_end is null or batch_end >= batch_start)
);
create index courses_publication_idx on public.courses (publication_status, display_order, id) where archived_at is null;
create index courses_image_path_idx on public.courses (image_path);

create table public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text,
  alt_text text,
  media_path text references public.media_assets(path) on delete restrict,
  category_id uuid references public.categories(id) on delete restrict,
  service_id uuid references public.services(id) on delete set null,
  artist_id uuid references public.artists(id) on delete set null,
  is_featured boolean not null default false,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft'),
  check (publication_status = 'draft' or (media_path is not null and alt_text is not null and btrim(alt_text) <> ''))
);
create index gallery_publication_idx on public.gallery (publication_status, display_order, id) where archived_at is null;
create index gallery_media_path_idx on public.gallery (media_path);
create index gallery_category_id_idx on public.gallery (category_id);
create index gallery_service_id_idx on public.gallery (service_id);
create index gallery_artist_id_idx on public.gallery (artist_id);

create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  service_id uuid not null references public.services(id) on delete restrict,
  description text,
  inclusions text[] not null default '{}',
  price_inr numeric(12,2) check (price_inr > 0),
  price_type text not null default 'enquire' check (price_type in ('enquire', 'fixed', 'from')),
  duration_minutes integer check (duration_minutes > 0),
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft'),
  check ((price_type = 'enquire' and price_inr is null) or (price_type in ('fixed', 'from') and price_inr is not null))
);
create index service_packages_publication_idx on public.service_packages (publication_status, display_order, id) where archived_at is null;
create index service_packages_service_id_idx on public.service_packages (service_id);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  quote text not null check (char_length(btrim(quote)) between 1 and 2000),
  rating integer check (rating between 1 and 5),
  image_path text references public.media_assets(path) on delete restrict,
  context text,
  is_featured boolean not null default false,
  is_approved boolean not null default false,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft'),
  check (publication_status = 'draft' or is_approved)
);
create index testimonials_publication_idx on public.testimonials (publication_status, display_order, id) where archived_at is null;
create index testimonials_image_path_idx on public.testimonials (image_path);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  answer text not null check (char_length(btrim(answer)) between 1 and 4000),
  service_id uuid references public.services(id) on delete restrict,
  category_id uuid references public.categories(id) on delete restrict,
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft')
);
create index faqs_publication_idx on public.faqs (publication_status, display_order, id) where archived_at is null;
create index faqs_service_id_idx on public.faqs (service_id);
create index faqs_category_id_idx on public.faqs (category_id);

create table public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  section_key text not null unique check (section_key in ('hero', 'artist', 'services', 'portfolio', 'courses', 'testimonials', 'booking', 'strengths')),
  heading text,
  description text,
  image_path text references public.media_assets(path) on delete restrict,
  primary_cta text,
  secondary_cta text,
  featured_ids uuid[] not null default '{}',
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published')),
  display_order integer not null default 0 check (display_order between 0 and 1000000),
  archived_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (archived_at is null or publication_status = 'draft')
);
create index homepage_sections_publication_idx on public.homepage_sections (publication_status, display_order, id) where archived_at is null;
create index homepage_sections_image_path_idx on public.homepage_sections (image_path);

create table public.site_settings (
  id uuid primary key default '00000000-0000-4000-8000-000000000001',
  business_name text not null default 'Reenusri Makeup Artist & Tutor' check (char_length(btrim(business_name)) between 1 and 160),
  logo_path text references public.media_assets(path) on delete restrict,
  email text,
  phone text,
  whatsapp text,
  address text,
  business_hours text,
  instagram_url text,
  facebook_url text,
  youtube_url text,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (id = '00000000-0000-4000-8000-000000000001')
);
create index site_settings_logo_path_idx on public.site_settings (logo_path);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text,
  customer_phone text,
  service_id uuid references public.services(id) on delete restrict,
  artist_id uuid references public.artists(id) on delete restrict,
  requested_date date,
  message text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_service_id_idx on public.bookings (service_id);
create index bookings_artist_id_idx on public.bookings (artist_id);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text,
  customer_phone text,
  course_id uuid references public.courses(id) on delete restrict,
  subject text,
  message text,
  status text not null default 'new' check (status in ('new', 'contacted', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiries_course_id_idx on public.enquiries (course_id);

create table public.artist_services (
  artist_id uuid not null references public.artists(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (artist_id, service_id)
);
create index artist_services_service_idx on public.artist_services (service_id);

create table public.course_artists (
  course_id uuid not null references public.courses(id) on delete cascade,
  artist_id uuid not null references public.artists(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (course_id, artist_id)
);
create index course_artists_artist_idx on public.course_artists (artist_id);

create table public.service_catalogue_sources (
  service_id uuid primary key references public.services(id) on delete cascade,
  catalogue_key text not null unique,
  source_title text not null,
  screenshot_number integer not null check (screenshot_number between 1 and 6),
  screenshot_position integer not null check (screenshot_position > 0),
  needs_title_review boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  entity text not null,
  record_key text,
  operation text not null check (operation in ('insert', 'update', 'delete')),
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index bookings_status_idx on public.bookings (status, created_at desc);
create index enquiries_status_idx on public.enquiries (status, created_at desc);

create function private.touch_cms_row()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.updated_at := clock_timestamp(); end if;
  if tg_table_name in ('categories', 'services', 'artists', 'courses', 'gallery', 'service_packages', 'testimonials', 'faqs', 'homepage_sections') then
    if new.publication_status = 'published' then
      new.published_at := coalesce(new.published_at, clock_timestamp());
    else
      new.published_at := null;
    end if;
  end if;
  return new;
end;
$$;

create function private.audit_cms_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare item jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if (select auth.uid()) is not null then
    insert into public.audit_logs (admin_id, entity, record_key, operation)
    values ((select auth.uid()), tg_table_name,
      coalesce(item->>'id', item->>'path', item->>'service_id', item->>'course_id'), lower(tg_op));
  end if;
  return null;
end;
$$;

create function private.check_cms_relationships()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name in ('services', 'gallery', 'faqs') then
    if new.category_id is not null and (tg_op = 'INSERT' or old.category_id is distinct from new.category_id
      or (new.archived_at is null and old.archived_at is not null) or new.publication_status = 'published') then
      perform 1 from public.categories c where c.id = new.category_id and c.archived_at is null
        and c.kind = case when tg_table_name = 'gallery' then 'gallery' else 'service' end
        for share;
      if not found then raise exception 'Select a category of the correct type.' using errcode = '23514'; end if;
    end if;
  elsif tg_table_name = 'categories' and tg_op = 'UPDATE' then
    if new.kind <> old.kind or (new.archived_at is not null and old.archived_at is null) then
      if exists (select 1 from public.services where category_id = old.id and archived_at is null)
        or exists (select 1 from public.gallery where category_id = old.id and archived_at is null)
        or exists (select 1 from public.faqs where category_id = old.id and archived_at is null) then
        raise exception 'Reassign or archive records using this category first.' using errcode = '23514';
      end if;
    end if;
  end if;
  if tg_table_name = 'services' then
    if new.publication_status = 'published' and exists (
      select 1 from public.service_catalogue_sources where service_id = new.id and needs_title_review
    ) then
      raise exception 'Confirm the catalogue title before publishing.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

alter table public.admin_profiles enable row level security;
revoke all on table public.admin_profiles from anon, authenticated;
grant select on table public.admin_profiles to authenticated;
create policy admin_profiles_admin_read on public.admin_profiles for select to authenticated using ((select private.is_cms_admin()));
create trigger cms_touch before update on public.admin_profiles for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.admin_profiles for each row execute function private.audit_cms_change();

alter table public.media_assets enable row level security;
revoke all on table public.media_assets from anon, authenticated;
grant select on table public.media_assets to authenticated;
create policy media_assets_admin_read on public.media_assets for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.media_assets to anon;
create trigger cms_touch before update on public.media_assets for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.media_assets for each row execute function private.audit_cms_change();

alter table public.categories enable row level security;
revoke all on table public.categories from anon, authenticated;
grant select on table public.categories to authenticated;
create policy categories_admin_read on public.categories for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.categories to anon;
create policy categories_public_read on public.categories for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null);
create trigger cms_touch before update or insert on public.categories for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.categories for each row execute function private.audit_cms_change();
create trigger cms_relationships before insert or update on public.categories for each row execute function private.check_cms_relationships();

alter table public.services enable row level security;
revoke all on table public.services from anon, authenticated;
grant select on table public.services to authenticated;
create policy services_admin_read on public.services for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.services to anon;
create policy services_public_read on public.services for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null and (category_id is null or exists (select 1 from public.categories c where c.id = category_id)));
create trigger cms_touch before update or insert on public.services for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.services for each row execute function private.audit_cms_change();
create trigger cms_relationships before insert or update on public.services for each row execute function private.check_cms_relationships();

alter table public.artists enable row level security;
revoke all on table public.artists from anon, authenticated;
grant select on table public.artists to authenticated;
create policy artists_admin_read on public.artists for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.artists to anon;
create policy artists_public_read on public.artists for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null);
create trigger cms_touch before update or insert on public.artists for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.artists for each row execute function private.audit_cms_change();

alter table public.courses enable row level security;
revoke all on table public.courses from anon, authenticated;
grant select on table public.courses to authenticated;
create policy courses_admin_read on public.courses for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.courses to anon;
create policy courses_public_read on public.courses for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null);
create trigger cms_touch before update or insert on public.courses for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.courses for each row execute function private.audit_cms_change();

alter table public.gallery enable row level security;
revoke all on table public.gallery from anon, authenticated;
grant select on table public.gallery to authenticated;
create policy gallery_admin_read on public.gallery for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.gallery to anon;
create policy gallery_public_read on public.gallery for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null and (category_id is null or exists (select 1 from public.categories c where c.id = category_id)));
create trigger cms_touch before update or insert on public.gallery for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.gallery for each row execute function private.audit_cms_change();
create trigger cms_relationships before insert or update on public.gallery for each row execute function private.check_cms_relationships();

alter table public.service_packages enable row level security;
revoke all on table public.service_packages from anon, authenticated;
grant select on table public.service_packages to authenticated;
create policy service_packages_admin_read on public.service_packages for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.service_packages to anon;
create policy service_packages_public_read on public.service_packages for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null and exists (select 1 from public.services s where s.id = service_id));
create trigger cms_touch before update or insert on public.service_packages for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.service_packages for each row execute function private.audit_cms_change();

alter table public.testimonials enable row level security;
revoke all on table public.testimonials from anon, authenticated;
grant select on table public.testimonials to authenticated;
create policy testimonials_admin_read on public.testimonials for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.testimonials to anon;
create policy testimonials_public_read on public.testimonials for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null and is_approved);
create trigger cms_touch before update or insert on public.testimonials for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.testimonials for each row execute function private.audit_cms_change();

alter table public.faqs enable row level security;
revoke all on table public.faqs from anon, authenticated;
grant select on table public.faqs to authenticated;
create policy faqs_admin_read on public.faqs for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.faqs to anon;
create policy faqs_public_read on public.faqs for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null and (service_id is null or exists (select 1 from public.services s where s.id = service_id)) and (category_id is null or exists (select 1 from public.categories c where c.id = category_id)));
create trigger cms_touch before update or insert on public.faqs for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.faqs for each row execute function private.audit_cms_change();
create trigger cms_relationships before insert or update on public.faqs for each row execute function private.check_cms_relationships();

alter table public.homepage_sections enable row level security;
revoke all on table public.homepage_sections from anon, authenticated;
grant select on table public.homepage_sections to authenticated;
create policy homepage_sections_admin_read on public.homepage_sections for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.homepage_sections to anon;
create policy homepage_sections_public_read on public.homepage_sections for select to anon, authenticated
  using (publication_status = 'published' and archived_at is null);
create trigger cms_touch before update or insert on public.homepage_sections for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.homepage_sections for each row execute function private.audit_cms_change();

alter table public.site_settings enable row level security;
revoke all on table public.site_settings from anon, authenticated;
grant select on table public.site_settings to authenticated;
create policy site_settings_admin_read on public.site_settings for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.site_settings to anon;
create policy site_settings_public_read on public.site_settings for select to anon, authenticated using (true);
create trigger cms_touch before update on public.site_settings for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.site_settings for each row execute function private.audit_cms_change();

alter table public.bookings enable row level security;
revoke all on table public.bookings from anon, authenticated;
grant select on table public.bookings to authenticated;
create policy bookings_admin_read on public.bookings for select to authenticated using ((select private.is_cms_admin()));
create trigger cms_touch before update on public.bookings for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.bookings for each row execute function private.audit_cms_change();

alter table public.enquiries enable row level security;
revoke all on table public.enquiries from anon, authenticated;
grant select on table public.enquiries to authenticated;
create policy enquiries_admin_read on public.enquiries for select to authenticated using ((select private.is_cms_admin()));
create trigger cms_touch before update on public.enquiries for each row execute function private.touch_cms_row();
create trigger cms_audit after insert or update or delete on public.enquiries for each row execute function private.audit_cms_change();

alter table public.artist_services enable row level security;
revoke all on table public.artist_services from anon, authenticated;
grant select on table public.artist_services to authenticated;
create policy artist_services_admin_read on public.artist_services for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.artist_services to anon;
create trigger cms_audit after insert or update or delete on public.artist_services for each row execute function private.audit_cms_change();

alter table public.course_artists enable row level security;
revoke all on table public.course_artists from anon, authenticated;
grant select on table public.course_artists to authenticated;
create policy course_artists_admin_read on public.course_artists for select to authenticated using ((select private.is_cms_admin()));
grant select on table public.course_artists to anon;
create trigger cms_audit after insert or update or delete on public.course_artists for each row execute function private.audit_cms_change();

alter table public.service_catalogue_sources enable row level security;
revoke all on table public.service_catalogue_sources from anon, authenticated;
grant select on table public.service_catalogue_sources to authenticated;
create policy service_catalogue_sources_admin_read on public.service_catalogue_sources for select to authenticated using ((select private.is_cms_admin()));
create trigger cms_audit after insert or update or delete on public.service_catalogue_sources for each row execute function private.audit_cms_change();

alter table public.audit_logs enable row level security;
revoke all on table public.audit_logs from anon, authenticated;
grant select on table public.audit_logs to authenticated;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated using ((select private.is_cms_admin()));

create policy artist_services_public_read on public.artist_services for select to anon, authenticated
  using (exists (select 1 from public.artists a where a.id = artist_id)
    and exists (select 1 from public.services s where s.id = service_id));
create policy course_artists_public_read on public.course_artists for select to anon, authenticated
  using (exists (select 1 from public.artists a where a.id = artist_id)
    and exists (select 1 from public.courses c where c.id = course_id));

insert into public.site_settings (id) values ('00000000-0000-4000-8000-000000000001');
insert into public.homepage_sections (section_key, title, display_order, publication_status) values
  ('hero', 'Hero banner', 10, 'published'),
  ('artist', 'Artist introduction', 20, 'published'),
  ('services', 'Featured services', 30, 'published'),
  ('portfolio', 'Portfolio preview', 40, 'published'),
  ('courses', 'Course highlights', 50, 'published'),
  ('strengths', 'Brand strengths', 60, 'published'),
  ('testimonials', 'Testimonials', 70, 'published'),
  ('booking', 'Booking call to action', 80, 'published');

commit;
