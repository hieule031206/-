-- Bảng lưu snapshot báo cáo sau mỗi lần chốt sổ tháng
CREATE TABLE IF NOT EXISTS bao_cao_chot_so (
    id SERIAL PRIMARY KEY,
    nam INTEGER NOT NULL,
    thang INTEGER NOT NULL,
    doanh_thu NUMERIC DEFAULT 0,
    loi_nhuan_gop NUMERIC DEFAULT 0,
    loi_nhuan_rong NUMERIC DEFAULT 0,
    phi_san NUMERIC DEFAULT 0,
    phi_quang_cao NUMERIC DEFAULT 0,
    phi_van_chuyen NUMERIC DEFAULT 0,
    phi_hop NUMERIC DEFAULT 0,
    tong_nhap_hang NUMERIC DEFAULT 0,
    so_don_hang INTEGER DEFAULT 0,
    so_don_huy INTEGER DEFAULT 0,
    cong_no_khach NUMERIC DEFAULT 0,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE,
    ngay_chot TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(nam, thang, tai_khoan_id)
);
