import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { UNIT_BASE_VI, UNIT_BOX_VI } from "@/lib/units";

const UpdateProductSchema = z.object({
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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const productId = Number(id);
  if (!Number.isFinite(productId)) {
    return NextResponse.json({ message: "ID sản phẩm không hợp lệ." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu sản phẩm không hợp lệ." }, { status: 400 });
  }

  const payload = parsed.data;
  const { tagIds = [] } = payload;
  const sb = supabaseAdmin();

  const { data: current, error: curErr } = await sb
    .from("san_pham")
    .select("id, ma_sp")
    .eq("id", productId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (curErr || !current) {
    return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
  }

  if (payload.sku !== current.ma_sp) {
    const { data: other, error: dupErr } = await sb
      .from("san_pham")
      .select("id")
      .eq("ma_sp", payload.sku)
      .eq("tai_khoan_id", session.accountId)
      .maybeSingle();
    if (dupErr) return NextResponse.json({ message: dupErr.message }, { status: 500 });
    if (other && Number(other.id) !== productId) {
      return NextResponse.json(
        { message: "Mã sản phẩm (SKU) này đã tồn tại. Vui lòng dùng mã khác." },
        { status: 409 }
      );
    }
  }

  const { error: upErr } = await sb
    .from("san_pham")
    .update({
      ma_sp: payload.sku,
      ten_sp: payload.name,
      anh_sp: payload.imageUrl || null,
      don_vi_goc: UNIT_BASE_VI,
      gia_von_binh_quan: payload.mac,
      trang_thai: payload.status === "INACTIVE" ? "ngung_ban" : "dang_ban",
    })
    .eq("id", productId)
    .eq("tai_khoan_id", session.accountId);
  if (upErr) {
    const code = (upErr as { code?: string }).code;
    if (code === "23505") {
      return NextResponse.json(
        { message: "Mã sản phẩm (SKU) này đã tồn tại. Vui lòng dùng mã khác." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: upErr.message }, { status: 500 });
  }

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
  } else {
    const { error: delConvErr } = await sb.from("quy_doi_don_vi").delete().eq("id_san_pham", productId).eq("tai_khoan_id", session.accountId);
    if (delConvErr) return NextResponse.json({ message: delConvErr.message }, { status: 500 });
  }

  const { data: channels, error: chErr } = await sb.from("kenh_ban_hang").select("id, ten_kenh").eq("tai_khoan_id", session.accountId);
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

  // Handle tag relations: delete existing and insert new
  const { error: deleteTagErr } = await sb
    .from("san_pham_tags")
    .delete()
    .eq("id_san_pham", productId)
    .eq("tai_khoan_id", session.accountId);
  if (deleteTagErr) return NextResponse.json({ message: deleteTagErr.message }, { status: 500 });

  if (tagIds.length > 0) {
    const tagRelations = tagIds.map((tagId) => ({
      id_san_pham: productId,
      id_tag: tagId,
      tai_khoan_id: session.accountId,
    }));
    const { error: insertTagErr } = await sb
      .from("san_pham_tags")
      .insert(tagRelations);
    if (insertTagErr) return NextResponse.json({ message: insertTagErr.message }, { status: 500 });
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

  return NextResponse.json({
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
    tags,
    tagIds,
  });
}
