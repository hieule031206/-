-- Bảng lưu phí hộp theo ngày (không chia kênh)
CREATE TABLE IF NOT EXISTS phi_hop_ngay (
    id SERIAL PRIMARY KEY,
    ngay DATE NOT NULL,
    phi_mot_hop NUMERIC DEFAULT 0,
    tai_khoan_id INTEGER REFERENCES tai_khoan(id) ON DELETE CASCADE,
    UNIQUE(ngay, tai_khoan_id)
);
