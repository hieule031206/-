import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) {
    return NextResponse.json(
      { message: "ID hóa đơn không hợp lệ." },
      { status: 400 },
    );
  }

  const sb = supabaseAdmin();

  const { data: invoice, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("id, trang_thai, loi_nhuan_rong")
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (invErr || !invoice) {
    return NextResponse.json(
      { message: "Không tìm thấy hóa đơn." },
      { status: 404 },
    );
  }
  if (invoice.trang_thai === "da_huy") {
    return NextResponse.json({ ok: true });
  }

  const { data: details, error: dtErr } = await sb
    .from("chi_tiet_hoa_don")
    .select("id_san_pham, so_luong, don_vi_ban")
    .eq("id_hoa_don", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (dtErr)
    return NextResponse.json({ message: dtErr.message }, { status: 500 });

  const detailList = details ?? [];
  const cancelProductIds = detailList.map((d) => d.id_san_pham);

  const [convRes, stockRes] = await Promise.all([
    cancelProductIds.length > 0
      ? sb
          .from("quy_doi_don_vi")
          .select("id_san_pham, ty_le_quy_doi")
          .in("id_san_pham", cancelProductIds)
          .eq("tai_khoan_id", session.accountId)
      : Promise.resolve({ data: [], error: null }),
    cancelProductIds.length > 0
      ? sb
          .from("ton_kho")
          .select("id_san_pham, so_luong")
          .in("id_san_pham", cancelProductIds)
          .eq("tai_khoan_id", session.accountId)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (convRes.error)
    return NextResponse.json(
      { message: convRes.error.message },
      { status: 500 },
    );
  if (stockRes.error)
    return NextResponse.json(
      { message: stockRes.error.message },
      { status: 500 },
    );

  const cancelConvMap = new Map<number, number>(
    (convRes.data ?? []).map((c) => [
      Number(c.id_san_pham),
      Number(c.ty_le_quy_doi ?? 1),
    ]),
  );
  const cancelStockMap = new Map<number, number>(
    (stockRes.data ?? []).map((s) => [
      Number(s.id_san_pham),
      Number(s.so_luong ?? 0),
    ]),
  );

  // Restore stock based on sold unit:
  for (const d of detailList) {
    const unit = String(d.don_vi_ban).toLowerCase();
    const multiplier =
      unit === "hộp" || unit === "hop"
        ? (cancelConvMap.get(Number(d.id_san_pham)) ?? 1)
        : 1;
    const qtyInBase = Number(d.so_luong) * multiplier;
    const nextStock =
      (cancelStockMap.get(Number(d.id_san_pham)) ?? 0) + qtyInBase;
    const { error: upErr } = await sb
      .from("ton_kho")
      .update({ so_luong: nextStock })
      .eq("id_san_pham", d.id_san_pham)
      .eq("tai_khoan_id", session.accountId);
    if (upErr)
      return NextResponse.json({ message: upErr.message }, { status: 500 });

    const { error: ledErr } = await sb.from("lich_su_kho").insert({
      id_san_pham: d.id_san_pham,
      loai_bien_dong: "hoan_tra",
      so_luong: qtyInBase,
      id_tham_chieu: invoiceId,
      tai_khoan_id: session.accountId,
    });
    if (ledErr)
      return NextResponse.json({ message: ledErr.message }, { status: 500 });
  }

  const { error: stErr } = await sb
    .from("hoa_don_ban")
    .update({ trang_thai: "da_huy", loi_nhuan_rong: 0 })
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (stErr)
    return NextResponse.json({ message: stErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
