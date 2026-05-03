import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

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
    .eq("tai_khoan_id", session.accountId)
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
