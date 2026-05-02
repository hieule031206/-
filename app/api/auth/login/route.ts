import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { setSession } from "@/lib/auth/session";

const LoginSchema = z.object({
  ten_dang_nhap: z.string().min(1),
  mat_khau: z.string().min(1),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
  }

  const { ten_dang_nhap, mat_khau } = parsed.data;
  const sb = supabaseAdmin();

  const { data: account, error } = await sb
    .from("tai_khoan")
    .select("id, ten_dang_nhap, mat_khau, ho_ten, trang_thai")
    .eq("ten_dang_nhap", ten_dang_nhap)
    .maybeSingle();

  if (error || !account) {
    return NextResponse.json({ message: "Sai tài khoản hoặc mật khẩu." }, { status: 401 });
  }
  if (account.trang_thai !== "hoat_dong") {
    return NextResponse.json({ message: "Tài khoản đang bị khóa." }, { status: 403 });
  }

  const stored = String(account.mat_khau ?? "");
  let ok = false;

  if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
    ok = await bcrypt.compare(mat_khau, stored);
  } else {
    ok = stored === mat_khau; // hỗ trợ dữ liệu mẫu chưa hash
  }

  if (!ok) {
    return NextResponse.json({ message: "Sai tài khoản hoặc mật khẩu." }, { status: 401 });
  }

  await setSession({
    accountId: Number(account.id),
    username: String(account.ten_dang_nhap),
    fullName: String(account.ho_ten),
  });

  return NextResponse.json({ ok: true });
}

