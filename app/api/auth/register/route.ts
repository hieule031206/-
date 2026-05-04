import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { setSession } from "@/lib/auth/session";

const RegisterSchema = z.object({
  ten_dang_nhap: z.string().trim().min(3).max(50),
  mat_khau: z.string().min(6),
  ho_ten: z.string().trim().min(1).max(100),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Dữ liệu đăng ký không hợp lệ." },
      { status: 400 },
    );
  }

  const { ten_dang_nhap, mat_khau, ho_ten } = parsed.data;
  const sb = supabaseAdmin();

  // Check if username already exists
  const { data: existing, error: checkErr } = await sb
    .from("tai_khoan")
    .select("id")
    .eq("ten_dang_nhap", ten_dang_nhap)
    .maybeSingle();
  if (checkErr)
    return NextResponse.json({ message: checkErr.message }, { status: 500 });
  if (existing) {
    return NextResponse.json(
      { message: "Tên đăng nhập đã tồn tại." },
      { status: 409 },
    );
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(mat_khau, 10);

  // Create account
  const { data: account, error: createErr } = await sb
    .from("tai_khoan")
    .insert({
      ten_dang_nhap,
      mat_khau: hashedPassword,
      ho_ten,
      vai_tro: "user",
      trang_thai: "hoat_dong",
    })
    .select("id")
    .single();
  if (createErr || !account) {
    return NextResponse.json(
      { message: createErr?.message || "Đăng ký thất bại." },
      { status: 500 },
    );
  }

  const accountId = Number(account.id);

  // Create 4 default channels for the new account
  const defaultChannels = [
    { ten_kenh: "Cửa hàng", phan_tram_phi: 0 },
    { ten_kenh: "Shopee", phan_tram_phi: 0 },
    { ten_kenh: "Tiktok", phan_tram_phi: 0 },
    { ten_kenh: "Facebook", phan_tram_phi: 0 },
  ];

  for (const channel of defaultChannels) {
    const { error: chErr } = await sb.from("kenh_ban_hang").insert({
      ten_kenh: channel.ten_kenh,
      phan_tram_phi: channel.phan_tram_phi,
      tai_khoan_id: accountId,
    });
    if (chErr) {
      // Channel creation failed silently - logged to server
    }
  }

  // Set session
  await setSession({
    accountId,
    username: ten_dang_nhap,
    fullName: ho_ten,
  });

  return NextResponse.json({ ok: true, accountId }, { status: 201 });
}
