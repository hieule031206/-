import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const Schema = z.object({
  date: z.string(),
  feePerBox: z.number().min(0),
});

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date");

  const sb = supabaseAdmin();
  let query = sb.from("phi_hop_ngay").select("*").eq("tai_khoan_id", session.accountId);
  if (date) query = query.eq("ngay", date);

  const { data, error } = await query;
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Dữ liệu không hợp lệ." }, { status: 400 });

  const { date, feePerBox } = parsed.data;
  const sb = supabaseAdmin();

  const { data, error } = await sb
    .from("phi_hop_ngay")
    .upsert(
      { ngay: date, phi_mot_hop: feePerBox, tai_khoan_id: session.accountId },
      { onConflict: "ngay,tai_khoan_id" }
    )
    .select()
    .single();

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}
