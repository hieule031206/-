import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("chi_phi_quang_cao")
    .select("so_tien, phi_van_chuyen_tong, phi_hop_don_vi, ngay_chi_phi, id_kenh");
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}
