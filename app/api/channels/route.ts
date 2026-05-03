import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("kenh_ban_hang")
    .select("id, ten_kenh, phan_tram_phi")
    .order("id");

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}
