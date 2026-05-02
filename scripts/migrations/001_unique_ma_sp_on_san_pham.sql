-- Enforce unique product code (SKU) on san_pham.ma_sp
-- Run this against your Postgres/Supabase database after deduplicating any existing duplicate ma_sp values.
--
-- 1) Optional: list duplicates before cleanup
-- SELECT ma_sp, COUNT(*) FROM san_pham GROUP BY ma_sp HAVING COUNT(*) > 1;
--
-- 2) Add constraint (fails if duplicates remain)
ALTER TABLE san_pham
  ADD CONSTRAINT san_pham_ma_sp_unique UNIQUE (ma_sp);
