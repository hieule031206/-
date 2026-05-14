import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const CreatePoSchema = z.object({
  supplierId: z.number().int(),
  amountPaid: z.number().nonnegative().default(0),
  items: z
    .array(
      z.object({
        productId: z.number().int(),
        importQty: z.number().positive(),
        importPrice: z.number().nonnegative(),
      }),
    )
    .min(1),
});

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("phieu_nhap")
    .select(
      "id, id_nha_cung_cap, tong_tien, so_tien_da_thanh_toan, trang_thai, ngay_tao",
    )
    .eq("tai_khoan_id", session.accountId)
    .order("ngay_tao", { ascending: false })
    .limit(100);
  if (error)
    return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreatePoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Dữ liệu phiếu nhập không hợp lệ." },
      { status: 400 },
    );
  }

  const sb = supabaseAdmin();
  const payload = parsed.data;

  // Validate supplier exists
  const { data: supplier, error: supErr } = await sb
    .from("nha_cung_cap")
    .select("id")
    .eq("id", payload.supplierId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (supErr || !supplier) {
    return NextResponse.json(
      { message: "Nhà cung cấp không hợp lệ." },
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

  const { data: stocks, error: stErr } = await sb
    .from("ton_kho")
    .select("id_san_pham, so_luong, ton_toi_thieu")
    .in("id_san_pham", productIds)
    .eq("tai_khoan_id", session.accountId);
  if (stErr)
    return NextResponse.json({ message: stErr.message }, { status: 500 });

  const tongTien = payload.items.reduce(
    (sum, i) => sum + i.importQty * i.importPrice,
    0,
  );
  const soTienDaThanhToan = Math.min(Number(payload.amountPaid ?? 0), tongTien);
  const congNo = Math.max(tongTien - soTienDaThanhToan, 0);
  const trangThai = congNo === 0 ? "da_thanh_toan" : "cong_no";

  const { data: po, error: poErr } = await sb
    .from("phieu_nhap")
    .insert({
      id_nha_cung_cap: payload.supplierId,
      tong_tien: tongTien,
      so_tien_da_thanh_toan: soTienDaThanhToan,
      trang_thai: trangThai,
      tai_khoan_id: session.accountId,
    })
    .select("id")
    .single();
  if (poErr || !po)
    return NextResponse.json(
      { message: poErr?.message || "Tạo phiếu nhập thất bại." },
      { status: 500 },
    );

  // Insert details + update MAC/stock + ledger
  for (const item of payload.items) {
    const product = (products ?? []).find((p) => p.id === item.productId);
    const stock = (stocks ?? []).find((s) => s.id_san_pham === item.productId);
    const oldStock = Number(stock?.so_luong ?? 0);
    const oldMac = Number(product?.gia_von_binh_quan ?? 0);

    const newMac =
      oldStock + item.importQty === 0
        ? 0
        : Math.round(
            (oldStock * oldMac + item.importQty * item.importPrice) /
              (oldStock + item.importQty),
          );

    const { error: dtErr } = await sb.from("chi_tiet_nhap").insert({
      id_phieu_nhap: po.id,
      id_san_pham: item.productId,
      so_luong: item.importQty,
      gia_nhap: item.importPrice,
      tai_khoan_id: session.accountId,
    });
    if (dtErr)
      return NextResponse.json({ message: dtErr.message }, { status: 500 });

    const { error: spErr } = await sb
      .from("san_pham")
      .update({ gia_von_binh_quan: newMac })
      .eq("id", item.productId)
      .eq("tai_khoan_id", session.accountId);
    if (spErr)
      return NextResponse.json({ message: spErr.message }, { status: 500 });

    const nextStock = oldStock + item.importQty;
    const existingMinStock = Number(stock?.ton_toi_thieu ?? 5);
    const { error: upStockErr } = await sb.from("ton_kho").upsert({
      id_san_pham: item.productId,
      so_luong: nextStock,
      ton_toi_thieu: existingMinStock,
      tai_khoan_id: session.accountId,
    });
    if (upStockErr)
      return NextResponse.json(
        { message: upStockErr.message },
        { status: 500 },
      );

    const { error: ledErr } = await sb.from("lich_su_kho").insert({
      id_san_pham: item.productId,
      loai_bien_dong: "nhap",
      so_luong: item.importQty,
      id_tham_chieu: po.id,
      tai_khoan_id: session.accountId,
    });
    if (ledErr)
      return NextResponse.json({ message: ledErr.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      id: po.id,
      tong_tien: tongTien,
      da_thanh_toan: soTienDaThanhToan,
      cong_no: congNo,
      trang_thai: trangThai,
    },
    { status: 201 },
  );
}
