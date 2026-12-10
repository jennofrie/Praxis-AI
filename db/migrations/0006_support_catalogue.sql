-- 0006 · Starter NDIS support item catalogue for therapy supports
-- (Capacity Building: Improved Daily Living).
--
-- IMPORTANT: these codes and price limits were seeded from the 2025–26 NDIS Pricing
-- Arrangements and Price Limits as understood at build time. Remote and very remote
-- limits use the standard +40% / +50% loadings. Each org gets an editable copy.
-- Practices must verify every item against the current published Pricing Arrangements
-- before claiming. Praxis computes billing lines; it does not submit claims.

insert into support_item_catalogue (code, name, discipline, category, unit, price_limit_national_cents, price_limit_remote_cents, price_limit_very_remote_cents, effective_from, source_note) values
  ('15_043_0128_1_3', 'Assessment, Recommendation, Therapy or Training – Psychology', 'psychology', 'CB_DAILY_ACTIVITY', 'H', 22257, 31160, 33386, '2025-07-01', 'Seeded 2025–26 price limit; verify against current NDIS Pricing Arrangements.'),
  ('15_056_0128_1_3', 'Assessment, Recommendation, Therapy or Training – Occupational Therapy', 'occupational_therapy', 'CB_DAILY_ACTIVITY', 'H', 19399, 27159, 29099, '2025-07-01', 'Seeded 2025–26 price limit; verify against current NDIS Pricing Arrangements.'),
  ('15_055_0128_1_3', 'Assessment, Recommendation, Therapy or Training – Physiotherapy', 'physiotherapy', 'CB_DAILY_ACTIVITY', 'H', 16699, 23379, 25049, '2025-07-01', 'Seeded 2025–26 price limit; verify against current NDIS Pricing Arrangements.'),
  ('15_622_0128_1_3', 'Assessment, Recommendation, Therapy or Training – Speech Pathology', 'speech_pathology', 'CB_DAILY_ACTIVITY', 'H', 19399, 27159, 29099, '2025-07-01', 'Seeded 2025–26 price limit; verify against current NDIS Pricing Arrangements.'),
  ('15_610_0128_1_3', 'Assessment, Recommendation, Therapy or Training – Other Therapy', 'other', 'CB_DAILY_ACTIVITY', 'H', 19399, 27159, 29099, '2025-07-01', 'Seeded 2025–26 price limit; verify against current NDIS Pricing Arrangements.');
