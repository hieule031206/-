import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const PaymentSchema = z.object({
  amount: z.number().positive(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const receiptId = Number(id);
  if (!Number.isFinite(receiptId)) {
    return NextResponse.json(
      { message: "ID phiếu nhập không hợp lệ." },
      { status: 400 },
    );
  }

  const sb = supabaseAdmin();
  const { data: receipt, error: recErr } = await sb
    .from("phieu_nhap")
    .select(
      "id, ngay_tao, tong_tien, so_tien_da_thanh_toan, trang_thai, id_nha_cung_cap",
    )
    .eq("id", receiptId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();

  if (recErr || !receipt) {
    return NextResponse.json(
      { message: "Không tìm thấy phiếu nhập." },
      { status: 404 },
    );
  }

  const { data: supplier } = await sb
    .from("nha_cung_cap")
    .select("ten_nha_cung_cap, ten")
    .eq("id", receipt.id_nha_cung_cap)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();

  const { data: items, error: itemErr } = await sb
    .from("chi_tiet_nhap")
    .select("id_san_pham, so_luong, gia_nhap, san_pham:san_pham(ten_sp)")
    .eq("id_phieu_nhap", receiptId)
    .eq("tai_khoan_id", session.accountId);
  if (itemErr)
    return NextResponse.json({ message: itemErr.message }, { status: 500 });

  const total = Number(receipt.tong_tien ?? 0);
  const paid = Number(receipt.so_tien_da_thanh_toan ?? 0);

  return NextResponse.json({
    id: receipt.id,
    date: receipt.ngay_tao,
    supplierName:
      supplier?.ten_nha_cung_cap ??
      supplier?.ten ??
      `NCC#${receipt.id_nha_cung_cap}`,
    totalAmount: total,
    amountPaid: paid,
    debtAmount: Math.max(total - paid, 0),
    status: receipt.trang_thai,
    items: (items ?? []).map((row: any) => {
      const qty = Number(row.so_luong ?? 0);
      const unitPrice = Number(row.gia_nhap ?? 0);
      return {
        productId: row.id_san_pham,
        productName: row.san_pham?.ten_sp ?? `SP#${row.id_san_pham}`,
        quantity: qty,
        unitPrice,
        subtotal: qty * unitPrice,
      };
    }),
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const receiptId = Number(id);
  if (!Number.isFinite(receiptId)) {
    return NextResponse.json(
      { message: "ID phiếu nhập không hợp lệ." },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = PaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Số tiền thanh toán không hợp lệ." },
      { status: 400 },
    );
  }

  const sb = supabaseAdmin();
  const { data: po, error: poErr } = await sb
    .from("phieu_nhap")
    .select("id, tong_tien, so_tien_da_thanh_toan")
    .eq("id", receiptId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (poErr || !po) {
    return NextResponse.json(
      { message: "Không tìm thấy phiếu nhập." },
      { status: 404 },
    );
  }

  const total = Number(po.tong_tien ?? 0);
  const paid = Number(po.so_tien_da_thanh_toan ?? 0);
  const nextPaid = Math.min(total, paid + parsed.data.amount);
  const debt = Math.max(total - nextPaid, 0);
  const status = debt === 0 ? "da_thanh_toan" : "cong_no";

  const { error: upErr } = await sb
    .from("phieu_nhap")
    .update({
      so_tien_da_thanh_toan: nextPaid,
      trang_thai: status,
    })
    .eq("id", receiptId)
    .eq("tai_khoan_id", session.accountId);
  if (upErr)
    return NextResponse.json({ message: upErr.message }, { status: 500 });

  return NextResponse.json({
    id: receiptId,
    tong_tien: total,
    da_thanh_toan: nextPaid,
    cong_no: debt,
    trang_thai: status,
  });
}
