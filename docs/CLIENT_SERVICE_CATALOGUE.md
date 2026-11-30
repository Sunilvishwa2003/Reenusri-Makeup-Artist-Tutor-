# Client service catalogue

`supabase/seed.sql` imports 31 service drafts from the catalogue transcription in the DEV-006 brief. Each entry keeps its original title and screenshot location in the private source table. Each service has a unique slug. Re-running the seed checks the stable import keys and preserves administrator edits, including archived entries.

Screenshot 3 begins with two repeats from screenshot 2. The seed excludes those carryovers and retains the three separately numbered Ultra HD entries at positions 3–5. Similar entries elsewhere remain separate. All records start as drafts. Rows marked **Confirm title** require the full display title and explicit confirmation before publication.

| Record | Screenshot / position | Original title | Display title | Slug | Review |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 / 1 | Brides dairies | Bridal Diaries | `bridal-diaries` | Review for publication |
| 2 | 1 / 2 | Glam look | Glam Look | `glam-look` | Review for publication |
| 3 | 1 / 3 | Glossy look | Glossy Look | `glossy-look` | Review for publication |
| 4 | 1 / 4 | Glossy look REENSMAEO... | Glossy Look REENSMAEO… | `glossy-look-catalogue-04` | Confirm title |
| 5 | 1 / 5 | Premium glass skin look | Premium Glass Skin Look | `premium-glass-skin-look` | Review for publication |
| 6 | 2 / 1 | Premium Glass's kin look | Premium Glass Skin Look | `premium-glass-skin-look-06` | Confirm title |
| 7 | 2 / 2 | Glassskin makeup ultraHD | Glass Skin Makeup Ultra HD | `glass-skin-makeup-ultra-hd` | Review for publication |
| 8 | 2 / 3 | DEWY FINISH MAKEUP LO... | Dewy Finish Makeup Lo… | `dewy-finish-makeup-08` | Confirm title |
| 9 | 2 / 4 | ULTRA HD PREMIUM LOOK | Ultra HD Premium Look | `ultra-hd-premium-look` | Review for publication |
| 10 | 2 / 5 | GLASS SKIN MAKEUP | Glass Skin Makeup | `glass-skin-makeup` | Review for publication |
| 11 | 3 / 3 | ULTRA HD MAKEUP | Ultra HD Makeup | `ultra-hd-makeup-11` | Review for publication |
| 12 | 3 / 4 | ULTRA HD MAKEUP | Ultra HD Makeup | `ultra-hd-makeup-12` | Review for publication |
| 13 | 3 / 5 | Ultra Hd makeup | Ultra HD Makeup | `ultra-hd-makeup-13` | Review for publication |
| 14 | 4 / 1 | SOFT GLAM LOOK | Soft Glam Look | `soft-glam-look` | Review for publication |
| 15 | 4 / 2 | Traditional divine dewy fini... | Traditional Divine Dewy Fini… | `traditional-divine-dewy-15` | Confirm title |
| 16 | 4 / 3 | GLASSSKIN MAKEUP | Glass Skin Makeup | `glass-skin-makeup-16` | Review for publication |
| 17 | 4 / 4 | Ultra HD makeup look(lon... | Ultra HD Makeup Look (Lon… | `ultra-hd-makeup-look-17` | Confirm title |
| 18 | 4 / 5 | Glassskinlook | Glass Skin Look | `glass-skin-look-18` | Review for publication |
| 19 | 4 / 6 | Dewy finish look | Dewy Finish Look | `dewy-finish-look` | Review for publication |
| 20 | 5 / 1 | Retro vintage look | Retro Vintage Look | `retro-vintage-look` | Review for publication |
| 21 | 5 / 2 | Bride dairies | Bridal Diaries | `bridal-diaries-21` | Review for publication |
| 22 | 5 / 3 | Glass skin look | Glass Skin Look | `glass-skin-look-22` | Review for publication |
| 23 | 5 / 4 | Church wedding look | Church Wedding Look | `church-wedding-look` | Review for publication |
| 24 | 5 / 5 | Glassskin look | Glass Skin Look | `glass-skin-look-24` | Review for publication |
| 25 | 5 / 6 | HD PREMIUM LOOK | HD Premium Look | `hd-premium-look` | Review for publication |
| 26 | 6 / 1 | Telugu bridal look | Telugu Bridal Look | `telugu-bridal-look` | Review for publication |
| 27 | 6 / 2 | christian look .. transfer pr... | Christian Look … Transfer Pr… | `christian-look-27` | Confirm title |
| 28 | 6 / 3 | Muslim look HD LOOK AD... | Muslim Look HD Look Ad… | `muslim-hd-look-28` | Confirm title |
| 29 | 6 / 4 | Dusky skin HD LOOK | Dusky Skin HD Look | `dusky-skin-hd-look` | Review for publication |
| 30 | 6 / 5 | Reception look actress jue... | Reception Look Actress Jue… | `reception-look-30` | Confirm title |
| 31 | 6 / 6 | Waterproof & transfer pro... | Waterproof & Transfer Pro… | `waterproof-transfer-31` | Confirm title |

The proposed categories are editable. The brief identified possible inclusions without assigning them to individual screenshots. Prices, durations, descriptions, inclusions, images and booking availability are pending confirmation. Text-only records can be published after review. Request the approved originals for any photographs and videos. See [Supabase setup](SUPABASE_SETUP.md) for the import command.
