import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const sb = supabaseAdmin();

  const { data, error } = await sb
    .from("lich_su_kho")
    .select("id, ngay_tao, loai_bien_dong, so_luong, id_tham_chieu, id_san_pham, san_pham:san_pham(ten_sp)")
    .order("ngay_tao", { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}
