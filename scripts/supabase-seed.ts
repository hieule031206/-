import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });
dotenv.config();

type ChannelSeed = { ten_kenh: string; phan_tram_phi: number };
type ProductSeed = {
  ma_sp: string;
  ten_sp: string;
  anh_sp: string | null;
  don_vi_goc: string;
  gia_von_binh_quan: number;
  trang_thai: string;
  ton: number;
  ton_toi_thieu: number;
  quy_doi?: { ten_don_vi: string; ty_le_quy_doi: number };
  gia_kenh: Record<string, number>;
};

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");

  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { count: productCount, error: countErr } = await sb
    .from("san_pham")
    .select("id", { count: "exact", head: true });

  if (countErr) throw new Error(countErr.message);
  if ((productCount ?? 0) > 0) {
    // Skip seed: san_pham already has data
    return;
  }

  const channels: ChannelSeed[] = [
    { ten_kenh: "Cửa hàng", phan_tram_phi: 0 },
    { ten_kenh: "Shopee", phan_tram_phi: 12.5 },
    { ten_kenh: "Tiktok", phan_tram_phi: 10 },
    { ten_kenh: "Facebook", phan_tram_phi: 0 },
  ];

  // best-effort insert (ignore duplicates)
  const { error: chErr } = await sb
    .from("kenh_ban_hang")
    .insert(channels as any);
  if (chErr) {
    // Seed channels warning logged to server
  }

  const { data: chRows, error: chGetErr } = await sb
    .from("kenh_ban_hang")
    .select("id, ten_kenh, phan_tram_phi");
  if (chGetErr) throw new Error(chGetErr.message);

  const channelIdByName = new Map<string, number>(
    (chRows ?? []).map((c: any) => [String(c.ten_kenh), Number(c.id)]),
  );

  const products: ProductSeed[] = [
    {
      ma_sp: "BK-001",
      ten_sp: "Máy khoan Bosch GSB 550",
      anh_sp: null,
      don_vi_goc: "Cái",
      gia_von_binh_quan: 950000,
      trang_thai: "dang_ban",
      ton: 8,
      ton_toi_thieu: 3,
      gia_kenh: {
        "Cửa hàng": 1290000,
        Shopee: 1230000,
        Tiktok: 1245000,
        Facebook: 1260000,
      },
    },
    {
      ma_sp: "KD-002",
      ten_sp: "Kìm điện C-Mart 8 inch",
      anh_sp: null,
      don_vi_goc: "Cái",
      gia_von_binh_quan: 90000,
      trang_thai: "dang_ban",
      ton: 15,
      ton_toi_thieu: 5,
      gia_kenh: {
        "Cửa hàng": 145000,
        Shopee: 139000,
        Tiktok: 141000,
        Facebook: 142000,
      },
    },
    {
      ma_sp: "DN-003",
      ten_sp: "Đinh 5 phân",
      anh_sp: null,
      don_vi_goc: "Cái",
      gia_von_binh_quan: 38000,
      trang_thai: "dang_ban",
      ton: 72,
      ton_toi_thieu: 24,
      quy_doi: { ten_don_vi: "Hộp", ty_le_quy_doi: 24 },
      gia_kenh: {
        "Cửa hàng": 55000,
        Shopee: 52000,
        Tiktok: 53000,
        Facebook: 54000,
      },
    },
  ];

  for (const p of products) {
    const { data: created, error: pErr } = await sb
      .from("san_pham")
      .insert({
        ma_sp: p.ma_sp,
        ten_sp: p.ten_sp,
        anh_sp: p.anh_sp,
        don_vi_goc: p.don_vi_goc,
        gia_von_binh_quan: p.gia_von_binh_quan,
        trang_thai: p.trang_thai,
      } as any)
      .select("id")
      .single();
    if (pErr) throw new Error(pErr.message);

    const productId = Number((created as any).id);

    const { error: stockErr } = await sb.from("ton_kho").insert({
      id_san_pham: productId,
      so_luong: p.ton,
      ton_toi_thieu: p.ton_toi_thieu,
    } as any);
    if (stockErr) throw new Error(stockErr.message);

    if (p.quy_doi) {
      const { error: convErr } = await sb.from("quy_doi_don_vi").insert({
        id_san_pham: productId,
        ten_don_vi: p.quy_doi.ten_don_vi,
        ty_le_quy_doi: p.quy_doi.ty_le_quy_doi,
      } as any);
      if (convErr) throw new Error(convErr.message);
    }

    for (const [chName, gia] of Object.entries(p.gia_kenh)) {
      const chId = channelIdByName.get(chName);
      if (!chId) continue;
      const { error: priceErr } = await sb.from("bang_gia_kenh").insert({
        id_san_pham: productId,
        id_kenh: chId,
        gia_ban: gia,
      } as any);
      if (priceErr) throw new Error(priceErr.message);
    }
  }

  // Minimal account (plaintext password supported by login API)
  const { error: accErr } = await sb.from("tai_khoan").insert({
    ten_dang_nhap: "admin",
    mat_khau: "123456",
    ho_ten: "Quản trị",
    vai_tro: "admin",
    trang_thai: "hoat_dong",
  } as any);
  if (accErr) {
    // Seed account warning logged to server
  }

  // Seed completed
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
