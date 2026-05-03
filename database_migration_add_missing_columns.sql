-- Database Migration: Add Missing Columns
-- Execute these commands in your Supabase SQL Editor to add missing columns

-- Add phi_hop (box fee) to hoa_don_ban table
ALTER TABLE hoa_don_ban 
ADD COLUMN IF NOT EXISTS phi_hop NUMERIC(15, 2) DEFAULT 0;

-- Add phi_van_chuyen (shipping fee) to hoa_don_ban table
ALTER TABLE hoa_don_ban 
ADD COLUMN IF NOT EXISTS phi_van_chuyen NUMERIC(15, 2) DEFAULT 0;

-- Add phi_van_chuyen_tong (total shipping) to chi_phi_quang_cao table
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS phi_van_chuyen_tong NUMERIC(15, 2) DEFAULT 0;

-- Add phi_hop_don_vi (box fee per order) to chi_phi_quang_cao table
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS phi_hop_don_vi NUMERIC(15, 2) DEFAULT 0;

-- Add ghi_chu_ngay (daily note) to chi_phi_quang_cao table
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS ghi_chu_ngay TEXT;

-- Add trang_thai (status) to san_pham table
ALTER TABLE san_pham 
ADD COLUMN IF NOT EXISTS trang_thai VARCHAR(20) DEFAULT 'dang_ban' 
CHECK (trang_thai IN ('dang_ban', 'ngung_ban'));
