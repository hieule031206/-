-- Data Migration: Sync phi_san_thuc_te for existing orders
-- This script fills the new phi_san_thuc_te column with current channel rates
-- for existing orders that don't have a saved rate yet.
-- This ensures historical profit calculations remain consistent.

UPDATE hoa_don_ban h
SET phi_san_thuc_te = k.phan_tram_phi
FROM kenh_ban_hang k
WHERE h.id_kenh = k.id
  AND (h.phi_san_thuc_te IS NULL OR h.phi_san_thuc_te = 0);
