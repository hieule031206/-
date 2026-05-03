-- Add phi_san_thuc_te column to hoa_don_ban table to store channel fee rate at order creation time
-- This ensures historical data is protected when channel fees are changed

ALTER TABLE hoa_don_ban 
ADD COLUMN IF NOT EXISTS phi_san_thuc_te NUMERIC DEFAULT 0;
