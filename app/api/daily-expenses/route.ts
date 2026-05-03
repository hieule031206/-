import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { z } from "zod";

const DailyExpenseSchema = z.object({
  channelId: z.number(),
  date: z.string(), // YYYY-MM-DD format
  adSpend: z.number().min(0),
  shippingTotal: z.number().min(0),
  boxFeePerOrder: z.number().min(0),
  note: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = DailyExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: "Dữ liệu không hợp lệ." }, { status: 400 });
    }

    const { channelId, date, adSpend, shippingTotal, boxFeePerOrder, note } = parsed.data;

    const sb = supabaseAdmin();
    const { data: existing, error: fetchErr } = await sb
      .from("chi_phi_quang_cao")
      .select("so_tien, phi_van_chuyen_tong, phi_hop_don_vi")
      .eq("ngay_chi_phi", date)
      .eq("id_kenh", channelId)
      .eq("tai_khoan_id", session.accountId)
      .maybeSingle();
    if (fetchErr) return NextResponse.json({ message: fetchErr.message }, { status: 500 });

    const { data, error } = await sb
      .from("chi_phi_quang_cao")
      .upsert(
        {
          id_kenh: channelId,
          ngay_chi_phi: date,
          so_tien: adSpend,
          phi_van_chuyen_tong: shippingTotal,
          phi_hop_don_vi: boxFeePerOrder,
          ghi_chu_ngay: note || null,
          tai_khoan_id: session.accountId,
        },
        {
          onConflict: "id_kenh,ngay_chi_phi",
        }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ message: "Lỗi server." }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(req.url);
    const channelId = searchParams.get("channelId");
    const date = searchParams.get("date");

    const sb = supabaseAdmin();
    let query = sb.from("chi_phi_quang_cao").select("*").eq("tai_khoan_id", session.accountId);

    if (channelId) {
      query = query.eq("id_kenh", Number(channelId));
    }
    if (date) {
      query = query.eq("ngay_chi_phi", date);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? []);
  } catch (error) {
    return NextResponse.json({ message: "Lỗi server." }, { status: 500 });
  }
}
