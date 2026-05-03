import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const UpdateChannelSchema = z.object({
  phan_tram_phi: z.number().min(0).max(100),
});

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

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
    .eq("id", channelId)
    .eq("tai_khoan_id", session.accountId);

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ message: "Đã cập nhật kênh bán." });
}
