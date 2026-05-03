import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const TaxSchema = z.object({
  nguong_thue: z.number().nonnegative(),
  phan_tram_thue: z.number().nonnegative(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = TaxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu thuế không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { error } = await sb.from("cai_dat_he_thong").insert({
    nguong_thue: parsed.data.nguong_thue,
    phan_tram_thue: parsed.data.phan_tram_thue,
    tai_khoan_id: session.accountId,
  });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

