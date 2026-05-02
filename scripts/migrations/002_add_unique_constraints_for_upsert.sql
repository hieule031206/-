-- Add UNIQUE constraints for upsert operations
-- Run this against your Postgres/Supabase database

-- 1) Add UNIQUE constraint on quy_doi_don_vi.id_san_pham
-- This allows upsert with onConflict: "id_san_pham"
ALTER TABLE quy_doi_don_vi
  ADD CONSTRAINT quy_doi_don_vi_id_san_pham_unique UNIQUE (id_san_pham);

-- 2) Add composite UNIQUE constraint on bang_gia_kenh (id_san_pham, id_kenh)
-- This allows upsert with onConflict: "id_san_pham,id_kenh"
ALTER TABLE bang_gia_kenh
  ADD CONSTRAINT bang_gia_kenh_product_channel_unique UNIQUE (id_san_pham, id_kenh);

-- 3) Add UNIQUE constraint on ton_kho.id_san_pham
-- This allows upsert operations on ton_kho
ALTER TABLE ton_kho
  ADD CONSTRAINT ton_kho_id_san_pham_unique UNIQUE (id_san_pham);
