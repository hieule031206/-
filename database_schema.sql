
-- Database Schema for Inventory Management System
-- Single source of truth for database structure

CREATE TABLE cai_dat_he_thong (
    id SERIAL PRIMARY KEY,
    nguong_thue NUMERIC(15, 2) DEFAULT 3000000000.00,
    phan_tram_thue NUMERIC(5, 2) DEFAULT 1.50,
    ngay_cap_nhat TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE kenh_ban_hang (
    id SERIAL PRIMARY KEY,
    ten_kenh VARCHAR(50) NOT NULL,
    phan_tram_phi NUMERIC(5, 2) DEFAULT 0.00,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tai_khoan (
    id SERIAL PRIMARY KEY,
    ten_dang_nhap VARCHAR(50) UNIQUE NOT NULL,
    mat_khau VARCHAR(255) NOT NULL, -- Lưu ý: Khi code web, mật khẩu sẽ được mã hóa
    ho_ten VARCHAR(100) NOT NULL,
    trang_thai VARCHAR(20) DEFAULT 'hoat_dong' CHECK (trang_thai IN ('hoat_dong', 'khoa')),
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE khach_hang (
    id SERIAL PRIMARY KEY,
    so_dien_thoai VARCHAR(20) UNIQUE NOT NULL,
    ten_khach_hang VARCHAR(100) NOT NULL,
    dia_chi TEXT,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE nha_cung_cap (
    id SERIAL PRIMARY KEY,
    ten_nha_cung_cap VARCHAR(100) NOT NULL,
    so_dien_thoai VARCHAR(20),
    dia_chi TEXT,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE san_pham (
    id SERIAL PRIMARY KEY,
    ma_sp VARCHAR(50) UNIQUE NOT NULL,
    ten_sp VARCHAR(200) NOT NULL,
    anh_sp TEXT,
    don_vi_goc VARCHAR(20) NOT NULL,
    gia_von_binh_quan NUMERIC(15, 2) DEFAULT 0.00,
    trang_thai VARCHAR(20) DEFAULT 'dang_ban',
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE quy_doi_don_vi (
    id SERIAL PRIMARY KEY,
    id_san_pham INT REFERENCES san_pham(id),
    ten_don_vi VARCHAR(50) NOT NULL,
    ty_le_quy_doi NUMERIC(10, 2) NOT NULL,
    CONSTRAINT quy_doi_don_vi_id_san_pham_unique UNIQUE (id_san_pham)
);

CREATE TABLE bang_gia_kenh (
    id SERIAL PRIMARY KEY,
    id_san_pham INT REFERENCES san_pham(id),
    id_kenh INT REFERENCES kenh_ban_hang(id),
    gia_ban NUMERIC(15, 2) NOT NULL,
    CONSTRAINT bang_gia_kenh_product_channel_unique UNIQUE (id_san_pham, id_kenh)
);

CREATE TABLE ton_kho (
    id_san_pham INT PRIMARY KEY REFERENCES san_pham(id),
    so_luong NUMERIC(10, 2) DEFAULT 0.00,
    ton_toi_thieu NUMERIC(10, 2) DEFAULT 5.00
);

CREATE TABLE lich_su_kho (
    id SERIAL PRIMARY KEY,
    id_san_pham INT REFERENCES san_pham(id),
    loai_bien_dong VARCHAR(20) NOT NULL, -- 'nhap', 'xuat', 'dieu_chinh', 'hoan_tra'
    so_luong NUMERIC(10, 2) NOT NULL,
    id_tham_chieu INT,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE phieu_nhap (
    id SERIAL PRIMARY KEY,
    id_nha_cung_cap INT REFERENCES nha_cung_cap(id),
    tong_tien NUMERIC(15, 2) NOT NULL,
    so_tien_da_thanh_toan BIGINT DEFAULT 0,
    trang_thai TEXT DEFAULT 'da_thanh_toan',
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE chi_tiet_nhap (
    id SERIAL PRIMARY KEY,
    id_phieu_nhap INT REFERENCES phieu_nhap(id) ON DELETE CASCADE,
    id_san_pham INT REFERENCES san_pham(id),
    so_luong NUMERIC(10, 2) NOT NULL,
    gia_nhap NUMERIC(15, 2) NOT NULL
);

CREATE TABLE hoa_don_ban (
    id SERIAL PRIMARY KEY,
    id_khach_hang INT REFERENCES khach_hang(id),
    id_kenh INT REFERENCES kenh_ban_hang(id),
    id_nguoi_tao INT REFERENCES tai_khoan(id),
    trang_thai VARCHAR(20) DEFAULT 'thanh_cong',
    tien_hang NUMERIC(15, 2) NOT NULL,
    giam_gia NUMERIC(15, 2) DEFAULT 0.00,
    tong_thanh_toan NUMERIC(15, 2) NOT NULL,
    phi_san NUMERIC(15, 2) DEFAULT 0.00,
    loi_nhuan_rong NUMERIC(15, 2) NOT NULL,
    so_tien_da_thanh_toan BIGINT DEFAULT 0,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE chi_tiet_hoa_don (
    id SERIAL PRIMARY KEY,
    id_hoa_don INT REFERENCES hoa_don_ban(id) ON DELETE CASCADE,
    id_san_pham INT REFERENCES san_pham(id),
    don_vi_ban VARCHAR(50) NOT NULL,
    so_luong NUMERIC(10, 2) NOT NULL,
    gia_ban NUMERIC(15, 2) NOT NULL,
    gia_von_luc_ban NUMERIC(15, 2) NOT NULL
);

-- Initial Data
INSERT INTO cai_dat_he_thong (nguong_thue, phan_tram_thue) VALUES (3000000000, 1.5);
INSERT INTO kenh_ban_hang (ten_kenh, phan_tram_phi) VALUES ('Cua hang', 0), ('Facebook', 0), ('Shopee', 12.5), ('Tiktok', 10);
INSERT INTO tai_khoan (ten_dang_nhap, mat_khau, ho_ten) VALUES ('admin', '123456', 'Chủ cửa hàng');
-- 1. Tạo bảng lưu chi phí quảng cáo theo ngày và kênh
CREATE TABLE IF NOT EXISTS chi_phi_quang_cao (
    id SERIAL PRIMARY KEY,
    id_kenh INT REFERENCES kenh_ban_hang(id) ON DELETE CASCADE,
    ngay_chi_phi DATE NOT NULL,
    so_tien NUMERIC(15, 2) DEFAULT 0,
    ghi_chu TEXT,
    ngay_tao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(id_kenh, ngay_chi_phi) -- Đảm bảo mỗi kênh 1 ngày chỉ có 1 dòng phí
);

-- 2. Thêm cột phí vận chuyển vào bảng hóa đơn
ALTER TABLE hoa_don_ban 
ADD COLUMN IF NOT EXISTS phi_van_chuyen NUMERIC(15, 2) DEFAULT 0;

-- Thêm cột phí hộp vào bảng hóa đơn
ALTER TABLE hoa_don_ban 
ADD COLUMN IF NOT EXISTS phi_hop NUMERIC(15, 2) DEFAULT 0;

-- Thêm cột phí vận chuyển tổng vào bảng chi phí hàng ngày
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS phi_van_chuyen_tong NUMERIC(15, 2) DEFAULT 0;

-- (Tùy chọn) Thêm cột ghi chú để bạn nhớ ngày đó có vấn đề gì đặc biệt không
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS ghi_chu_ngay TEXT;

-- Thêm cột phí hộp đơn vị (box fee per order)
ALTER TABLE chi_phi_quang_cao 
ADD COLUMN IF NOT EXISTS phi_hop_don_vi NUMERIC(15, 2) DEFAULT 0;

-- Thêm cột trạng thái vào bảng sản phẩm
ALTER TABLE san_pham 
ADD COLUMN IF NOT EXISTS trang_thai VARCHAR(20) DEFAULT 'dang_ban' 
CHECK (trang_thai IN ('dang_ban', 'ngung_ban'));
-- 1. Tạo bảng danh mục Tag
CREATE TABLE tags (
    id SERIAL PRIMARY KEY,
    ten_tag VARCHAR(50) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Tạo bảng liên kết Sản phẩm và Tag
CREATE TABLE san_pham_tags (
    id_san_pham INTEGER REFERENCES san_pham(id) ON DELETE CASCADE,
    id_tag INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (id_san_pham, id_tag)
);

-- 3. Thêm dữ liệu mẫu (tùy chọn)
INSERT INTO tags (ten_tag) VALUES ('Đá mài'), ('Dụng cụ điện'), ('Vật tư'), ('Ốc vít');