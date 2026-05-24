import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/server";

const CreateInvoiceSchema = z.object({
  customerName: z.string().trim().min(1),
  customerPhone: z.string().trim().min(1),
  channelId: z.number().int(),
  discount: z.number().nonnegative().default(0),
  packagingFee: z.number().nonnegative().default(0),
  amountPaid: z.number().nonnegative().default(0),
  items: z
    .array(
      z.object({
        productId: z.number().int(),
        unit: z.string(),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative(),
        conversionMultiplier: z.number().positive().default(1),
      }),
    )
    .min(1),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();
  const url = new URL(req.url);
  const monthParam = url.searchParams.get("month"); // YYYY-MM
  const allParam = url.searchParams.get("all");

  let query = sb
    .from("hoa_don_ban")
    .select(
      "id, ngay_tao, trang_thai, tien_hang, giam_gia, phi_san, phi_san_thuc_te, phi_hop, tong_thanh_toan, loi_nhuan_rong, so_tien_da_thanh_toan, id_kenh, id_khach_hang, id_nguoi_tao, khach_hang:khach_hang(ten_khach_hang), kenh:kenh_ban_hang(ten_kenh)",
    )
    .eq("tai_khoan_id", session.accountId)
    .order("ngay_tao", { ascending: false });

  if (!allParam) {
    const m = monthParam ?? new Date().toISOString().slice(0, 7);
    const [y, mo] = m.split("-").map(Number);
    const nextMo = mo === 12 ? 1 : mo + 1;
    const nextY = mo === 12 ? y + 1 : y;
    const from = `${y}-${String(mo).padStart(2, "0")}-01`;
    const to = `${nextY}-${String(nextMo).padStart(2, "0")}-01`;
    query = query.gte("ngay_tao", from).lt("ngay_tao", to);
  }

  const { data, error } = await query;
  if (error)
    return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreateInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Dữ liệu hóa đơn không hợp lệ." },
      { status: 400 },
    );
  }

  const sb = supabaseAdmin();
  const payload = parsed.data;

  // Load channel fee
  const { data: channel, error: chErr } = await sb
    .from("kenh_ban_hang")
    .select("id, phan_tram_phi")
    .eq("id", payload.channelId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (chErr || !channel) {
    return NextResponse.json(
      { message: "Kênh bán không hợp lệ." },
      { status: 400 },
    );
  }

  const productIds = payload.items.map((i) => i.productId);

  const { data: products, error: prodErr } = await sb
    .from("san_pham")
    .select("id, gia_von_binh_quan")
    .in("id", productIds)
    .eq("tai_khoan_id", session.accountId);
  if (prodErr)
    return NextResponse.json({ message: prodErr.message }, { status: 500 });

  const { data: stocks, error: stockErr } = await sb
    .from("ton_kho")
    .select("id_san_pham, so_luong")
    .in("id_san_pham", productIds)
    .eq("tai_khoan_id", session.accountId);
  if (stockErr)
    return NextResponse.json({ message: stockErr.message }, { status: 500 });

  const { data: conversions, error: convBatchErr } = await sb
    .from("quy_doi_don_vi")
    .select("id_san_pham, ty_le_quy_doi")
    .in("id_san_pham", productIds)
    .eq("tai_khoan_id", session.accountId);
  if (convBatchErr)
    return NextResponse.json(
      { message: convBatchErr.message },
      { status: 500 },
    );

  const convMap = new Map<number, number>(
    (conversions ?? []).map((c) => [
      Number(c.id_san_pham),
      Number(c.ty_le_quy_doi ?? 1),
    ]),
  );
  const stockMap = new Map<number, number>(
    (stocks ?? []).map((s) => [Number(s.id_san_pham), Number(s.so_luong ?? 0)]),
  );
  const productMap = new Map((products ?? []).map((p) => [Number(p.id), p]));

  // Calculate totals and validate stock
  let tienHang = 0;
  let loiNhuanRong = 0;

  const details = [];
  for (const i of payload.items) {
    const product = productMap.get(i.productId);
    const multiplier = convMap.get(i.productId) ?? 1;

    const currentStock = stockMap.get(i.productId) ?? 0;
    const qtyInBase = i.unit === "Hộp" ? i.quantity * multiplier : i.quantity;
    // unitPrice is already the price for the sold unit (piece or box), no need to multiply again
    // Price = BasePrice × ConversionRate is handled by the POS before sending
    const lineTotal = i.unitPrice * i.quantity;
    const giaVonLucBan = Number(product?.gia_von_binh_quan ?? 0);

    if (currentStock < qtyInBase) {
      return NextResponse.json(
        { message: `Không đủ tồn kho cho sản phẩm ID=${i.productId}.` },
        { status: 400 },
      );
    }

    tienHang += lineTotal;
    // Profit calculation: (Revenue - COGS)
    // Channel fee is deducted from total payment, so profit will be calculated after fee deduction
    loiNhuanRong += lineTotal - giaVonLucBan * qtyInBase;

    details.push({
      id_san_pham: i.productId,
      don_vi_ban: i.unit,
      so_luong: i.quantity,
      gia_ban: i.unitPrice,
      gia_von_luc_ban: giaVonLucBan,
      qtyInBase,
    });
  }
  const giamGiaHoaDon = Number(payload.discount ?? 0);
  loiNhuanRong = loiNhuanRong - giamGiaHoaDon;

  const giamGia = Math.min(payload.discount, tienHang);
  const phiSan = Math.round(
    ((tienHang - giamGia) * Number(channel.phan_tram_phi || 0)) / 100,
  );
  const phiHop = Number(payload.packagingFee || 0);
  // Customer pays: tienHang - giamGia + phiHop - phiSan
  // Bỏ đoạn trừ phiSan đi, khách chỉ được trừ giảm giá và cộng phí hộp thôi
  const tongThanhToan = Math.max(tienHang - giamGia + phiHop, 0);

  // Recalculate profit after channel fee and packaging fee deduction
  loiNhuanRong -= phiSan + phiHop;

  // Customer upsert by required phone
  const phone = payload.customerPhone.trim();
  let customerId: number | null = null;
  const { data: existing } = await sb
    .from("khach_hang")
    .select("id")
    .eq("so_dien_thoai", phone)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (existing?.id) {
    customerId = existing.id;
  } else {
    const { data: created, error: cusErr } = await sb
      .from("khach_hang")
      .insert({
        so_dien_thoai: phone,
        ten_khach_hang: payload.customerName.trim(),
        dia_chi: null,
        tai_khoan_id: session.accountId,
      })
      .select("id")
      .single();
    if (cusErr)
      return NextResponse.json({ message: cusErr.message }, { status: 500 });
    customerId = created.id;
  }

  const amountPaid = Math.min(Number(payload.amountPaid || 0), tongThanhToan);
  const debtAmount = Math.max(tongThanhToan - amountPaid, 0);
  const invoiceStatus = debtAmount === 0 ? "da_thanh_toan" : "cong_no";

  // Create invoice header
  const { data: invoice, error: invErr } = await sb
    .from("hoa_don_ban")
    .insert({
      id_khach_hang: customerId,
      id_kenh: payload.channelId,
      trang_thai: invoiceStatus,
      tien_hang: tienHang,
      giam_gia: giamGia,
      tong_thanh_toan: tongThanhToan,
      phi_san: phiSan,
      phi_san_thuc_te: Number(channel.phan_tram_phi || 0),
      phi_hop: phiHop,
      loi_nhuan_rong: loiNhuanRong,
      so_tien_da_thanh_toan: amountPaid,
      id_nguoi_tao: session.accountId,
      tai_khoan_id: session.accountId,
    })
    .select("id")
    .single();

  if (invErr || !invoice) {
    return NextResponse.json(
      { message: invErr?.message || "Tạo hóa đơn thất bại." },
      { status: 500 },
    );
  }

  // Insert invoice details
  const { error: detailErr } = await sb.from("chi_tiet_hoa_don").insert(
    details.map((d) => ({
      id_hoa_don: invoice.id,
      id_san_pham: d.id_san_pham,
      don_vi_ban: d.don_vi_ban,
      so_luong: d.so_luong,
      gia_ban: d.gia_ban,
      gia_von_luc_ban: d.gia_von_luc_ban,
      tai_khoan_id: session.accountId,
    })),
  );
  if (detailErr)
    return NextResponse.json({ message: detailErr.message }, { status: 500 });

  // Update stock + ledger
  for (const d of details) {
    const nextStock = (stockMap.get(d.id_san_pham) ?? 0) - d.qtyInBase;
    const { error: upErr } = await sb
      .from("ton_kho")
      .update({ so_luong: nextStock })
      .eq("id_san_pham", d.id_san_pham)
      .eq("tai_khoan_id", session.accountId);
    if (upErr)
      return NextResponse.json({ message: upErr.message }, { status: 500 });

    const { error: ledErr } = await sb.from("lich_su_kho").insert({
      id_san_pham: d.id_san_pham,
      loai_bien_dong: "xuat",
      so_luong: d.qtyInBase,
      id_tham_chieu: invoice.id,
      tai_khoan_id: session.accountId,
    });
    if (ledErr)
      return NextResponse.json({ message: ledErr.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: invoice.id,
      tong_thanh_toan: tongThanhToan,
      loi_nhuan_rong: loiNhuanRong,
      da_thanh_toan: amountPaid,
      cong_no: debtAmount,
      trang_thai: invoiceStatus,
    },
    { status: 201 },
  );
}
