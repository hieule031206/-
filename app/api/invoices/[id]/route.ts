import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const PaymentSchema = z.object({
  amount: z.number().positive(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) {
    return NextResponse.json({ message: "ID hóa đơn không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();

  const { data: invoice, error: invoiceErr } = await sb
    .from("hoa_don_ban")
    .select(
      "id, ngay_tao, tong_thanh_toan, so_tien_da_thanh_toan, trang_thai, id_khach_hang, khach_hang:khach_hang(ten_khach_hang)"
    )
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (invoiceErr || !invoice) {
    return NextResponse.json({ message: "Không tìm thấy hóa đơn." }, { status: 404 });
  }

  const { data: items, error: itemErr } = await sb
    .from("chi_tiet_hoa_don")
    .select("id_san_pham, so_luong, gia_ban, don_vi_ban, san_pham:san_pham(ten_sp)")
    .eq("id_hoa_don", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (itemErr) return NextResponse.json({ message: itemErr.message }, { status: 500 });

  // Fetch conversion information for all products
  const productIds = (items ?? []).map((item) => item.id_san_pham);
  const { data: conversions, error: convErr } = await sb
    .from("quy_doi_don_vi")
    .select("id_san_pham, ty_le_quy_doi")
    .in("id_san_pham", productIds.length > 0 ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (convErr) return NextResponse.json({ message: convErr.message }, { status: 500 });

  const conversionMap = new Map<number, number>(
    (conversions ?? []).map((c) => [Number(c.id_san_pham), Number(c.ty_le_quy_doi ?? 1)])
  );

  return NextResponse.json({
    id: invoice.id,
    date: invoice.ngay_tao,
    status: invoice.trang_thai,
    customerName: (invoice.khach_hang as any)?.ten_khach_hang ?? (invoice.id_khach_hang ? String(invoice.id_khach_hang) : "-"),
    totalAmount: Number(invoice.tong_thanh_toan ?? 0),
    amountPaid: Number(invoice.so_tien_da_thanh_toan ?? 0),
    debtAmount: Math.max(
      Number(invoice.tong_thanh_toan ?? 0) - Number(invoice.so_tien_da_thanh_toan ?? 0),
      0
    ),
    items: (items ?? []).map((item) => {
      const quantity = Number(item.so_luong ?? 0);
      const unitPrice = Number(item.gia_ban ?? 0);
      const saleUnit = String(item.don_vi_ban ?? "").trim() || "Cái";
      // gia_ban in database is already the price for the sold unit, no need to multiply
      return {
        productId: item.id_san_pham,
        productName: (item.san_pham as any)?.ten_sp ?? `SP#${item.id_san_pham}`,
        quantity,
        saleUnit,
        unitPrice,
        subtotal: quantity * unitPrice,
      };
    }),
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) {
    return NextResponse.json({ message: "ID hóa đơn không hợp lệ." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = PaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Số tiền thanh toán không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { data: invoice, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("id, tong_thanh_toan, so_tien_da_thanh_toan")
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (invErr || !invoice) {
    return NextResponse.json({ message: "Không tìm thấy hóa đơn." }, { status: 404 });
  }

  const total = Number(invoice.tong_thanh_toan ?? 0);
  const paid = Number(invoice.so_tien_da_thanh_toan ?? 0);
  const nextPaid = Math.min(total, paid + parsed.data.amount);
  const debt = Math.max(total - nextPaid, 0);
  const status = debt === 0 ? "da_thanh_toan" : "cong_no";

  const { error: upErr } = await sb
    .from("hoa_don_ban")
    .update({
      so_tien_da_thanh_toan: nextPaid,
      trang_thai: status,
    })
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (upErr) return NextResponse.json({ message: upErr.message }, { status: 500 });

  return NextResponse.json({
    id: invoiceId,
    tong_thanh_toan: total,
    da_thanh_toan: nextPaid,
    cong_no: debt,
    trang_thai: status,
  });
}
