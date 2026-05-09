import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const field = searchParams.get("field") === "phone" ? "so_dien_thoai" : "ten_khach_hang";

  if (!q) return NextResponse.json([]);

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("khach_hang")
    .select("id, ten_khach_hang, so_dien_thoai")
    .eq("tai_khoan_id", session.accountId)
    .ilike(field, `%${q}%`)
    .order("ten_khach_hang", { ascending: true })
    .limit(8);

  if (error)
    return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json(data ?? []);
}
