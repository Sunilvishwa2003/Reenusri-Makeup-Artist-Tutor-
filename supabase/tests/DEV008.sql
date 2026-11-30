-- Run against an isolated, migrated database. All changes roll back.
begin;

insert into auth.users(id) values ('00000000-0000-4000-8000-000000008001');
insert into public.admin_profiles(id,display_name) values ('00000000-0000-4000-8000-000000008001','QA Academy Administrator');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000008001',true);
set local role authenticated;
do $$
declare course uuid; other uuid; teacher uuid; hidden_teacher uuid; batch uuid; hidden_batch uuid; version uuid; saved uuid;
  course_time timestamptz; batch_time timestamptz; syllabus_id uuid; topic_id uuid;
begin
  teacher := public.cms_save('artists','{"title":"QA Visible Instructor","slug":"qa-dev008-teacher","publication_status":"published"}');
  hidden_teacher := public.cms_save('artists','{"title":"QA Hidden Instructor","slug":"qa-dev008-hidden-teacher"}');
  course := public.cms_save('courses',jsonb_build_object('title','QA Academy Course','slug','qa-dev008',
    'publication_status','published','accepts_enquiries',true,'level','beginner','training_mode','hybrid',
    'duration_value',2,'duration_unit','days','price_type','from','price_inr',1300,'_primary_artist_id',teacher),
    p_artist_ids => array[hidden_teacher,teacher]);
  other := public.cms_save('courses','{"title":"QA Draft Course","slug":"qa-dev008-draft","accepts_enquiries":true}');

  if not exists (select 1 from public.course_artists where course_id = course and artist_id = teacher and is_primary) then
    raise exception 'Primary instructor is not assigned';
  end if;
  select updated_at into course_time from public.courses where id = course;
  begin
    perform public.cms_save('courses',jsonb_build_object('_primary_artist_id',gen_random_uuid(),'title','QA invalid primary'),
      course,course_time);
    raise exception 'An unassigned instructor became primary';
  exception when check_violation then null; end;
  begin
    perform public.cms_save('courses','{"level":"QA invalid level"}',course,course_time);
    raise exception 'An unsupported course level was accepted';
  exception when check_violation then null; end;

  select syllabus_version into version from public.courses where id = course;
  saved := public.cms_save_course_syllabus(course,version,
    '[{"title":"QA Approved Module","publication_status":"published","topics":[{"title":"QA First"},{"title":"QA Second"}]},
      {"title":"QA Private Module","publication_status":"draft","topics":[{"title":"QA Private Topic"}]}]');
  begin
    perform public.cms_save_course_syllabus(course,version,'[]');
    raise exception 'A stale syllabus save was accepted';
  exception when serialization_failure then null; end;
  select id into syllabus_id from public.course_modules where course_id = course and title = 'QA Approved Module';
  select id into topic_id from public.course_topics where module_id = syllabus_id and title = 'QA Second';
  perform public.cms_save_course_syllabus(course,saved,jsonb_build_array(
    jsonb_build_object('id',syllabus_id,'title','QA Revised Module','publication_status','published','topics',jsonb_build_array(
      jsonb_build_object('id',topic_id,'title','QA Moved Topic'),jsonb_build_object('title','QA New Topic'))),
    jsonb_build_object('title','QA Hidden Module','publication_status','draft','topics',jsonb_build_array(jsonb_build_object('title','QA Hidden Topic')))));
  if (select display_order from public.course_topics where id = topic_id) <> 0
    or exists(select 1 from public.course_topics where module_id = syllabus_id and title = 'QA First')
    or exists(select 1 from public.course_modules where course_id = course and title = 'QA Private Module') then
    raise exception 'Topics or modules were not reordered and removed atomically';
  end if;

  begin
    perform public.cms_save('course_batches',jsonb_build_object('course_id',course,'title','QA Invalid Batch',
      'start_date',current_date+8,'end_date',current_date+7));
    raise exception 'Invalid batch dates were accepted';
  exception when check_violation then null; end;
  batch := public.cms_save('course_batches',jsonb_build_object('course_id',course,'title','QA Open Batch',
    'capacity',1,'admission_status','open','publication_status','published','start_date',current_date+7));
  hidden_batch := public.cms_save('course_batches',jsonb_build_object('course_id',other,'title','QA Private Batch',
    'capacity',2,'admission_status','open','publication_status','published','start_date',current_date+6));
  select updated_at into batch_time from public.course_batches where id = batch;
  perform public.cms_save('course_batches','{"schedule":"QA revised schedule"}',batch,batch_time);
  if not exists(select 1 from public.public_course_batches(array[course],1,1) where available_seats = 1 and can_enquire
       and schedule = 'QA revised schedule') or exists(select 1 from public.public_course_batches(array[other],1,1) where id = hidden_batch) then
    raise exception 'Public seat summary or parent visibility was wrong';
  end if;
  perform set_config('qa.course',course::text,true);
  perform set_config('qa.batch',batch::text,true);
  perform set_config('qa.hidden_batch',hidden_batch::text,true);
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$
declare first_ref text; second_ref text; request uuid := gen_random_uuid(); active_batch uuid := current_setting('qa.batch')::uuid;
begin
  if exists(select 1 from public.courses where slug='qa-dev008-draft')
    or exists(select 1 from public.course_modules where title='QA Hidden Module')
    or exists(select 1 from public.course_topics where title='QA Hidden Topic')
    or exists(select 1 from public.artists where slug='qa-dev008-hidden-teacher') then
    raise exception 'Anonymous views included unpublished content';
  end if;
  begin perform count(*) from public.enquiries; raise exception 'Enquiries were publicly accessible'; exception when insufficient_privilege then null; end;
  begin perform count(*) from public.course_admissions; raise exception 'Admissions were publicly accessible'; exception when insufficient_privilege then null; end;
  begin
    perform public.cms_save_course_syllabus(current_setting('qa.course')::uuid,gen_random_uuid(),'[]');
    raise exception 'Anonymous syllabus editing was accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.cms_update_course_enquiry(gen_random_uuid(),now(),'admission_confirmed');
    raise exception 'Anonymous admissions editing was accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.submit_course_enquiry(gen_random_uuid(),'qa-dev008','QA No Consent','9899990001');
    raise exception 'Missing consent was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_course_enquiry(gen_random_uuid(),'qa-dev008-draft','QA Draft','9899990001',p_consent=>true);
    raise exception 'A draft course accepted an enquiry';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_course_enquiry(gen_random_uuid(),'qa-dev008','QA Wrong Batch','9899990001',
      p_batch=>current_setting('qa.hidden_batch')::uuid,p_consent=>true);
    raise exception 'An unrelated batch was accepted';
  exception when invalid_parameter_value then null; end;

  first_ref := public.submit_course_enquiry(request,'qa-dev008','QA First Student','9899990001',
    p_batch=>active_batch,p_experience=>'QA private experience',p_consent=>true);
  if first_ref !~ '^COURSE-[A-F0-9]{16}$' or first_ref is distinct from public.submit_course_enquiry(
    request,'qa-dev008','QA First Student','9899990001',p_batch=>active_batch,p_consent=>true) then
    raise exception 'Enquiry reference was missing or retries created a duplicate';
  end if;
  second_ref := public.submit_course_enquiry(gen_random_uuid(),'qa-dev008','QA Second Student','9899990002',
    p_batch=>active_batch,p_consent=>true);
  if first_ref = second_ref or (select available_seats from public.public_course_batches() where id = active_batch) <> 1 then
    raise exception 'An enquiry occupied a seat';
  end if;
  for n in 1..4 loop
    perform public.submit_course_enquiry(gen_random_uuid(),'qa-dev008','QA Rate Test','+9899990001',p_consent=>true);
  end loop;
  begin
    perform public.submit_course_enquiry(gen_random_uuid(),'qa-dev008','QA Rate Limit','9899990001',p_consent=>true);
    raise exception 'Expected per-phone throttling';
  exception when sqlstate 'P0429' then null; end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000008099',true);
set local role authenticated;
do $$
begin
  if exists(select 1 from public.enquiries where course_id=current_setting('qa.course')::uuid) then
    raise exception 'A signed-in user without administrator access could read student enquiries';
  end if;
  begin
    perform public.cms_update_course_enquiry(gen_random_uuid(),now(),'admission_confirmed');
    raise exception 'A signed-in user without administrator access could edit admissions';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000008001',true);
set local role authenticated;
do $$
declare first public.enquiries%rowtype; second public.enquiries%rowtype; cv timestamptz; chosen uuid := current_setting('qa.batch')::uuid;
begin
  select * into first from public.enquiries where customer_name='QA First Student';
  select * into second from public.enquiries where customer_name='QA Second Student';
  if first.privacy_consent_at is null or first.makeup_experience <> 'QA private experience' or first.reference is null then
    raise exception 'Student enquiry did not persist';
  end if;
  perform public.cms_update_course_enquiry(first.id,first.updated_at,'admission_confirmed','QA private note',chosen);
  begin
    perform public.cms_update_course_enquiry(second.id,second.updated_at,'admission_confirmed',null,chosen);
    raise exception 'Batch capacity was exceeded';
  exception when check_violation then null; end;
  if (select available_seats from public.public_course_batches() where id = chosen) <> 0
    or (select can_enquire from public.public_course_batches() where id = chosen) then raise exception 'Full batch still appeared open'; end if;
  select * into first from public.enquiries where id=first.id;
  perform public.cms_update_course_enquiry(first.id,first.updated_at,'closed','QA released the seat',chosen);
  perform public.cms_update_course_enquiry(second.id,second.updated_at,'admission_confirmed','QA filled the released seat',chosen);
  if (select count(*) from public.course_admissions where batch_id = chosen and cancelled_at is null) <> 1
    or (select count(*) from public.course_admissions where batch_id = chosen and cancelled_at is not null) <> 1 then
    raise exception 'Releasing a seat did not retain history';
  end if;
  select updated_at into cv from public.courses where id = current_setting('qa.course')::uuid;
  perform public.cms_transition('courses',current_setting('qa.course')::uuid,cv,'archive');
  if exists(select 1 from public.public_course_batches() where id = chosen) then raise exception 'Archived course batches remained public'; end if;
  select updated_at into cv from public.courses where id = current_setting('qa.course')::uuid;
  begin
    perform public.cms_transition('courses',current_setting('qa.course')::uuid,cv,'delete');
    raise exception 'Deleting the course lost historical admissions';
  exception when sqlstate '23001' or foreign_key_violation then null; end;
  perform public.cms_transition('courses',current_setting('qa.course')::uuid,cv,'restore');
  if not exists(select 1 from public.courses where id=current_setting('qa.course')::uuid and archived_at is null and publication_status='draft') then
    raise exception 'Course restore bypassed draft review';
  end if;
end;
$$;
reset role;
set constraints all immediate;
rollback;
