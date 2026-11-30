-- Run on an isolated, migrated and seeded database. Test data is rolled back.
begin;

insert into auth.users(id) values ('00000000-0000-4000-8000-000000007001'), ('00000000-0000-4000-8000-000000007002');
insert into public.admin_profiles(id,display_name) values
  ('00000000-0000-4000-8000-000000007001','QA Gallery Administrator'),
  ('00000000-0000-4000-8000-000000007002','QA Second Administrator');

set local role anon;
do $$
begin
  begin
    perform public.cms_begin_media_upload(gen_random_uuid(),'QA upload','','image/jpeg',200,true);
    raise exception 'Anonymous upload creation was accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cms_remove_media('not-public');
    raise exception 'Anonymous deletion was accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.media_uploads;
    raise exception 'Anonymous upload journal was readable';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007001',true);
set local role authenticated;
do $$
declare
  upload uuid := '00000000-0000-4000-8000-000000007003';
  lease uuid := '00000000-0000-4000-8000-000000007004';
  job public.media_uploads%rowtype; record public.gallery%rowtype; service uuid; artist uuid; linked_category uuid;
  video uuid; video_path text := '00000000-0000-4000-8000-000000007001/00000000-0000-4000-8000-000000007005.mp4';
begin
  select id into linked_category from public.categories where slug = 'gallery-glass-skin';
  if linked_category is null then raise exception 'Expected a gallery category'; end if;
  service := public.cms_save('services','{"title":"QA Service Search Phrase","slug":"qa-dev007-service","publication_status":"published","is_bookable":true}');
  artist := public.cms_save('artists','{"title":"QA Artist","slug":"qa-dev007-artist","publication_status":"published"}');

  begin
    insert into storage.objects(bucket_id,name,metadata) values ('cms-media-incoming','00000000-0000-4000-8000-000000007001/unreserved.jpg','{}');
    raise exception 'Unreserved staging upload was accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cms_begin_media_upload(gen_random_uuid(),'QA oversized','','image/jpeg',10485761,true);
    raise exception 'Oversized declared image was accepted';
  exception when invalid_parameter_value then null;
  end;

  perform public.cms_begin_media_upload(upload,'QA DEV007 Look','QA colour panel','image/jpeg',250,true);
  select * into job from public.media_uploads where id = upload;
  insert into storage.objects(bucket_id,name,metadata) values ('cms-media-incoming',job.source_path,'{"mimetype":"image/jpeg","size":250}');
  if not public.cms_claim_media_upload(upload,lease) or public.cms_claim_media_upload(upload,gen_random_uuid()) then
    raise exception 'Upload claim could not be acquired exclusively';
  end if;
  begin
    perform public.cms_finish_media_upload(upload,lease,180,1200,800);
    raise exception 'An absent output file was registered';
  exception when foreign_key_violation then null;
  end;
  insert into storage.objects(bucket_id,name,metadata) values ('cms-media',job.output_path,'{"mimetype":"image/webp","size":180}'),
    ('cms-media',job.preview_path,'{"mimetype":"image/webp","size":90}');
  perform public.cms_finish_media_upload(upload,lease,180,1200,800,90,800,533);
  select * into record from public.gallery where media_path = job.output_path;
  if record.media_type <> 'image' or record.publication_status <> 'draft' or record.thumbnail_path <> job.preview_path or record.slug is null then
    raise exception 'Incorrect gallery draft from upload';
  end if;
  if (select state from public.media_uploads where id = upload) <> 'complete' or public.cms_cancel_media_upload(upload) then
    raise exception 'A committed upload remained cancellable';
  end if;
  if exists(select 1 from public.portfolio_items(p_search => 'QA DEV007 Look')) then
    raise exception 'Public query exposed draft to an administrator';
  end if;
  perform public.cms_save('gallery',jsonb_build_object('publication_status','published','category_id',linked_category,
    'service_id',service,'artist_id',artist,'is_featured',true,'display_order',9),record.id,record.updated_at);
  begin
    perform public.cms_remove_media(job.preview_path);
    raise exception 'A shared thumbnail was deletable';
  exception when sqlstate '23001' or foreign_key_violation then null;
  end;

  insert into storage.objects(bucket_id,name,metadata) values ('cms-media',video_path,'{"mimetype":"video/mp4","size":250}');
  perform public.cms_register_media(video_path,'QA video','QA video label','video/mp4',250);
  video := public.cms_save('gallery',jsonb_build_object('title','QA Video','media_path',video_path,'alt_text','QA video label','display_order',2));
  select * into record from public.gallery where id = video;
  begin
    perform public.cms_save('gallery','{"publication_status":"published"}',video,record.updated_at);
    raise exception 'Video was published without a thumbnail';
  exception when check_violation then null;
  end;
  perform public.cms_save('gallery',jsonb_build_object('publication_status','published','thumbnail_path',job.preview_path),video,record.updated_at);
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007002',true);
set local role authenticated;
do $$
begin
  if exists(select 1 from public.media_uploads where id='00000000-0000-4000-8000-000000007003')
    or public.cms_cancel_media_upload('00000000-0000-4000-8000-000000007003') then
    raise exception 'Another administrator could access the upload ticket';
  end if;
end;
$$;
reset role;

set local role anon;
do $$
begin
  if not exists (select 1 from public.portfolio_items(p_search => 'service search phrase',p_category => 'gallery-glass-skin',p_limit => 1)
    where title='QA DEV007 Look' and width=1200 and thumb_width=800 and service_bookable and artist_slug='qa-dev007-artist') then
    raise exception 'Published result is missing from public search';
  end if;
  if (select title from public.portfolio_items(p_limit=>1)) <> 'QA Video'
    or (select title from public.portfolio_items(p_limit=>1,p_offset=>1)) <> 'QA DEV007 Look' then
    raise exception 'Portfolio paging was not in display order';
  end if;
  if not exists (select 1 from storage.objects where bucket_id='cms-media' and name like '%7003.webp')
    or exists (select 1 from storage.objects where bucket_id='cms-media-incoming') then
    raise exception 'Storage publication scope is incorrect';
  end if;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007001',true);
set local role authenticated;
do $$
declare item public.gallery%rowtype; category uuid;
begin
  select * into item from public.gallery where title='QA DEV007 Look';
  perform public.cms_transition('gallery',item.id,item.updated_at,'archive');
  select * into item from public.gallery where title='QA Video';
  perform public.cms_transition('gallery',item.id,item.updated_at,'archive');
  if exists (select 1 from public.portfolio_items(p_search=>'QA DEV007 Look')) then
    raise exception 'Public query exposed archived media';
  end if;
  select * into item from public.gallery where title='QA DEV007 Look';
  perform public.cms_transition('gallery',item.id,item.updated_at,'restore');
  if (select publication_status from public.gallery where id = item.id) <> 'draft' then
    raise exception 'Restore bypassed draft state';
  end if;
end;
$$;
reset role;

set local role anon;
do $$
begin
  if exists (select 1 from public.portfolio_items(p_search=>'QA DEV007 Look'))
    or exists (select 1 from storage.objects where bucket_id='cms-media' and name like '%7003.webp') then
    raise exception 'Restored drafts retained public access';
  end if;
end;
$$;
reset role;
update public.media_uploads set expires_at = now() - interval '1 minute' where id = '00000000-0000-4000-8000-000000007003';
set local role authenticated;
do $$
declare job public.media_uploads%rowtype;
begin
  select * into job from public.media_uploads where id = '00000000-0000-4000-8000-000000007003';
  if public.cms_mark_media_upload_clean(job.id) then raise exception 'Cleanup cleared a ticket with a staged file'; end if;
  delete from storage.objects where bucket_id = 'cms-media-incoming' and name = job.source_path;
  if not public.cms_mark_media_upload_clean(job.id) or not exists(select 1 from public.media_assets where path = job.output_path) then
    raise exception 'Cleanup did not reconcile the staged file while preserving the registered asset';
  end if;
end;
$$;
reset role;
rollback;
