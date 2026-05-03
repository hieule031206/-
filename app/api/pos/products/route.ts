import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { UNIT_BASE_VI, UNIT_BOX_VI } from "@/lib/units";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();

  const { data: productsRaw, error: prodErr } = await sb
    .from("san_pham")
    .select("id, ma_sp, ten_sp, anh_sp, don_vi_goc, gia_von_binh_quan, trang_thai")
    .eq("trang_thai", "dang_ban")
    .eq("tai_khoan_id", session.accountId);
  if (prodErr) return NextResponse.json({ message: prodErr.message }, { status: 500 });

  const productById = new Map<number, NonNullable<typeof productsRaw>[number]>();
  for (const p of productsRaw ?? []) {
    const id = Number(p.id);
    if (!productById.has(id)) productById.set(id, p);
  }
  const products = [...productById.values()];
  const productIds = products.map((p) => p.id);

  const { data: stocks, error: stockErr } = await sb
    .from("ton_kho")
    .select("id_san_pham, so_luong, ton_toi_thieu")
    .in("id_san_pham", productIds.length ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (stockErr) return NextResponse.json({ message: stockErr.message }, { status: 500 });

  const stockTotals = new Map<number, number>();
  const minStockByProduct = new Map<number, number>();
  for (const s of stocks ?? []) {
    const pid = Number(s.id_san_pham);
    stockTotals.set(pid, (stockTotals.get(pid) ?? 0) + Number(s.so_luong ?? 0));
    const prevMin = minStockByProduct.get(pid);
    const tonMin = Number(s.ton_toi_thieu ?? 5);
    if (prevMin === undefined || tonMin < prevMin) minStockByProduct.set(pid, tonMin);
  }

  const { data: conversions, error: convErr } = await sb
    .from("quy_doi_don_vi")
    .select("id_san_pham, ten_don_vi, ty_le_quy_doi")
    .in("id_san_pham", productIds.length ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (convErr) return NextResponse.json({ message: convErr.message }, { status: 500 });

  const convByProduct = new Map<number, (typeof conversions)[number]>();
  for (const c of conversions ?? []) {
    const pid = Number(c.id_san_pham);
    if (!convByProduct.has(pid)) convByProduct.set(pid, c);
  }

  const { data: prices, error: priceErr } = await sb
    .from("bang_gia_kenh")
    .select("id_san_pham, id_kenh, gia_ban")
    .in("id_san_pham", productIds.length ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (priceErr) return NextResponse.json({ message: priceErr.message }, { status: 500 });

  // Fetch product tags
  const { data: productTags, error: tagErr } = await sb
    .from("san_pham_tags")
    .select("id_san_pham, id_tag, tags!inner(id, ten_tag)")
    .in("id_san_pham", productIds.length ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (tagErr) return NextResponse.json({ message: tagErr.message }, { status: 500 });

  const tagsByProduct = new Map<number, { id: number; name: string }[]>();
  for (const pt of productTags ?? []) {
    const pid = Number(pt.id_san_pham);
    if (!tagsByProduct.has(pid)) tagsByProduct.set(pid, []);
    const tag = pt.tags as unknown as { id: number; ten_tag: string } | null;
    if (tag) {
      tagsByProduct.get(pid)!.push({ id: tag.id, name: tag.ten_tag });
    }
  }

  const merged = products.map((p) => {
    const pid = Number(p.id);
    const convRow = convByProduct.get(pid);
    const conv = convRow
      ? { ten_don_vi: UNIT_BOX_VI, ty_le_quy_doi: Number(convRow.ty_le_quy_doi ?? 1) }
      : null;
    const productPrices = (prices ?? []).filter((pr) => Number(pr.id_san_pham) === pid);
    return {
      id: p.id,
      sku: p.ma_sp,
      name: p.ten_sp,
      imageUrl: p.anh_sp,
      baseUnit: UNIT_BASE_VI,
      mac: p.gia_von_binh_quan,
      status: p.trang_thai,
      stock: stockTotals.get(pid) ?? 0,
      minStock: minStockByProduct.get(pid) ?? 5,
      conversion: conv,
      prices: productPrices,
      tags: tagsByProduct.get(pid) ?? [],
    };
  });

  return NextResponse.json(merged);
}

