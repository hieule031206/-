import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const CreatePartnerSchema = z.object({
  type: z.enum(["CUSTOMER", "SUPPLIER"]),
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  address: z.string().trim().optional().default(""),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const type = url.searchParams.get("type"); // CUSTOMER | SUPPLIER | null
  const debtOnly = url.searchParams.get("debtOnly") === "1";
  const sb = supabaseAdmin();

  if (type === "SUPPLIER") {
    const { data, error } = await sb.from("nha_cung_cap").select("*").eq("tai_khoan_id", session.accountId).order("id", { ascending: false });
    if (error) return NextResponse.json({ message: error.message }, { status: 500 });

    const supplierIds = (data ?? []).map((row: any) => Number(row.id));
    const { data: purchaseOrders, error: poErr } = await sb
      .from("phieu_nhap")
      .select("id, id_nha_cung_cap, tong_tien, so_tien_da_thanh_toan")
      .in("id_nha_cung_cap", supplierIds.length > 0 ? supplierIds : [-1])
      .eq("tai_khoan_id", session.accountId);
    if (poErr) return NextResponse.json({ message: poErr.message }, { status: 500 });

    return NextResponse.json(
      (data ?? []).map((row: any) => {
        const supplierRows = (purchaseOrders ?? []).filter(
          (po) => Number(po.id_nha_cung_cap) === Number(row.id)
        );
        return {
          id: Number(row.id),
          name: String(row.ten_nha_cung_cap ?? row.ten ?? row.name ?? `NCC#${row.id}`),
          phone: String(row.so_dien_thoai ?? row.dien_thoai ?? row.phone ?? ""),
          address: String(row.dia_chi ?? row.address ?? ""),
          orders: supplierRows.length,
          amount: supplierRows.reduce((s, po) => s + Number(po.tong_tien ?? 0), 0),
          debtAmount: supplierRows.reduce(
            (s, po) => s + Math.max(Number(po.tong_tien ?? 0) - Number(po.so_tien_da_thanh_toan ?? 0), 0),
            0
          ),
        };
      })
    );
  }

  const { data: customers, error: cusErr } = await sb.from("khach_hang").select("*").eq("tai_khoan_id", session.accountId).order("id", { ascending: false });
  if (cusErr) return NextResponse.json({ message: cusErr.message }, { status: 500 });

  const customerIds = (customers ?? []).map((c: any) => Number(c.id));
  const { data: invoices, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("id, id_khach_hang, tong_thanh_toan, so_tien_da_thanh_toan, trang_thai")
    .in("id_khach_hang", customerIds.length > 0 ? customerIds : [-1])
    .eq("tai_khoan_id", session.accountId);
  if (invErr) return NextResponse.json({ message: invErr.message }, { status: 500 });

  const mapped = (customers ?? []).map((row: any) => {
    const rows = (invoices ?? []).filter((i) => Number(i.id_khach_hang) === Number(row.id));
    const totalAmount = rows.reduce((s, i) => s + Number(i.tong_thanh_toan ?? 0), 0);
    const debtAmount = rows.reduce(
      (s, i) => s + Math.max(Number(i.tong_thanh_toan ?? 0) - Number(i.so_tien_da_thanh_toan ?? 0), 0),
      0
    );
    return {
      id: Number(row.id),
      name: String(row.ten_khach_hang ?? row.ten ?? row.name ?? `KH#${row.id}`),
      phone: String(row.so_dien_thoai ?? row.dien_thoai ?? row.phone ?? ""),
      address: String(row.dia_chi ?? row.address ?? ""),
      orders: rows.length,
      amount: totalAmount,
      debtAmount,
    };
  });

  return NextResponse.json(debtOnly ? mapped.filter((c) => Number(c.debtAmount) > 0) : mapped);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreatePartnerSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu đối tác không hợp lệ." }, { status: 400 });

  const payload = parsed.data;
  const sb = supabaseAdmin();

  if (payload.type === "SUPPLIER") {
    const firstTry = await sb
      .from("nha_cung_cap")
      .insert({
        ten_nha_cung_cap: payload.name,
        so_dien_thoai: payload.phone,
        dia_chi: payload.address || null,
        tai_khoan_id: session.accountId,
      } as any)
      .select("id")
      .single();
    if (!firstTry.error && firstTry.data) {
      return NextResponse.json(
        { id: firstTry.data.id, name: payload.name, phone: payload.phone, address: payload.address },
        { status: 201 }
      );
    }

    // Fallback schema naming in case supplier table uses generic column names.
    const secondTry = await sb
      .from("nha_cung_cap")
      .insert({
        ten: payload.name,
        dien_thoai: payload.phone,
        dia_chi: payload.address || null,
        tai_khoan_id: session.accountId,
      } as any)
      .select("id")
      .single();
    if (secondTry.error) return NextResponse.json({ message: secondTry.error.message }, { status: 500 });
    return NextResponse.json(
      { id: secondTry.data.id, name: payload.name, phone: payload.phone, address: payload.address },
      { status: 201 }
    );
  }

  const { data, error } = await sb
    .from("khach_hang")
    .insert({
      ten_khach_hang: payload.name,
      so_dien_thoai: payload.phone,
      dia_chi: payload.address || null,
      tai_khoan_id: session.accountId,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id, name: payload.name, phone: payload.phone, address: payload.address }, { status: 201 });
}

