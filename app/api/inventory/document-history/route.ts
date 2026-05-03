import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();

  try {
    const [invoicesRes, receiptsRes] = await Promise.all([
      sb
        .from("hoa_don_ban")
        .select("id, ngay_tao, trang_thai, tong_thanh_toan, id_khach_hang, khach_hang(ten_khach_hang)")
        .eq("tai_khoan_id", session.accountId)
        .order("ngay_tao", { ascending: false })
        .limit(100),
      sb
        .from("phieu_nhap")
        .select("id, ngay_tao, trang_thai, tong_tien, id_nha_cung_cap, nha_cung_cap(ten_nha_cung_cap)")
        .eq("tai_khoan_id", session.accountId)
        .order("ngay_tao", { ascending: false })
        .limit(100),
    ]);

    if (invoicesRes.error) {
      console.error("Invoices query error:", invoicesRes.error);
      return NextResponse.json({ message: invoicesRes.error.message }, { status: 500 });
    }
    if (receiptsRes.error) {
      console.error("Receipts query error:", receiptsRes.error);
      return NextResponse.json({ message: receiptsRes.error.message }, { status: 500 });
    }

    const documents = [
      ...(invoicesRes.data as any[] ?? []).map((inv) => ({
        id: inv.id,
        date: inv.ngay_tao,
        type: inv.trang_thai === "da_huy" ? "cancelled" : "sale",
        documentId: inv.id,
        partnerName: inv.khach_hang?.ten_khach_hang ?? "Khách lẻ",
        totalValue: Number(inv.tong_thanh_toan ?? 0),
      })),
      ...(receiptsRes.data as any[] ?? []).map((rec) => ({
        id: `import-${rec.id}`,
        date: rec.ngay_tao,
        type: "import",
        documentId: rec.id,
        partnerName: rec.nha_cung_cap?.ten_nha_cung_cap ?? `NCC#${rec.id_nha_cung_cap}`,
        totalValue: Number(rec.tong_tien ?? 0),
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json(documents);
  } catch (error) {
    console.error("Document history error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
