import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";

const UpdateChannelSchema = z.object({
  phan_tram_phi: z.number().min(0).max(100),
});

export async function GET() {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("kenh_ban_hang")
    .select("id, ten_kenh, phan_tram_phi")
    .order("id");

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const channelId = Number(id);
  if (!Number.isFinite(channelId)) {
    return NextResponse.json({ message: "ID kênh bán không hợp lệ." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { error } = await sb
    .from("kenh_ban_hang")
    .update({ phan_tram_phi: parsed.data.phan_tram_phi })
    .eq("id", channelId);

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ message: "Đã cập nhật kênh bán." });
}
