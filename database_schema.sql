-- 1. Bảng gốc: Tài khoản người dùng
CREATE TABLE IF NOT EXISTS tai_khoan (
    id SERIAL PRIMARY KEY,
    ten_dang_nhap VARCHAR NOT NULL UNIQUE,
    mat_khau VARCHAR NOT NULL,
    ho_ten VARCHAR NOT NULL,
    trang_thai VARCHAR DEFAULT 'active',
    ngay_tao TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Nhóm Sản phẩm và Kho
CREATE TABLE IF NOT EXISTS san_pham (
    id SERIAL PRIMARY KEY,
    ma_sp VARCHAR NOT NULL,
    ten_sp VARCHAR NOT NULL,
    anh_sp TEXT,
    don_vi_goc VARCHAR NOT NULL,
    gia_von_binh_quan NUMERIC DEFAULT 0,
    trang_thai VARCHAR DEFAULT 'dang_ban',
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ton_kho (
    id_san_pham INTEGER PRIMARY KEY REFERENCES san_pham(id) ON DELETE CASCADE,
    so_luong NUMERIC DEFAULT 0,
    ton_toi_thieu NUMERIC DEFAULT 0,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quy_doi_don_vi (
    id SERIAL PRIMARY KEY,
    id_san_pham INTEGER REFERENCES san_pham(id) ON DELETE CASCADE,
    ten_don_vi VARCHAR NOT NULL,
    ty_le_quy_doi NUMERIC NOT NULL,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS lich_su_kho (
    id SERIAL PRIMARY KEY,
    id_san_pham INTEGER REFERENCES san_pham(id) ON DELETE CASCADE,
    loai_bien_dong VARCHAR NOT NULL, -- 'nhap', 'xuat', 'kiem_kho'
    so_luong NUMERIC NOT NULL,
    id_tham_chieu INTEGER, -- ID của hóa đơn hoặc phiếu nhập
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

-- 3. Nhóm Phân loại (Tags)
CREATE TABLE IF NOT EXISTS tags (
    id SERIAL PRIMARY KEY,
    ten_tag VARCHAR NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS san_pham_tags (
    id_san_pham INTEGER REFERENCES san_pham(id) ON DELETE CASCADE,
    id_tag INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE,
    PRIMARY KEY (id_san_pham, id_tag)
);

-- 4. Nhóm Đối tác và Kênh bán hàng
CREATE TABLE IF NOT EXISTS nha_cung_cap (
    id SERIAL PRIMARY KEY,
    ten_nha_cung_cap VARCHAR NOT NULL,
    so_dien_thoai VARCHAR,
    dia_chi TEXT,
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS khach_hang (
    id SERIAL PRIMARY KEY,
    so_dien_thoai VARCHAR NOT NULL,
    ten_khach_hang VARCHAR NOT NULL,
    dia_chi TEXT,
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS kenh_ban_hang (
    id SERIAL PRIMARY KEY,
    ten_kenh VARCHAR NOT NULL,
    phan_tram_phi NUMERIC DEFAULT 0,
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bang_gia_kenh (
    id SERIAL PRIMARY KEY,
    id_san_pham INTEGER REFERENCES san_pham(id) ON DELETE CASCADE,
    id_kenh INTEGER REFERENCES kenh_ban_hang(id) ON DELETE CASCADE,
    gia_ban NUMERIC NOT NULL,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

-- 5. Nhóm Giao dịch (Hóa đơn & Nhập hàng)
CREATE TABLE IF NOT EXISTS hoa_don_ban (
    id SERIAL PRIMARY KEY,
    id_khach_hang INTEGER REFERENCES khach_hang(id),
    id_kenh INTEGER REFERENCES kenh_ban_hang(id),
    id_nguoi_tao INTEGER REFERENCES tai_khoan(id),
    trang_thai VARCHAR DEFAULT 'hoan_thanh',
    tien_hang NUMERIC NOT NULL,
    giam_gia NUMERIC DEFAULT 0,
    tong_thanh_toan NUMERIC NOT NULL,
    phi_san NUMERIC DEFAULT 0,
    loi_nhuan_rong NUMERIC NOT NULL,
    so_tien_da_thanh_toan BIGINT DEFAULT 0,
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    phi_van_chuyen NUMERIC DEFAULT 0,
    phi_hop NUMERIC DEFAULT 0,
    phi_san_thuc_te NUMERIC DEFAULT 0,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chi_tiet_hoa_don (
    id SERIAL PRIMARY KEY,
    id_hoa_don INTEGER REFERENCES hoa_don_ban(id) ON DELETE CASCADE,
    id_san_pham INTEGER REFERENCES san_pham(id),
    don_vi_ban VARCHAR NOT NULL,
    so_luong NUMERIC NOT NULL,
    gia_ban NUMERIC NOT NULL,
    gia_von_luc_ban NUMERIC NOT NULL,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS phieu_nhap (
    id SERIAL PRIMARY KEY,
    id_nha_cung_cap INTEGER REFERENCES nha_cung_cap(id),
    tong_tien NUMERIC NOT NULL,
    so_tien_da_thanh_toan BIGINT DEFAULT 0,
    trang_thai TEXT DEFAULT 'hoan_thanh',
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chi_tiet_nhap (
    id SERIAL PRIMARY KEY,
    id_phieu_nhap INTEGER REFERENCES phieu_nhap(id) ON DELETE CASCADE,
    id_san_pham INTEGER REFERENCES san_pham(id),
    so_luong NUMERIC NOT NULL,
    gia_nhap NUMERIC NOT NULL,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

-- 6. Chi phí và Cài đặt
CREATE TABLE IF NOT EXISTS chi_phi_quang_cao (
    id SERIAL PRIMARY KEY,
    id_kenh INTEGER REFERENCES kenh_ban_hang(id),
    ngay_chi_phi DATE NOT NULL,
    so_tien NUMERIC DEFAULT 0,
    ghi_chu TEXT,
    ngay_tao TIMESTAMPTZ DEFAULT NOW(),
    phi_van_chuyen_tong NUMERIC DEFAULT 0,
    ghi_chu_ngay TEXT,
    phi_hop_don_vi NUMERIC DEFAULT 0,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cai_dat_he_thong (
    id SERIAL PRIMARY KEY,
    nguong_thue NUMERIC DEFAULT 0,
    phan_tram_thue NUMERIC DEFAULT 0,
    ngay_cap_nhat TIMESTAMPTZ DEFAULT NOW(),
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE
);
-- Update hoa_don_ban default
ALTER TABLE hoa_don_ban ALTER COLUMN trang_thai SET DEFAULT 'da_thanh_toan';

-- Update phieu_nhap default  
ALTER TABLE phieu_nhap ALTER COLUMN trang_thai SET DEFAULT 'da_thanh_toan';

-- Update tai_khoan default
ALTER TABLE tai_khoan ALTER COLUMN trang_thai SET DEFAULT 'hoat_dong';
ALTER TABLE tai_khoan ADD COLUMN IF NOT EXISTS vai_tro VARCHAR DEFAULT 'user';