import { NextResponse } from "next/server";

import { getSession } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(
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

  const { data: invoice, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("id, trang_thai")
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (invErr || !invoice) {
    return NextResponse.json({ message: "Không tìm thấy hóa đơn." }, { status: 404 });
  }
  if (invoice.trang_thai === "da_huy") {
    return NextResponse.json({ ok: true });
  }

  const { data: details, error: dtErr } = await sb
    .from("chi_tiet_hoa_don")
    .select("id_san_pham, so_luong, don_vi_ban")
    .eq("id_hoa_don", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (dtErr) return NextResponse.json({ message: dtErr.message }, { status: 500 });

  // Restore stock based on sold unit:
  // If unit is "Hộp" we need conversion ratio to base, otherwise 1.
  for (const d of details ?? []) {
    let multiplier = 1;
    if (String(d.don_vi_ban).toLowerCase() === "hộp" || String(d.don_vi_ban).toLowerCase() === "hop") {
      const { data: conv } = await sb
        .from("quy_doi_don_vi")
        .select("ty_le_quy_doi")
        .eq("id_san_pham", d.id_san_pham)
        .eq("tai_khoan_id", session.accountId)
        .maybeSingle();
      multiplier = Number(conv?.ty_le_quy_doi ?? 1) || 1;
    }

    const qtyInBase = Number(d.so_luong) * multiplier;

    const { data: stock } = await sb
      .from("ton_kho")
      .select("so_luong")
      .eq("id_san_pham", d.id_san_pham)
      .eq("tai_khoan_id", session.accountId)
      .maybeSingle();
    const nextStock = Number(stock?.so_luong ?? 0) + qtyInBase;
    const { error: upErr } = await sb
      .from("ton_kho")
      .update({ so_luong: nextStock })
      .eq("id_san_pham", d.id_san_pham)
      .eq("tai_khoan_id", session.accountId);
    if (upErr) return NextResponse.json({ message: upErr.message }, { status: 500 });

    const { error: ledErr } = await sb.from("lich_su_kho").insert({
      id_san_pham: d.id_san_pham,
      loai_bien_dong: "hoan_tra",
      so_luong: qtyInBase,
      id_tham_chieu: invoiceId,
      tai_khoan_id: session.accountId,
    });
    if (ledErr) return NextResponse.json({ message: ledErr.message }, { status: 500 });
  }

  const { error: stErr } = await sb
    .from("hoa_don_ban")
    .update({ trang_thai: "da_huy" })
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (stErr) return NextResponse.json({ message: stErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

