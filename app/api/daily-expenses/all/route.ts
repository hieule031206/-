import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const sb = supabaseAdmin();

  const { data: expenses, error } = await sb
    .from("chi_phi_quang_cao")
    .select("*")
    .order("ngay_chi_phi", { ascending: false });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(expenses ?? []);
}
