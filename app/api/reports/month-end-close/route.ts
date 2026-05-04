import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const MonthEndCloseSchema = z.object({
  month: z.number().min(1).max(12),
  year: z.number().min(2020).max(2100),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = MonthEndCloseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }

  const { month, year } = parsed.data;
  const sb = supabaseAdmin();

  // Format month as YYYY-MM for filtering
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;

  try {
    // Fetch all records for the specified month
    const [
      invoicesResult,
      ledgerResult,
      purchaseOrdersResult,
      dailyExpensesResult,
      invoiceDetailsResult,
    ] = await Promise.all([
      sb
        .from("hoa_don_ban")
        .select("*")
        .like("ngay_tao", `${monthStr}%`)
        .eq("tai_khoan_id", session.accountId),
      sb
        .from("lich_su_kho")
        .select("*")
        .like("ngay_tao", `${monthStr}%`)
        .eq("tai_khoan_id", session.accountId),
      sb
        .from("phieu_nhap")
        .select("*")
        .like("ngay_tao", `${monthStr}%`)
        .eq("tai_khoan_id", session.accountId),
      sb
        .from("chi_phi_quang_cao")
        .select("*")
        .like("ngay_chi_phi", `${monthStr}%`)
        .eq("tai_khoan_id", session.accountId),
      sb
        .from("chi_tiet_hoa_don")
        .select("*")
        .in(
          "id_hoa_don",
          (
            await sb
              .from("hoa_don_ban")
              .select("id")
              .like("ngay_tao", `${monthStr}%`)
              .eq("tai_khoan_id", session.accountId)
          ).data?.map((i) => i.id) || [],
        )
        .eq("tai_khoan_id", session.accountId),
    ]);

    const exportData = {
      month: monthStr,
      hoa_don_ban: invoicesResult.data ?? [],
      lich_su_kho: ledgerResult.data ?? [],
      phieu_nhap: purchaseOrdersResult.data ?? [],
      chi_phi_quang_cao: dailyExpensesResult.data ?? [],
      chi_tiet_hoa_don: invoiceDetailsResult.data ?? [],
    };

    // Delete records (cascade will handle related records)
    const deleteErrors = [];

    // Delete invoice details first (no cascade for this table)
    const { error: detailDeleteError } = await sb
      .from("chi_tiet_hoa_don")
      .delete()
      .in(
        "id_hoa_don",
        (
          await sb
            .from("hoa_don_ban")
            .select("id")
            .like("ngay_tao", `${monthStr}%`)
            .eq("tai_khoan_id", session.accountId)
        ).data?.map((i) => i.id) || [],
      )
      .eq("tai_khoan_id", session.accountId);
    if (detailDeleteError)
      deleteErrors.push({
        table: "chi_tiet_hoa_don",
        error: detailDeleteError.message,
      });

    // Delete invoices
    const { error: invoiceDeleteError } = await sb
      .from("hoa_don_ban")
      .delete()
      .like("ngay_tao", `${monthStr}%`)
      .eq("tai_khoan_id", session.accountId);
    if (invoiceDeleteError)
      deleteErrors.push({
        table: "hoa_don_ban",
        error: invoiceDeleteError.message,
      });

    // Delete ledger entries
    const { error: ledgerDeleteError } = await sb
      .from("lich_su_kho")
      .delete()
      .like("ngay_tao", `${monthStr}%`)
      .eq("tai_khoan_id", session.accountId);
    if (ledgerDeleteError)
      deleteErrors.push({
        table: "lich_su_kho",
        error: ledgerDeleteError.message,
      });

    // Delete purchase orders
    const { error: purchaseDeleteError } = await sb
      .from("phieu_nhap")
      .delete()
      .like("ngay_tao", `${monthStr}%`)
      .eq("tai_khoan_id", session.accountId);
    if (purchaseDeleteError)
      deleteErrors.push({
        table: "phieu_nhap",
        error: purchaseDeleteError.message,
      });

    // Delete daily expenses
    const { error: expenseDeleteError } = await sb
      .from("chi_phi_quang_cao")
      .delete()
      .like("ngay_chi_phi", `${monthStr}%`)
      .eq("tai_khoan_id", session.accountId);
    if (expenseDeleteError)
      deleteErrors.push({
        table: "chi_phi_quang_cao",
        error: expenseDeleteError.message,
      });

    if (deleteErrors.length > 0) {
      return NextResponse.json(
        { message: "Có lỗi khi xóa dữ liệu", errors: deleteErrors },
        { status: 500 },
      );
    }

    return NextResponse.json({
      message: "Chốt sổ thành công",
      exportedRecords: {
        hoa_don_ban: (invoicesResult.data ?? []).length,
        lich_su_kho: (ledgerResult.data ?? []).length,
        phieu_nhap: (purchaseOrdersResult.data ?? []).length,
        chi_phi_quang_cao: (dailyExpensesResult.data ?? []).length,
        chi_tiet_hoa_don: (invoiceDetailsResult.data ?? []).length,
      },
      exportData,
    });
  } catch (error) {
    return NextResponse.json(
      { message: "Lỗi khi thực hiện chốt sổ" },
      { status: 500 },
    );
  }
}
