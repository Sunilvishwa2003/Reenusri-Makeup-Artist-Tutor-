-- Run after migration and seed on an isolated development database.
-- Every fixture and mutation in this script is rolled back.
begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000006001'),
  ('00000000-0000-4000-8000-000000006002');
insert into public.admin_profiles(id, display_name) values ('00000000-0000-4000-8000-000000006001', 'QA administrator');
insert into public.bookings (customer_name) values ('QA private booking');
insert into public.enquiries (customer_name) values ('QA private enquiry');

set local role anon;
do $$
begin
  if exists (select 1 from public.services where slug = 'bridal-diaries') then
    raise exception 'An anonymous query could read a catalogue draft';
  end if;
  begin
    perform count(*) from public.bookings;
    raise exception 'An anonymous query could read bookings';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.services(title, slug) values ('QA forbidden', 'qa-forbidden');
    raise exception 'An anonymous query could directly insert a service';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cms_save('services', '{"title":"QA forbidden","slug":"qa-forbidden"}');
    raise exception 'An anonymous query could call the CMS mutation';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000006002', true);
set local role authenticated;
do $$
begin
  if exists (select 1 from public.bookings) or exists (select 1 from public.enquiries) or exists (select 1 from public.admin_profiles) then
    raise exception 'An unprovisioned account could read private rows';
  end if;
  begin
    perform public.cms_save('services', '{"title":"QA forbidden","slug":"qa-forbidden"}');
    raise exception 'An unprovisioned account could call the CMS mutation';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000006001', true);
set local role authenticated;
do $$
declare category uuid; artist uuid; course uuid; service uuid; pkg uuid; stored_version timestamptz;
  draft uuid; download_path text := '00000000-0000-4000-8000-000000006001/00000000-0000-4000-8000-000000006010.jpg';
begin
  if (select count(*) from public.service_catalogue_sources where catalogue_key is not null) <> 31 then
    raise exception 'Expected 31 distinct imported records';
  end if;

  category := public.cms_save('categories','{"title":"QA category","slug":"qa-cms-category","kind":"service","publication_status":"published"}');
  artist := public.cms_save('artists','{"title":"QA artist","slug":"qa-cms-artist","publication_status":"published"}');
  course := public.cms_save('courses','{"title":"QA course","slug":"qa-cms-course","publication_status":"published"}', p_artist_ids := array[artist]);
  service := public.cms_save('services', jsonb_build_object('title','QA service','slug','qa-cms-service','category_id',category,
    'is_bookable',true,'publication_status','published'), p_artist_ids := array[artist], p_source_title := 'QA original');
  pkg := public.cms_save('service_packages', jsonb_build_object('title','QA package','service_id',service,'publication_status','published'));
  if not exists (select 1 from public.artist_services where artist_id = artist and service_id = service)
    or not exists (select 1 from public.course_artists where artist_id = artist and course_id = course) then
    raise exception 'Expected relational assignments';
  end if;
  if not exists (select 1 from public.service_packages where id = pkg and publication_status = 'published') then
    raise exception 'Expected a published package';
  end if;
  begin
    perform public.cms_save('services','{"title":"QA duplicate","slug":"qa-cms-service"}');
    raise exception 'Duplicate public slug was accepted';
  exception when unique_violation then null;
  end;

  select updated_at into stored_version from public.services where id = service;
  perform public.cms_save('services','{"title":"QA published service"}',service,stored_version);
  begin
    perform public.cms_save('services','{"title":"QA stale save"}',service,stored_version);
    raise exception 'A stale edit was accepted';
  exception when serialization_failure then null;
  end;
  begin
    select updated_at into stored_version from public.categories where id = category;
    perform public.cms_transition('categories',category,stored_version,'archive');
    raise exception 'Category with active references was archived';
  exception when check_violation then null;
  end;

  select s.id, s.updated_at into draft, stored_version from public.services s
    join public.service_catalogue_sources src on src.service_id = s.id where src.catalogue_key = 'whatsapp-4';
  begin
    perform public.cms_save('services','{"publication_status":"published"}',draft,stored_version);
    raise exception 'A truncated title was publishable without review';
  exception when check_violation then null;
  end;
  perform public.cms_save('services','{"title":"QA confirmed title","publication_status":"published"}',draft,stored_version,p_confirm_title := true);
  if not exists (select 1 from public.service_catalogue_sources where service_id = draft and not needs_title_review and source_title = 'Glossy look REENSMAEO...') then
    raise exception 'Title review did not preserve the source text';
  end if;

  insert into storage.objects (bucket_id,name,metadata)
    values ('cms-media', download_path, '{"mimetype":"image/jpeg","size":123}');
  perform public.cms_register_media(download_path,'QA media','QA caption','image/jpeg',123);
  select updated_at into stored_version from public.services where id = service;
  perform public.cms_save('services',jsonb_build_object('cover_path',download_path),service,stored_version);
  begin
    perform public.cms_remove_media(download_path);
    raise exception 'A referenced asset was removed';
  exception when sqlstate '23001' or foreign_key_violation then null;
  end;
  delete from storage.objects where bucket_id = 'cms-media' and name = download_path;
  if found then raise exception 'A registered file was removed directly'; end if;

  select updated_at into stored_version from public.site_settings;
  perform public.cms_save('site_settings','{"business_name":"QA website"}','00000000-0000-4000-8000-000000000001',stored_version);
  select id, updated_at into draft, stored_version from public.homepage_sections where section_key = 'hero';
  perform public.cms_save('homepage_sections','{"heading":"QA homepage heading"}',draft,stored_version);
  select id, updated_at into draft, stored_version from public.bookings where customer_name = 'QA private booking';
  perform public.cms_save('bookings','{"status":"confirmed"}',draft,stored_version);
  select id, updated_at into draft, stored_version from public.enquiries where customer_name = 'QA private enquiry';
  perform public.cms_save('enquiries','{"status":"contacted"}',draft,stored_version);
  if not exists (select 1 from public.audit_logs where admin_id = '00000000-0000-4000-8000-000000006001' and entity = 'services') then
    raise exception 'Expected an audit event for the acting admin';
  end if;
end;
$$;
reset role;

set local role anon;
do $$
begin
  if not exists (select 1 from public.services where slug = 'qa-cms-service' and title = 'QA published service')
    or not exists (select 1 from public.courses where slug = 'qa-cms-course')
    or not exists (select 1 from public.service_packages where title = 'QA package')
    or not exists (select 1 from public.site_settings where business_name = 'QA website')
    or not exists (select 1 from public.homepage_sections where heading = 'QA homepage heading')
    or not exists (select 1 from storage.objects where bucket_id = 'cms-media' and name like '%6010.jpg') then
      raise exception 'Published content or media was unavailable';
  end if;
end;
$$;
reset role;

update public.bookings set service_id = (select id from public.services where slug = 'qa-cms-service') where customer_name = 'QA private booking';
set local role authenticated;
do $$
declare service uuid; stored_version timestamptz;
begin
  select id, updated_at into service, stored_version from public.services where slug = 'qa-cms-service';
  perform public.cms_transition('services',service,stored_version,'archive');
  select updated_at into stored_version from public.services where id = service;
  begin
    perform public.cms_transition('services',service,stored_version,'delete');
    raise exception 'A booked service was deleted';
  exception when sqlstate '23001' or foreign_key_violation then null;
  end;
  perform public.cms_transition('services',service,stored_version,'restore');
  if not exists (select 1 from public.services where id = service and publication_status = 'draft' and archived_at is null) then
    raise exception 'Restore did not leave the service as a draft';
  end if;
end;
$$;
reset role;

set local role anon;
do $$
begin
  if exists (select 1 from public.services where slug = 'qa-cms-service')
    or exists (select 1 from public.service_packages where title = 'QA package')
    or exists (select 1 from storage.objects where bucket_id = 'cms-media' and name like '%6010.jpg') then
    raise exception 'Restored draft, its linked package, or its media remained public';
  end if;
end;
$$;
reset role;
rollback;
