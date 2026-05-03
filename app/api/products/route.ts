import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { UNIT_BASE_VI, UNIT_BOX_VI } from "@/lib/units";
import { getSession } from "@/lib/auth/session";

const CreateProductSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  imageUrl: z.string().optional().default(""),
  baseUnit: z.string().trim().min(1).default(UNIT_BASE_VI),
  hasConversionUnit: z.boolean().default(false),
  convertedUnitName: z.string().optional().default(""),
  conversionRatio: z.number().positive().default(1),
  stock: z.number().nonnegative().default(0),
  mac: z.number().nonnegative().default(0),
  priceStore: z.number().nonnegative().default(0),
  priceShopee: z.number().nonnegative().default(0),
  priceTiktok: z.number().nonnegative().default(0),
  priceFacebook: z.number().nonnegative().default(0),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  tagIds: z.array(z.number()).optional().default([]),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();

  const { data: productsRaw, error: prodErr } = await sb
    .from("san_pham")
    .select("id, ma_sp, ten_sp, anh_sp, don_vi_goc, gia_von_binh_quan, trang_thai")
    .eq("tai_khoan_id", session.accountId)
    .order("id", { ascending: false });
  if (prodErr) return NextResponse.json({ message: prodErr.message }, { status: 500 });

  const productById = new Map<number, NonNullable<typeof productsRaw>[number]>();
  for (const p of productsRaw ?? []) {
    const id = Number(p.id);
    if (!productById.has(id)) productById.set(id, p);
  }
  const products = [...productById.values()];

  const productIds = products.map((p) => p.id);

  // Fetch product tags
  const { data: productTags, error: tagErr } = await sb
    .from("san_pham_tags")
    .select("id_san_pham, id_tag, tags!inner(id, ten_tag)")
    .in("id_san_pham", productIds.length > 0 ? productIds : [-1])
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

  const { data: stocks, error: stockErr } = await sb
    .from("ton_kho")
    .select("id_san_pham, so_luong")
    .in("id_san_pham", productIds.length > 0 ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (stockErr) return NextResponse.json({ message: stockErr.message }, { status: 500 });

  const stockTotalByProduct = new Map<number, number>();
  for (const s of stocks ?? []) {
    const pid = Number(s.id_san_pham);
    stockTotalByProduct.set(pid, (stockTotalByProduct.get(pid) ?? 0) + Number(s.so_luong ?? 0));
  }

  const { data: conversions, error: convErr } = await sb
    .from("quy_doi_don_vi")
    .select("id_san_pham, ten_don_vi, ty_le_quy_doi")
    .in("id_san_pham", productIds.length > 0 ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (convErr) return NextResponse.json({ message: convErr.message }, { status: 500 });

  const convByProduct = new Map<number, (typeof conversions)[number]>();
  for (const c of conversions ?? []) {
    const pid = Number(c.id_san_pham);
    if (!convByProduct.has(pid)) convByProduct.set(pid, c);
  }

  const { data: channels, error: chErr } = await sb
    .from("kenh_ban_hang")
    .select("id, ten_kenh")
    .eq("tai_khoan_id", session.accountId);
  if (chErr) return NextResponse.json({ message: chErr.message }, { status: 500 });

  const { data: prices, error: priceErr } = await sb
    .from("bang_gia_kenh")
    .select("id_san_pham, id_kenh, gia_ban")
    .in("id_san_pham", productIds.length > 0 ? productIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (priceErr) return NextResponse.json({ message: priceErr.message }, { status: 500 });

  const channelNameById = new Map<number, string>(
    (channels ?? []).map((c) => [Number(c.id), String(c.ten_kenh).toLowerCase()])
  );

  return NextResponse.json(
    products.map((p) => {
      const pid = Number(p.id);
      const conv = convByProduct.get(pid);
      const priceRows = (prices ?? []).filter((pr) => Number(pr.id_san_pham) === pid);
      const priceMap = { store: 0, shopee: 0, tiktok: 0, facebook: 0 };

      for (const row of priceRows) {
        const gia = Number(row.gia_ban ?? 0);
        const key = channelNameById.get(Number(row.id_kenh)) ?? "";
        if (key.includes("cửa hàng") || key.includes("cua hang")) priceMap.store = gia;
        if (key.includes("shopee")) priceMap.shopee = gia;
        if (key.includes("tiktok")) priceMap.tiktok = gia;
        if (key.includes("facebook")) priceMap.facebook = gia;
      }

      return {
        id: String(p.id),
        imageUrl: p.anh_sp ?? "",
        sku: p.ma_sp,
        name: p.ten_sp,
        baseUnit: UNIT_BASE_VI,
        hasConversionUnit: Boolean(conv),
        convertedUnitName: conv ? UNIT_BOX_VI : "",
        conversionRatio: Number(conv?.ty_le_quy_doi ?? 1),
        stock: stockTotalByProduct.get(pid) ?? 0,
        mac: Number(p.gia_von_binh_quan ?? 0),
        prices: priceMap,
        status: p.trang_thai === "ngung_ban" ? "inactive" : "active",
        trang_thai: p.trang_thai,
        tags: tagsByProduct.get(pid) ?? [],
      };
    })
  );
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu sản phẩm không hợp lệ." }, { status: 400 });
  }

  const payload = parsed.data;
  const { tagIds = [] } = payload;
  const sb = supabaseAdmin();

  const { data: existed, error: duplicateErr } = await sb
    .from("san_pham")
    .select("id")
    .eq("ma_sp", payload.sku)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (duplicateErr) return NextResponse.json({ message: duplicateErr.message }, { status: 500 });
  if (existed) {
    return NextResponse.json(
      { message: "Mã sản phẩm (SKU) này đã tồn tại. Vui lòng dùng mã khác." },
      { status: 409 }
    );
  }

  const { data: created, error: createErr } = await sb
    .from("san_pham")
    .insert({
      ma_sp: payload.sku,
      ten_sp: payload.name,
      anh_sp: payload.imageUrl || null,
      don_vi_goc: UNIT_BASE_VI,
      gia_von_binh_quan: payload.mac,
      trang_thai: payload.status === "INACTIVE" ? "ngung_ban" : "dang_ban",
      tai_khoan_id: session.accountId,
    })
    .select("id, trang_thai")
    .single();
  if (createErr || !created) {
    const code = (createErr as { code?: string } | null)?.code;
    if (code === "23505") {
      return NextResponse.json(
        { message: "Mã sản phẩm (SKU) này đã tồn tại. Vui lòng dùng mã khác." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: createErr?.message || "Tạo sản phẩm thất bại." }, { status: 500 });
  }

  const productId = Number(created.id);

  const { error: stockErr } = await sb.from("ton_kho").upsert({
    id_san_pham: productId,
    so_luong: payload.stock,
    ton_toi_thieu: 5,
    tai_khoan_id: session.accountId,
  });
  if (stockErr) return NextResponse.json({ message: stockErr.message }, { status: 500 });

  if (payload.hasConversionUnit) {
    const { error: convErr } = await sb.from("quy_doi_don_vi").upsert(
      {
        id_san_pham: productId,
        ten_don_vi: UNIT_BOX_VI,
        ty_le_quy_doi: payload.conversionRatio,
        tai_khoan_id: session.accountId,
      },
      { onConflict: "id_san_pham" }
    );
    if (convErr) return NextResponse.json({ message: convErr.message }, { status: 500 });
  }

  const { data: channels, error: chErr } = await sb
    .from("kenh_ban_hang")
    .select("id, ten_kenh")
    .eq("tai_khoan_id", session.accountId);
  if (chErr) return NextResponse.json({ message: chErr.message }, { status: 500 });

  const channelPriceByName = new Map<string, number>([
    ["cửa hàng", payload.priceStore],
    ["cua hang", payload.priceStore],
    ["shopee", payload.priceShopee],
    ["tiktok", payload.priceTiktok],
    ["facebook", payload.priceFacebook],
  ]);

  for (const channel of channels ?? []) {
    const chName = String(channel.ten_kenh).toLowerCase();
    let price = 0;
    for (const [name, val] of channelPriceByName.entries()) {
      if (chName.includes(name)) {
        price = val;
        break;
      }
    }
    const { error: priceErr } = await sb.from("bang_gia_kenh").upsert(
      {
        id_san_pham: productId,
        id_kenh: channel.id,
        gia_ban: price,
        tai_khoan_id: session.accountId,
      },
      { onConflict: "id_san_pham,id_kenh" }
    );
    if (priceErr) return NextResponse.json({ message: priceErr.message }, { status: 500 });
  }

  if (payload.stock > 0) {
    const { error: ledgerErr } = await sb.from("lich_su_kho").insert({
      id_san_pham: productId,
      loai_bien_dong: "nhap",
      so_luong: payload.stock,
      id_tham_chieu: productId,
      tai_khoan_id: session.accountId,
    });
    if (ledgerErr) return NextResponse.json({ message: ledgerErr.message }, { status: 500 });
  }

  // Handle tag relations
  if (tagIds.length > 0) {
    const tagRelations = tagIds.map((tagId) => ({
      id_san_pham: productId,
      id_tag: tagId,
      tai_khoan_id: session.accountId,
    }));
    const { error: tagErr } = await sb
      .from("san_pham_tags")
      .insert(tagRelations);
    if (tagErr) return NextResponse.json({ message: tagErr.message }, { status: 500 });
  }

  // Fetch tags for the response
  const { data: productTags, error: tagFetchErr } = await sb
    .from("san_pham_tags")
    .select("id_tag, tags!inner(id, ten_tag)")
    .eq("id_san_pham", productId)
    .eq("tai_khoan_id", session.accountId);
  if (tagFetchErr) return NextResponse.json({ message: tagFetchErr.message }, { status: 500 });

  const tags = (productTags ?? []).map((pt) => {
    const tag = pt.tags as unknown as { id: number; ten_tag: string } | null;
    return tag ? { id: tag.id, name: tag.ten_tag } : null;
  }).filter(Boolean) as { id: number; name: string }[];

  return NextResponse.json(
    {
      id: String(productId),
      imageUrl: payload.imageUrl,
      sku: payload.sku,
      name: payload.name,
      baseUnit: UNIT_BASE_VI,
      hasConversionUnit: payload.hasConversionUnit,
      convertedUnitName: payload.hasConversionUnit ? UNIT_BOX_VI : "",
      conversionRatio: payload.conversionRatio,
      stock: payload.stock,
      mac: payload.mac,
      prices: {
        store: payload.priceStore,
        shopee: payload.priceShopee,
        tiktok: payload.priceTiktok,
        facebook: payload.priceFacebook,
      },
      status: payload.status === "INACTIVE" ? "inactive" : "active",
      trang_thai: payload.status === "INACTIVE" ? "ngung_ban" : "dang_ban",
      tags: tagsByProduct.get(productId) ?? [],
      tagIds,
    },
    { status: 201 }
  );
}
