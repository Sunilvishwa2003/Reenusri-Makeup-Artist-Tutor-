import sharp from "sharp";

export async function seedCatalogue({ db, stored, adminId }) {
  const photo = await sharp({ create: { width: 900, height: 640, channels: 3, background: "#9a7469" } }).webp().toBuffer();
  const path = adminId + "/00000000-0000-4000-8000-000000011011.webp";
  await db.query("insert into media_assets(path,title,alt_text,mime_type,size_bytes,width,height) values ($1,'QA cover','Synthetic colour panel','image/webp',$2,900,640)", [path, photo.length]);
  await db.query("insert into storage.objects(bucket_id,name,metadata) values ('cms-media',$1,$2)", [path, { mimetype: "image/webp", size: photo.length }]);
  stored.set("cms-media/" + path, { bytes: photo, type: "image/webp" });
  const service = (await db.query(`
    insert into services(title,slug,publication_status,is_bookable,is_featured,duration_minutes,cover_path,short_description,description)
    values ('QA Studio Makeup','qa-studio-makeup','published',true,true,60,$1,'Synthetic makeup listing','Synthetic makeup detail')
    returning id`, [path])).rows[0].id;
  const artist = (await db.query("insert into artists(title,slug,publication_status) values ('QA Artist','qa-artist','published') returning id")).rows[0].id;
  await db.query("insert into artist_services(artist_id,service_id) values ($1,$2)", [artist, service]);
  const course = (await db.query(`
    insert into courses(title,slug,publication_status,is_featured,level,training_mode,short_description,description,accepts_enquiries,image_path)
    values ('QA Studio Course','qa-studio-course','published',true,'beginner','offline','Synthetic course listing','Synthetic course detail',true,$1)
    returning id`, [path])).rows[0].id;
  await db.query("insert into course_artists(course_id,artist_id,is_primary) values ($1,$2,true)", [course, artist]);
  await db.query("insert into course_batches(course_id,title,start_date,end_date,admission_status,publication_status,capacity) values($1,'QA Cohort',current_date+30,current_date+32,'open','published',4)", [course]);
  const lesson = (await db.query("insert into course_modules(course_id,title,publication_status) values($1,'QA Lesson','published') returning id", [course])).rows[0].id;
  await db.query("insert into course_topics(module_id,title) values($1,'QA Topic')", [lesson]);
  await db.query(`
    insert into gallery(title,media_path,alt_text,course_id,service_id,category_id,is_featured,publication_status)
    values ('QA Approved Photo',$1,'Synthetic editorial colour panel',$2,$3,
    (select id from categories where slug='gallery-bridal'), true, 'published')`, [path, course, service]);
  await db.exec(`
    insert into services(title,slug,is_bookable) values('QA Hidden Service','qa-hidden-service',true);
    insert into courses(title,slug,training_mode) values('QA Hidden Course','qa-hidden-course','offline');
    update site_settings set customer_privacy_notice='Synthetic privacy wording for local testing';
  `);
}
