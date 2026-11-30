begin;

alter table public.service_catalogue_sources
  alter column catalogue_key drop not null,
  alter column screenshot_number drop not null,
  alter column screenshot_position drop not null,
  drop constraint service_catalogue_sources_service_id_fkey,
  add foreign key (service_id) references public.services(id) on delete restrict,
  add check ((catalogue_key is null and screenshot_number is null and screenshot_position is null)
    or (catalogue_key is not null and screenshot_number is not null and screenshot_position is not null));

create function public.cms_save(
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
    when 'gallery' then array['title', 'description', 'alt_text', 'media_path', 'category_id', 'service_id', 'artist_id', 'is_featured', 'publication_status', 'display_order']
    when 'service_packages' then array['title', 'service_id', 'description', 'inclusions', 'price_inr', 'price_type', 'duration_minutes', 'publication_status', 'display_order']
    when 'testimonials' then array['title', 'quote', 'rating', 'image_path', 'context', 'is_featured', 'is_approved', 'publication_status', 'display_order']
    when 'faqs' then array['title', 'answer', 'service_id', 'category_id', 'publication_status', 'display_order']
    when 'homepage_sections' then array['title', 'heading', 'description', 'image_path', 'primary_cta', 'secondary_cta', 'featured_ids', 'publication_status', 'display_order']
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

create function public.cms_transition(p_table text, p_id uuid, p_expected timestamptz, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare version timestamptz; archived timestamptz;
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_table not in ('categories', 'services', 'artists', 'courses', 'gallery', 'service_packages', 'testimonials', 'faqs')
    or p_action not in ('archive', 'restore', 'delete') then
    raise exception 'Invalid CMS action.' using errcode = '22023';
  end if;
  execute format('select updated_at, archived_at from public.%I where id = $1 for update', p_table)
    into version, archived using p_id;
  if version is null or p_expected is distinct from version then
    raise exception 'This record was changed in another session. Reload and try again.' using errcode = '40001';
  end if;
  if p_action = 'archive' and archived is null then
    execute format('update public.%I set archived_at = clock_timestamp(), publication_status = %L where id = $1', p_table, 'draft') using p_id;
  elsif p_action = 'restore' and archived is not null then
    execute format('update public.%I set archived_at = null where id = $1', p_table) using p_id;
  elsif p_action = 'delete' and archived is not null then
    if p_table = 'services' then
      delete from public.service_catalogue_sources where service_id = p_id and catalogue_key is null;
    end if;
    execute format('delete from public.%I where id = $1', p_table) using p_id;
  else
    raise exception 'Archive the record before deleting it.' using errcode = '22023';
  end if;
end;
$$;

create function public.cms_update_profile(p_display_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  update public.admin_profiles set display_name = btrim(p_display_name) where id = (select auth.uid());
end;
$$;

create function public.cms_register_media(p_path text, p_title text, p_alt text, p_mime text, p_size integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() or split_part(p_path, '/', 1) <> (select auth.uid())::text then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'cms-media' and name = p_path
    and (metadata->>'mimetype') = p_mime and (metadata->>'size')::integer = p_size) then
    raise exception 'Uploaded media was not found.' using errcode = '23503';
  end if;
  insert into public.media_assets(path, title, alt_text, mime_type, size_bytes)
  values (p_path, p_title, p_alt, p_mime, p_size);
end;
$$;

create function public.cms_remove_media(p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_cms_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  delete from public.media_assets where path = p_path;
end;
$$;

create function private.is_public_cms_media(p_path text)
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
      where r.media_path = p_path and r.publication_status = 'published' and r.archived_at is null
        and (c.id is null or (c.publication_status = 'published' and c.archived_at is null))
    )
$$;
revoke all on function private.is_public_cms_media(text) from public;
grant execute on function private.is_public_cms_media(text) to anon, authenticated;
create policy media_assets_public_read on public.media_assets for select to anon, authenticated
  using (private.is_public_cms_media(path));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cms-media', 'cms-media', false, 20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy cms_media_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'cms-media' and (select private.is_cms_admin()));
create policy cms_media_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'cms-media' and private.is_public_cms_media(name));
create policy cms_media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'cms-media' and (select private.is_cms_admin())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm)$');
create policy cms_media_admin_remove on storage.objects for delete to authenticated
  using (bucket_id = 'cms-media' and (select private.is_cms_admin())
    and not exists (select 1 from public.media_assets a where a.path = name));

revoke all on function public.cms_save(text,jsonb,uuid,timestamptz,uuid[],uuid[],uuid[],boolean,text) from public, anon;
revoke all on function public.cms_transition(text,uuid,timestamptz,text) from public, anon;
revoke all on function public.cms_update_profile(text) from public, anon;
revoke all on function public.cms_register_media(text,text,text,text,integer) from public, anon;
revoke all on function public.cms_remove_media(text) from public, anon;
grant execute on function public.cms_save(text,jsonb,uuid,timestamptz,uuid[],uuid[],uuid[],boolean,text) to authenticated;
grant execute on function public.cms_transition(text,uuid,timestamptz,text) to authenticated;
grant execute on function public.cms_update_profile(text) to authenticated;
grant execute on function public.cms_register_media(text,text,text,text,integer) to authenticated;
grant execute on function public.cms_remove_media(text) to authenticated;

commit;
