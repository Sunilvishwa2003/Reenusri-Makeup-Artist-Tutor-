begin;

alter table public.media_assets
  drop constraint media_assets_size_bytes_check,
  add constraint media_assets_size_bytes_check check (size_bytes between 1 and 52428800),
  add column width integer,
  add column height integer,
  add constraint media_assets_dimensions_check check (
    (width is null and height is null) or
    (width is not null and height is not null and width between 1 and 16384 and height between 1 and 16384)
  );

alter table public.gallery
  add column slug text,
  add column media_type text check (media_type in ('image', 'video')),
  add column thumbnail_path text references public.media_assets(path) on delete restrict;

create function private.gallery_default_slug(p_title text, p_id uuid)
returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(trim(both '-' from left(regexp_replace(lower(p_title), '[^a-z0-9]+', '-', 'g'), 75)), ''), 'look')
    || '-' || p_id::text
$$;

update public.gallery g set slug = private.gallery_default_slug(g.title, g.id),
  media_type = (select case when a.mime_type like 'image/%' then 'image' else 'video' end from public.media_assets a where a.path = g.media_path);

alter table public.gallery alter column slug set not null,
  add constraint gallery_slug_unique unique(slug),
  add constraint gallery_slug_check check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
create index gallery_thumbnail_path_idx on public.gallery(thumbnail_path);
create index gallery_category_order_idx on public.gallery(category_id, display_order, id)
  where publication_status = 'published' and archived_at is null;
create index gallery_admin_type_idx on public.gallery(media_type, display_order, id);
create index gallery_featured_image_idx on public.gallery(display_order, id)
  where is_featured and media_type = 'image' and publication_status = 'published' and archived_at is null;

alter table public.homepage_sections add column portfolio_limit integer
  check (portfolio_limit is null or (section_key = 'portfolio' and portfolio_limit between 1 and 12));

create function private.prepare_gallery_record()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.slug is null then
    new.slug := case when tg_op = 'UPDATE' then old.slug else private.gallery_default_slug(new.title, new.id) end;
  end if;
  if new.media_path is null then
    new.media_type := null;
  else
    select case when a.mime_type like 'image/%' then 'image' else 'video' end
      into new.media_type from public.media_assets a where a.path = new.media_path;
  end if;
  if tg_op = 'UPDATE' and new.media_path is distinct from old.media_path
    and new.thumbnail_path = old.thumbnail_path and exists (
      select 1 from public.media_uploads u where u.output_path = old.media_path and u.preview_path = old.thumbnail_path
    ) then
    select a.path into new.thumbnail_path from public.media_uploads u
      join public.media_assets a on a.path = u.preview_path where u.output_path = new.media_path;
  end if;
  if new.thumbnail_path is not null and not exists (
    select 1 from public.media_assets a where a.path = new.thumbnail_path and a.mime_type like 'image/%'
  ) then
    raise exception 'Choose an image for the thumbnail.' using errcode = '23514';
  end if;
  if new.publication_status = 'published' and new.media_type = 'video' and new.thumbnail_path is null
    and (tg_op = 'INSERT' or old.publication_status <> 'published' or old.media_path is distinct from new.media_path
      or old.thumbnail_path is not null) then
    raise exception 'Choose a thumbnail before publishing a video.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger cms_gallery_prepare before insert or update on public.gallery
  for each row execute function private.prepare_gallery_record();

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
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  allowed := case p_table
    when 'categories' then array['title', 'slug', 'kind', 'description', 'image_path', 'publication_status', 'display_order']
    when 'services' then array['title', 'slug', 'category_id', 'short_description', 'description', 'cover_path', 'inclusions', 'price_inr', 'price_type', 'duration_minutes', 'is_featured', 'is_bookable', 'seo_title', 'seo_description', 'publication_status', 'display_order']
    when 'artists' then array['title', 'slug', 'professional_title', 'profile_path', 'biography', 'experience', 'specializations', 'certifications', 'achievements', 'instagram_url', 'facebook_url', 'youtube_url', 'is_featured', 'publication_status', 'display_order']
    when 'courses' then array['title', 'slug', 'image_path', 'short_description', 'description', 'syllabus', 'level', 'duration_minutes', 'price_inr', 'training_mode', 'batch_start', 'batch_end', 'available_seats', 'certification', 'eligibility', 'is_featured', 'accepts_enquiries', 'publication_status', 'display_order']
    when 'gallery' then array['title', 'slug', 'thumbnail_path', 'description', 'alt_text', 'media_path', 'category_id', 'service_id', 'artist_id', 'is_featured', 'publication_status', 'display_order']
    when 'service_packages' then array['title', 'service_id', 'description', 'inclusions', 'price_inr', 'price_type', 'duration_minutes', 'publication_status', 'display_order']
    when 'testimonials' then array['title', 'quote', 'rating', 'image_path', 'context', 'is_featured', 'is_approved', 'publication_status', 'display_order']
    when 'faqs' then array['title', 'answer', 'service_id', 'category_id', 'publication_status', 'display_order']
    when 'homepage_sections' then array['title', 'portfolio_limit', 'heading', 'description', 'image_path', 'primary_cta', 'secondary_cta', 'featured_ids', 'publication_status', 'display_order']
    when 'site_settings' then array['business_name', 'logo_path', 'email', 'phone', 'whatsapp', 'address', 'business_hours', 'instagram_url', 'facebook_url', 'youtube_url', 'seo_title', 'seo_description']
    when 'bookings' then array['status']
    when 'enquiries' then array['status']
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
  elsif p_table = 'courses' and p_artist_ids is not null then
    delete from public.course_artists where course_id = saved_id and not (artist_id = any(p_artist_ids));
    insert into public.course_artists (course_id, artist_id)
      select saved_id, artist_id from unnest(p_artist_ids) artist_id on conflict do nothing;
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

create or replace function private.is_public_cms_media(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    exists (select 1 from public.site_settings r where r.logo_path = p_path)
    or exists (select 1 from public.homepage_sections r where r.image_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.artists r where r.profile_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.courses r where r.image_path = p_path and r.publication_status = 'published' and r.archived_at is null)
    or exists (select 1 from public.testimonials r where r.image_path = p_path and r.is_approved and r.publication_status = 'published' and r.archived_at is null)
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
    )
$$;

-- Keep the seeded IDs and administrator-edited names. New projects can apply the optional DEV-006 seed later.
update public.categories set title = case slug
  when 'gallery-bridal' then 'Bridal Diaries' when 'gallery-glam' then 'Glam Looks' else 'Traditional Bridal' end
where kind = 'gallery' and ((id = 'a6060000-0000-4000-8000-000000000011' and slug = 'gallery-bridal' and title = 'Bridal')
  or (id = 'a6060000-0000-4000-8000-000000000014' and slug = 'gallery-glam' and title = 'Glam')
  or (id = 'a6060000-0000-4000-8000-000000000015' and slug = 'gallery-traditional' and title = 'Traditional'))
  and not exists (select 1 from public.categories other where other.kind = 'gallery' and lower(other.title) =
    case categories.slug when 'gallery-bridal' then 'bridal diaries' when 'gallery-glam' then 'glam looks' else 'traditional bridal' end);

insert into public.categories(id, slug, title, kind, display_order, publication_status) values
  ('a6060000-0000-4000-8000-000000000011', 'gallery-bridal', 'Bridal Diaries', 'gallery', 110, 'published'),
  ('a6060000-0000-4000-8000-000000000012', 'gallery-glass-skin', 'Glass Skin', 'gallery', 120, 'published'),
  ('a6060000-0000-4000-8000-000000000013', 'gallery-ultra-hd', 'Ultra HD', 'gallery', 130, 'published'),
  ('a6060000-0000-4000-8000-000000000014', 'gallery-glam', 'Glam Looks', 'gallery', 140, 'published'),
  ('a6060000-0000-4000-8000-000000000019', 'gallery-glossy', 'Glossy Looks', 'gallery', 150, 'published'),
  ('a6060000-0000-4000-8000-000000000020', 'gallery-dewy', 'Dewy Finish', 'gallery', 160, 'published'),
  ('a6060000-0000-4000-8000-000000000015', 'gallery-traditional', 'Traditional Bridal', 'gallery', 170, 'published'),
  ('a6060000-0000-4000-8000-000000000021', 'gallery-christian-bridal', 'Christian Bridal', 'gallery', 180, 'published'),
  ('a6060000-0000-4000-8000-000000000022', 'gallery-muslim-bridal', 'Muslim Bridal', 'gallery', 190, 'published'),
  ('a6060000-0000-4000-8000-000000000016', 'gallery-reception', 'Reception', 'gallery', 200, 'published'),
  ('a6060000-0000-4000-8000-000000000023', 'gallery-vintage', 'Vintage', 'gallery', 210, 'published'),
  ('a6060000-0000-4000-8000-000000000017', 'gallery-makeup-training', 'Makeup Training', 'gallery', 220, 'published'),
  ('a6060000-0000-4000-8000-000000000018', 'gallery-behind-the-scenes', 'Behind the Scenes', 'gallery', 230, 'published')
on conflict do nothing;

create function public.portfolio_items(
  p_category text default null, p_search text default null, p_service text default null, p_artist text default null,
  p_offset integer default 0, p_limit integer default 13, p_images boolean default false, p_featured boolean default false,
  p_ids uuid[] default null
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
  where g.publication_status = 'published' and g.archived_at is null and g.media_type is not null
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
revoke all on function public.portfolio_items(text,text,text,text,integer,integer,boolean,boolean,uuid[]) from public;
grant execute on function public.portfolio_items(text,text,text,text,integer,integer,boolean,boolean,uuid[]) to anon, authenticated;

update storage.buckets set file_size_limit = 52428800 where id = 'cms-media';
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('cms-media-incoming','cms-media-incoming',false,52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table public.media_uploads (
  id uuid primary key,
  owner_id uuid not null,
  source_path text not null unique,
  output_path text not null unique,
  preview_path text unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),
  size_bytes integer not null check (size_bytes between 1 and 52428800),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  alt_text text not null check (char_length(alt_text) <= 240),
  make_gallery_draft boolean not null,
  state text not null default 'queued' check (state in ('queued','working','complete','cancelled')),
  claim uuid,
  lease_until timestamptz,
  expires_at timestamptz not null default (now() + interval '2 hours 10 minutes'),
  cleaned_at timestamptz,
  created_at timestamptz not null default now(),
  check (state <> 'working' or (claim is not null and lease_until is not null))
);
create index media_uploads_cleanup_idx on public.media_uploads(owner_id,expires_at) where cleaned_at is null;
alter table public.media_uploads enable row level security;
revoke all on table public.media_uploads from anon, authenticated;
grant select on table public.media_uploads to authenticated;
create policy media_uploads_own_read on public.media_uploads for select to authenticated
  using ((select private.is_cms_admin()) and owner_id = (select auth.uid()));

create policy cms_incoming_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'cms-media-incoming' and exists (select 1 from public.media_uploads u
    where u.source_path = name and u.state = 'queued' and u.expires_at > now())
);
create policy cms_incoming_read on storage.objects for select to authenticated using (
  bucket_id = 'cms-media-incoming' and (select private.is_cms_admin()) and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy cms_incoming_delete on storage.objects for delete to authenticated using (
  bucket_id = 'cms-media-incoming' and (select private.is_cms_admin()) and (storage.foldername(name))[1] = (select auth.uid())::text
);

create function public.cms_begin_media_upload(p_id uuid, p_title text, p_alt text, p_mime text, p_size integer, p_gallery boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare prefix text; extension text;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  extension := case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp'
    when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' end;
  if extension is null or (p_mime like 'image/%' and p_size > 10485760) then
    raise exception 'Upload type or size is unsupported.' using errcode = '22023';
  end if;
  prefix := (select auth.uid())::text || '/' || p_id::text || '.';
  insert into public.media_uploads(id,owner_id,source_path,output_path,preview_path,mime_type,size_bytes,title,alt_text,make_gallery_draft)
    values(p_id,(select auth.uid()),prefix || extension,
      prefix || case when p_mime like 'image/%' then 'webp' else extension end,
      case when p_gallery and p_mime like 'image/%' then (select auth.uid())::text || '/' || gen_random_uuid()::text || '.webp' end,
      p_mime,p_size,p_title,p_alt,p_gallery);
end;
$$;

create function public.cms_claim_media_upload(p_id uuid,p_claim uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  update public.media_uploads set state = 'working', claim = p_claim, lease_until = now() + interval '10 minutes'
  where id = p_id and owner_id = (select auth.uid()) and expires_at > now()
    and (state = 'queued' or (state = 'working' and lease_until <= now()));
  return found;
end;
$$;

create function public.cms_finish_media_upload(p_id uuid,p_claim uuid,p_size integer,p_width integer,p_height integer,
  p_preview_size integer default null,p_preview_width integer default null,p_preview_height integer default null)
returns void language plpgsql security definer set search_path = '' as $$
declare item public.media_uploads%rowtype; mime text;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  select * into item from public.media_uploads where id = p_id and owner_id = (select auth.uid()) for update;
  if not found or item.state <> 'working' or item.claim is distinct from p_claim or item.lease_until <= now() then
    raise exception 'Upload is unavailable.' using errcode = '55000';
  end if;
  mime := case when item.mime_type like 'image/%' then 'image/webp' else item.mime_type end;
  if not exists (select 1 from storage.objects where bucket_id = 'cms-media' and name = item.output_path
    and metadata->>'mimetype' = mime and (metadata->>'size')::integer = p_size) then
    raise exception 'Validated object is unavailable.' using errcode = '23503';
  end if;
  insert into public.media_assets(path,title,alt_text,mime_type,size_bytes,width,height)
    values(item.output_path,item.title,item.alt_text,mime,p_size,p_width,p_height);
  if p_preview_size is not null then
    if not exists (select 1 from storage.objects where bucket_id = 'cms-media' and name = item.preview_path
      and metadata->>'mimetype' = 'image/webp' and (metadata->>'size')::integer = p_preview_size) then
      raise exception 'Validated preview is unavailable.' using errcode = '23503';
    end if;
    insert into public.media_assets(path,title,alt_text,mime_type,size_bytes,width,height)
      values(item.preview_path, left(item.title, 150) || ' (preview)',item.alt_text,'image/webp',p_preview_size,p_preview_width,p_preview_height);
  end if;
  if item.make_gallery_draft then
    insert into public.gallery(title,media_path,thumbnail_path,alt_text) values(item.title,item.output_path,
      case when p_preview_size is not null then item.preview_path end,nullif(item.alt_text,''));
  end if;
  update public.media_uploads set state = 'complete', claim = null, lease_until = null where id = p_id;
end;
$$;

create function public.cms_cancel_media_upload(p_id uuid,p_claim uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  update public.media_uploads set state = 'cancelled', claim = null, lease_until = null
    where id = p_id and owner_id = (select auth.uid()) and (
      state = 'queued' or (state = 'working' and (claim = p_claim or lease_until <= now()))
    );
  return found;
end;
$$;

create function public.cms_mark_media_upload_clean(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  update public.media_uploads u set cleaned_at = now() where id = p_id and owner_id = (select auth.uid())
    and expires_at <= now() and state in ('complete','cancelled')
    and not exists (select 1 from storage.objects o where o.bucket_id = 'cms-media-incoming' and o.name = u.source_path)
    and (u.state = 'complete' or not exists (select 1 from storage.objects o where o.bucket_id = 'cms-media'
      and o.name in (u.output_path, u.preview_path)));
  return found;
end;
$$;

revoke all on function public.cms_begin_media_upload(uuid,text,text,text,integer,boolean) from public, anon;
grant execute on function public.cms_begin_media_upload(uuid,text,text,text,integer,boolean) to authenticated;
revoke all on function public.cms_claim_media_upload(uuid,uuid) from public, anon;
grant execute on function public.cms_claim_media_upload(uuid,uuid) to authenticated;
revoke all on function public.cms_finish_media_upload(uuid,uuid,integer,integer,integer,integer,integer,integer) from public, anon;
grant execute on function public.cms_finish_media_upload(uuid,uuid,integer,integer,integer,integer,integer,integer) to authenticated;
revoke all on function public.cms_cancel_media_upload(uuid,uuid) from public, anon;
grant execute on function public.cms_cancel_media_upload(uuid,uuid) to authenticated;
revoke all on function public.cms_mark_media_upload_clean(uuid) from public, anon;
grant execute on function public.cms_mark_media_upload_clean(uuid) to authenticated;

commit;
