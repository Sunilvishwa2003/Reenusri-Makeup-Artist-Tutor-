-- Local catalogue seed. Use production/catalogue.sql for the reviewed draft import.
begin;
select pg_advisory_xact_lock(60620261127);

insert into public.categories (id, slug, title, kind, display_order, publication_status)
select id::uuid, slug, title, kind, display_order,
  case current_setting('reenusri.catalogue_initialization', true) when 'production' then 'draft' else 'published' end
from (values
  ('a6060000-0000-4000-8000-000000000001', 'bridal', 'Bridal Makeup', 'service', 10),
  ('a6060000-0000-4000-8000-000000000002', 'glass-skin', 'Glass Skin Makeup', 'service', 20),
  ('a6060000-0000-4000-8000-000000000003', 'hd', 'HD and Ultra HD Makeup', 'service', 30),
  ('a6060000-0000-4000-8000-000000000004', 'glam', 'Glam Makeup', 'service', 40),
  ('a6060000-0000-4000-8000-000000000005', 'glossy', 'Glossy Makeup', 'service', 50),
  ('a6060000-0000-4000-8000-000000000006', 'dewy', 'Dewy Finish Makeup', 'service', 60),
  ('a6060000-0000-4000-8000-000000000007', 'traditional', 'Traditional Bridal Makeup', 'service', 70),
  ('a6060000-0000-4000-8000-000000000008', 'reception', 'Reception Makeup', 'service', 80),
  ('a6060000-0000-4000-8000-000000000009', 'vintage', 'Vintage Makeup', 'service', 90),
  ('a6060000-0000-4000-8000-000000000010', 'special', 'Special Occasion Makeup', 'service', 100),
  ('a6060000-0000-4000-8000-000000000011', 'gallery-bridal', 'Bridal', 'gallery', 110),
  ('a6060000-0000-4000-8000-000000000012', 'gallery-glass-skin', 'Glass Skin', 'gallery', 120),
  ('a6060000-0000-4000-8000-000000000013', 'gallery-ultra-hd', 'Ultra HD', 'gallery', 130),
  ('a6060000-0000-4000-8000-000000000014', 'gallery-glam', 'Glam', 'gallery', 140),
  ('a6060000-0000-4000-8000-000000000015', 'gallery-traditional', 'Traditional', 'gallery', 150),
  ('a6060000-0000-4000-8000-000000000016', 'gallery-reception', 'Reception', 'gallery', 160),
  ('a6060000-0000-4000-8000-000000000017', 'gallery-makeup-training', 'Makeup Training', 'gallery', 170),
  ('a6060000-0000-4000-8000-000000000018', 'gallery-behind-the-scenes', 'Behind the Scenes', 'gallery', 180)
) as catalogue_categories(id, slug, title, kind, display_order)
on conflict do nothing;

insert into public.artists (id, title, slug, is_featured)
  values ('a6060000-0000-4000-8000-000000000100', 'Reenusri', 'reenusri', true)
  on conflict do nothing;

do $$
declare item record; category uuid; saved_service uuid;
begin
  for item in
    select * from (values
      (1, 'Brides dairies', 'Bridal Diaries', 'bridal-diaries', 'bridal', 'a6060000-0000-4000-8000-000000000001', 1, 1, false),
      (2, 'Glam look', 'Glam Look', 'glam-look', 'glam', 'a6060000-0000-4000-8000-000000000004', 1, 2, false),
      (3, 'Glossy look', 'Glossy Look', 'glossy-look', 'glossy', 'a6060000-0000-4000-8000-000000000005', 1, 3, false),
      (4, 'Glossy look REENSMAEO...', 'Glossy Look REENSMAEO…', 'glossy-look-catalogue-04', 'glossy', 'a6060000-0000-4000-8000-000000000005', 1, 4, true),
      (5, 'Premium glass skin look', 'Premium Glass Skin Look', 'premium-glass-skin-look', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 1, 5, false),
      (6, 'Premium Glass''s kin look', 'Premium Glass Skin Look', 'premium-glass-skin-look-06', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 2, 1, true),
      (7, 'Glassskin makeup ultraHD', 'Glass Skin Makeup Ultra HD', 'glass-skin-makeup-ultra-hd', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 2, 2, false),
      (8, 'DEWY FINISH MAKEUP LO...', 'Dewy Finish Makeup Lo…', 'dewy-finish-makeup-08', 'dewy', 'a6060000-0000-4000-8000-000000000006', 2, 3, true),
      (9, 'ULTRA HD PREMIUM LOOK', 'Ultra HD Premium Look', 'ultra-hd-premium-look', 'hd', 'a6060000-0000-4000-8000-000000000003', 2, 4, false),
      (10, 'GLASS SKIN MAKEUP', 'Glass Skin Makeup', 'glass-skin-makeup', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 2, 5, false),
      (11, 'ULTRA HD MAKEUP', 'Ultra HD Makeup', 'ultra-hd-makeup-11', 'hd', 'a6060000-0000-4000-8000-000000000003', 3, 3, false),
      (12, 'ULTRA HD MAKEUP', 'Ultra HD Makeup', 'ultra-hd-makeup-12', 'hd', 'a6060000-0000-4000-8000-000000000003', 3, 4, false),
      (13, 'Ultra Hd makeup', 'Ultra HD Makeup', 'ultra-hd-makeup-13', 'hd', 'a6060000-0000-4000-8000-000000000003', 3, 5, false),
      (14, 'SOFT GLAM LOOK', 'Soft Glam Look', 'soft-glam-look', 'glam', 'a6060000-0000-4000-8000-000000000004', 4, 1, false),
      (15, 'Traditional divine dewy fini...', 'Traditional Divine Dewy Fini…', 'traditional-divine-dewy-15', 'traditional', 'a6060000-0000-4000-8000-000000000007', 4, 2, true),
      (16, 'GLASSSKIN MAKEUP', 'Glass Skin Makeup', 'glass-skin-makeup-16', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 4, 3, false),
      (17, 'Ultra HD makeup look(lon...', 'Ultra HD Makeup Look (Lon…', 'ultra-hd-makeup-look-17', 'hd', 'a6060000-0000-4000-8000-000000000003', 4, 4, true),
      (18, 'Glassskinlook', 'Glass Skin Look', 'glass-skin-look-18', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 4, 5, false),
      (19, 'Dewy finish look', 'Dewy Finish Look', 'dewy-finish-look', 'dewy', 'a6060000-0000-4000-8000-000000000006', 4, 6, false),
      (20, 'Retro vintage look', 'Retro Vintage Look', 'retro-vintage-look', 'vintage', 'a6060000-0000-4000-8000-000000000009', 5, 1, false),
      (21, 'Bride dairies', 'Bridal Diaries', 'bridal-diaries-21', 'bridal', 'a6060000-0000-4000-8000-000000000001', 5, 2, false),
      (22, 'Glass skin look', 'Glass Skin Look', 'glass-skin-look-22', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 5, 3, false),
      (23, 'Church wedding look', 'Church Wedding Look', 'church-wedding-look', 'traditional', 'a6060000-0000-4000-8000-000000000007', 5, 4, false),
      (24, 'Glassskin look', 'Glass Skin Look', 'glass-skin-look-24', 'glass-skin', 'a6060000-0000-4000-8000-000000000002', 5, 5, false),
      (25, 'HD PREMIUM LOOK', 'HD Premium Look', 'hd-premium-look', 'hd', 'a6060000-0000-4000-8000-000000000003', 5, 6, false),
      (26, 'Telugu bridal look', 'Telugu Bridal Look', 'telugu-bridal-look', 'traditional', 'a6060000-0000-4000-8000-000000000007', 6, 1, false),
      (27, 'christian look .. transfer pr...', 'Christian Look … Transfer Pr…', 'christian-look-27', 'traditional', 'a6060000-0000-4000-8000-000000000007', 6, 2, true),
      (28, 'Muslim look HD LOOK AD...', 'Muslim Look HD Look Ad…', 'muslim-hd-look-28', 'traditional', 'a6060000-0000-4000-8000-000000000007', 6, 3, true),
      (29, 'Dusky skin HD LOOK', 'Dusky Skin HD Look', 'dusky-skin-hd-look', 'hd', 'a6060000-0000-4000-8000-000000000003', 6, 4, false),
      (30, 'Reception look actress jue...', 'Reception Look Actress Jue…', 'reception-look-30', 'reception', 'a6060000-0000-4000-8000-000000000008', 6, 5, true),
      (31, 'Waterproof & transfer pro...', 'Waterproof & Transfer Pro…', 'waterproof-transfer-31', 'special', 'a6060000-0000-4000-8000-000000000010', 6, 6, true)
    ) as items(number, original, title, slug, category_slug, category_uuid, screenshot, position, needs_review)
  loop
    if exists (select 1 from public.service_catalogue_sources where catalogue_key = 'whatsapp-' || item.number) then
      continue;
    end if;
    select id into category from public.categories
      where kind = 'service' and (id = item.category_uuid::uuid or slug = item.category_slug)
      order by (id = item.category_uuid::uuid) desc limit 1;
    insert into public.services (title, slug, category_id, display_order)
      values (item.title, item.slug, category, item.number * 10)
      returning id into saved_service;
    insert into public.service_catalogue_sources
      (service_id, catalogue_key, source_title, screenshot_number, screenshot_position, needs_title_review)
      values (saved_service, 'whatsapp-' || item.number, item.original, item.screenshot, item.position, item.needs_review);
  end loop;
end;
$$;

commit;
