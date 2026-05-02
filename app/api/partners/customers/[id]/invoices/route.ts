import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isFinite(customerId)) {
    return NextResponse.json({ message: "ID khách hàng không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("hoa_don_ban")
    .select("id, ngay_tao, tong_thanh_toan, so_tien_da_thanh_toan, trang_thai")
    .eq("id_khach_hang", customerId)
    .order("ngay_tao", { ascending: false });

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json(
    (data ?? []).map((row) => ({
      id: row.id,
      date: row.ngay_tao,
      totalAmount: Number(row.tong_thanh_toan ?? 0),
      amountPaid: Number(row.so_tien_da_thanh_toan ?? 0),
      debtAmount: Math.max(
        Number(row.tong_thanh_toan ?? 0) - Number(row.so_tien_da_thanh_toan ?? 0),
        0
      ),
      status: row.trang_thai,
    }))
  );
}
