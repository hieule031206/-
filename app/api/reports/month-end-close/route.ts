import { NextResponse } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

const MonthEndCloseSchema = z.object({
  month: z.number().min(1).max(12),
  year: z.number().min(2020).max(2100),
});

const fmtMoney = (n: unknown) => Number(n ?? 0).toLocaleString("vi-VN") + " đ";

const fmtDate = (s: unknown) => {
  if (!s) return "";
  const d = new Date(s as string);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const fmtDay = (s: unknown) => {
  if (!s) return "";
  const [y, m, d] = (s as string).split("-");
  return `${d}/${m}/${y}`;
};

const trangThaiHD = (s: string) => {
  if (s === "da_huy") return "Đã hủy";
  if (s === "cong_no") return "Còn nợ";
  return "Đã thanh toán";
};

const trangThaiPN = (s: string) => {
  if (s === "cong_no") return "Còn nợ";
  return "Đã thanh toán";
};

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
  const monthLabel = `Tháng ${month}/${year}`;

  // Date range for the month (inclusive start, exclusive end)
  const dateFrom = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const dateTo = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;

  try {
    // -- FETCH với join đầy đủ --
    const [invRes, poRes, expRes] = await Promise.all([
      sb
        .from("hoa_don_ban")
        .select(
          `
          id, ngay_tao, trang_thai,
          tien_hang, giam_gia, phi_van_chuyen, phi_hop, phi_san, phi_san_thuc_te,
          tong_thanh_toan, so_tien_da_thanh_toan, loi_nhuan_rong,
          khach_hang(ten_khach_hang, so_dien_thoai),
          kenh:kenh_ban_hang(ten_kenh)
        `,
        )
        .gte("ngay_tao", dateFrom)
        .lt("ngay_tao", dateTo)
        .eq("tai_khoan_id", session.accountId)
        .order("ngay_tao", { ascending: true }),
      sb
        .from("phieu_nhap")
        .select(
          `
          id, ngay_tao, trang_thai, tong_tien, so_tien_da_thanh_toan,
          nha_cung_cap(ten_nha_cung_cap, so_dien_thoai)
        `,
        )
        .gte("ngay_tao", dateFrom)
        .lt("ngay_tao", dateTo)
        .eq("tai_khoan_id", session.accountId)
        .order("ngay_tao", { ascending: true }),
      sb
        .from("chi_phi_quang_cao")
        .select(
          `
          ngay_chi_phi, so_tien, phi_van_chuyen_tong, phi_hop_don_vi, ghi_chu_ngay,
          kenh:kenh_ban_hang(ten_kenh)
        `,
        )
        .gte("ngay_chi_phi", dateFrom)
        .lt("ngay_chi_phi", dateTo)
        .eq("tai_khoan_id", session.accountId)
        .order("ngay_chi_phi", { ascending: true }),
    ]);

    if (invRes.error)
      throw new Error(`fetch hoa_don_ban: ${invRes.error.message}`);
    if (poRes.error)
      throw new Error(`fetch phieu_nhap: ${poRes.error.message}`);
    if (expRes.error)
      throw new Error(`fetch chi_phi_quang_cao: ${expRes.error.message}`);

    const invoices = invRes.data ?? [];
    const purchaseOrders = poRes.data ?? [];
    const dailyExpenses = expRes.data ?? [];
    const invoiceIds = invoices.map((i) => i.id as number);
    const poIds = purchaseOrders.map((p) => p.id as number);

    // -- FETCH chi tiet --
    const [detRes, podRes] = await Promise.all([
      invoiceIds.length > 0
        ? sb
            .from("chi_tiet_hoa_don")
            .select(
              `
              id_hoa_don, don_vi_ban, so_luong, gia_ban, gia_von_luc_ban,
              san_pham(ma_sp, ten_sp)
            `,
            )
            .in("id_hoa_don", invoiceIds)
            .eq("tai_khoan_id", session.accountId)
        : Promise.resolve({ data: [], error: null }),
      poIds.length > 0
        ? sb
            .from("chi_tiet_nhap")
            .select(
              `
              id_phieu_nhap, so_luong, gia_nhap,
              san_pham(ma_sp, ten_sp)
            `,
            )
            .in("id_phieu_nhap", poIds)
            .eq("tai_khoan_id", session.accountId)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (detRes.error)
      throw new Error(`fetch chi_tiet_hoa_don: ${detRes.error.message}`);
    if (podRes.error)
      throw new Error(`fetch chi_tiet_nhap: ${podRes.error.message}`);

    const invoiceDetails = detRes.data ?? [];
    const poDetails = podRes.data ?? [];

    // -- BUILD dữ liệu báo cáo --

    // Tổng kết tháng
    const totalRevenue = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.tong_thanh_toan ?? 0), 0);
    const totalProfit = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.loi_nhuan_rong ?? 0), 0);
    const totalAdSpend = dailyExpenses.reduce(
      (s, e) => s + Number(e.so_tien ?? 0),
      0,
    );
    const totalShipping = dailyExpenses.reduce(
      (s, e) => s + Number(e.phi_van_chuyen_tong ?? 0),
      0,
    );
    const totalBoxFee = dailyExpenses.reduce(
      (s, e) =>
        s +
        Number(e.phi_hop_don_vi ?? 0) *
          invoices.filter((i) => (i.trang_thai as string) !== "da_huy").length,
      0,
    );
    const totalImport = purchaseOrders.reduce(
      (s, p) => s + Number(p.tong_tien ?? 0),
      0,
    );
    const totalDebt = invoices
      .filter((i) => (i.trang_thai as string) === "cong_no")
      .reduce(
        (s, i) =>
          s +
          (Number(i.tong_thanh_toan ?? 0) -
            Number(i.so_tien_da_thanh_toan ?? 0)),
        0,
      );

    const summarySheet = [
      { "": "BÁO CÁO TỔNG KẾT", " ": monthLabel },
      { "": "", " ": "" },
      { "": "Tổng doanh thu (đơn hoàn thành)", " ": fmtMoney(totalRevenue) },
      { "": "Tổng lợi nhuận ròng", " ": fmtMoney(totalProfit) },
      { "": "Tổng nhập hàng", " ": fmtMoney(totalImport) },
      { "": "Tổng phí quảng cáo", " ": fmtMoney(totalAdSpend) },
      { "": "Tổng phí vận chuyển", " ": fmtMoney(totalShipping) },
      { "": "", " ": "" },
      {
        "": "Số đơn hàng",
        " ": String(
          invoices.filter((i) => (i.trang_thai as string) !== "da_huy").length,
        ),
      },
      {
        "": "Số đơn hủy",
        " ": String(
          invoices.filter((i) => (i.trang_thai as string) === "da_huy").length,
        ),
      },
      { "": "Công nợ khách hàng còn lại", " ": fmtMoney(totalDebt) },
      { "": "Số phiếu nhập", " ": String(purchaseOrders.length) },
    ];

    // Danh sách đơn hàng
    const invoiceSheet = invoices.map((i) => {
      const kh = i.khach_hang as {
        ten_khach_hang?: string;
        so_dien_thoai?: string;
      } | null;
      const kenh = i.kenh as { ten_kenh?: string } | null;
      const cong_no =
        Number(i.tong_thanh_toan ?? 0) - Number(i.so_tien_da_thanh_toan ?? 0);
      return {
        Ngày: fmtDate(i.ngay_tao),
        "Mã HĐ": `#${i.id}`,
        "Khách hàng": kh?.ten_khach_hang ?? "Khách lẻ",
        "SĐT khách": kh?.so_dien_thoai ?? "",
        "Kênh bán": kenh?.ten_kenh ?? "",
        "Tiền hàng": Number(i.tien_hang ?? 0),
        "Giảm giá": Number(i.giam_gia ?? 0),
        "Phí vận chuyển": Number(i.phi_van_chuyen ?? 0),
        "Phí hộp": Number(i.phi_hop ?? 0),
        "Phí sàn": Number(i.phi_san_thuc_te ?? 0),
        "Tổng thanh toán": Number(i.tong_thanh_toan ?? 0),
        "Đã thu": Number(i.so_tien_da_thanh_toan ?? 0),
        "Còn nợ": Math.max(cong_no, 0),
        "Lợi nhuận ròng": Number(i.loi_nhuan_rong ?? 0),
        "Trạng thái": trangThaiHD(i.trang_thai as string),
      };
    });

    // Chi tiết từng mặt hàng trong đơn
    const detailSheet = invoiceDetails.map((d) => {
      const sp = d.san_pham as { ma_sp?: string; ten_sp?: string } | null;
      const inv = invoices.find((i) => i.id === d.id_hoa_don);
      const kenh = inv ? (inv.kenh as { ten_kenh?: string } | null) : null;
      const kh = inv
        ? (inv.khach_hang as { ten_khach_hang?: string } | null)
        : null;
      const thanhTien = Number(d.so_luong) * Number(d.gia_ban);
      const loiNhuan =
        Number(d.so_luong) * (Number(d.gia_ban) - Number(d.gia_von_luc_ban));
      return {
        "Mã HĐ": `#${d.id_hoa_don}`,
        Ngày: fmtDate(inv?.ngay_tao),
        "Kênh bán": kenh?.ten_kenh ?? "",
        "Khách hàng": kh?.ten_khach_hang ?? "Khách lẻ",
        "Mã SP": sp?.ma_sp ?? "",
        "Tên sản phẩm": sp?.ten_sp ?? "",
        "Đơn vị": d.don_vi_ban,
        "Số lượng": Number(d.so_luong),
        "Giá bán": Number(d.gia_ban),
        "Thành tiền": thanhTien,
        "Giá vốn/SP": Number(d.gia_von_luc_ban),
        "Lợi nhuận gộp": loiNhuan,
      };
    });

    // Phiếu nhập hàng
    const poSheet = purchaseOrders.map((p) => {
      const ncc = p.nha_cung_cap as {
        ten_nha_cung_cap?: string;
        so_dien_thoai?: string;
      } | null;
      const cong_no =
        Number(p.tong_tien ?? 0) - Number(p.so_tien_da_thanh_toan ?? 0);
      return {
        "Ngày nhập": fmtDate(p.ngay_tao),
        "Mã phiếu": `PN#${p.id}`,
        "Nhà cung cấp": ncc?.ten_nha_cung_cap ?? "",
        "SĐT NCC": ncc?.so_dien_thoai ?? "",
        "Tổng tiền": Number(p.tong_tien ?? 0),
        "Đã thanh toán": Number(p.so_tien_da_thanh_toan ?? 0),
        "Còn nợ NCC": Math.max(cong_no, 0),
        "Trạng thái": trangThaiPN(p.trang_thai as string),
      };
    });

    // Chi tiết phiếu nhập
    const poDetailSheet = poDetails.map((d) => {
      const sp = d.san_pham as { ma_sp?: string; ten_sp?: string } | null;
      const po = purchaseOrders.find((p) => p.id === d.id_phieu_nhap);
      const ncc = po
        ? (po.nha_cung_cap as { ten_nha_cung_cap?: string } | null)
        : null;
      return {
        "Mã phiếu": `PN#${d.id_phieu_nhap}`,
        "Ngày nhập": fmtDate(po?.ngay_tao),
        "Nhà cung cấp": ncc?.ten_nha_cung_cap ?? "",
        "Mã SP": sp?.ma_sp ?? "",
        "Tên sản phẩm": sp?.ten_sp ?? "",
        "Số lượng": Number(d.so_luong),
        "Giá nhập": Number(d.gia_nhap),
        "Thành tiền": Number(d.so_luong) * Number(d.gia_nhap),
      };
    });

    // Chi phí theo ngày
    const expSheet = dailyExpenses.map((e) => {
      const kenh = e.kenh as { ten_kenh?: string } | null;
      return {
        Ngày: fmtDay(e.ngay_chi_phi),
        Kênh: kenh?.ten_kenh ?? "",
        "Phí quảng cáo": Number(e.so_tien ?? 0),
        "Phí vận chuyển": Number(e.phi_van_chuyen_tong ?? 0),
        "Phí hộp/đơn": Number(e.phi_hop_don_vi ?? 0),
        "Ghi chú": e.ghi_chu_ngay ?? "",
      };
    });

    // -- SNAPSHOT: lưu tổng kết vào bảng bao_cao_chot_so --
    const snapRevenue = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.tong_thanh_toan ?? 0), 0);
    const snapProfit = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.loi_nhuan_rong ?? 0), 0);
    const snapAdSpend = dailyExpenses.reduce(
      (s, e) => s + Number(e.so_tien ?? 0),
      0,
    );
    const snapShipping = dailyExpenses.reduce(
      (s, e) => s + Number(e.phi_van_chuyen_tong ?? 0),
      0,
    );
    const snapImport = purchaseOrders.reduce(
      (s, p) => s + Number(p.tong_tien ?? 0),
      0,
    );
    const snapDebt = invoices
      .filter((i) => (i.trang_thai as string) === "cong_no")
      .reduce(
        (s, i) =>
          s +
          Math.max(
            Number(i.tong_thanh_toan ?? 0) -
              Number(i.so_tien_da_thanh_toan ?? 0),
            0,
          ),
        0,
      );
    const snapPlatformFees = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.phi_san ?? 0), 0);

    // Box fees: phi_hop_don_vi per order per day
    let snapBoxFees = 0;
    dailyExpenses.forEach((e) => {
      const feePerOrder = Number(e.phi_hop_don_vi ?? 0);
      if (feePerOrder === 0) return;
      const expDay =
        typeof e.ngay_chi_phi === "string"
          ? e.ngay_chi_phi
          : String(e.ngay_chi_phi);
      const count = invoices
        .filter((i) => (i.trang_thai as string) !== "da_huy")
        .filter((i) => {
          const invDay = new Date(i.ngay_tao as string)
            .toISOString()
            .split("T")[0];
          return invDay === expDay;
        }).length;
      snapBoxFees += feePerOrder * count;
    });

    // Also include phi_hop from individual invoices
    const snapInvoiceBoxFees = invoices
      .filter((i) => (i.trang_thai as string) !== "da_huy")
      .reduce((s, i) => s + Number(i.phi_hop ?? 0), 0);

    const { error: snapErr } = await sb.from("bao_cao_chot_so").upsert(
      {
        nam: year,
        thang: month,
        doanh_thu: snapRevenue,
        loi_nhuan_gop:
          snapProfit + snapPlatformFees + snapBoxFees + snapInvoiceBoxFees,
        loi_nhuan_rong: snapProfit,
        phi_san: snapPlatformFees,
        phi_quang_cao: snapAdSpend,
        phi_van_chuyen: snapShipping,
        phi_hop: snapBoxFees + snapInvoiceBoxFees,
        tong_nhap_hang: snapImport,
        so_don_hang: invoices.filter(
          (i) => (i.trang_thai as string) !== "da_huy",
        ).length,
        so_don_huy: invoices.filter(
          (i) => (i.trang_thai as string) === "da_huy",
        ).length,
        cong_no_khach: snapDebt,
        tai_khoan_id: session.accountId,
        ngay_chot: new Date().toISOString(),
      },
      { onConflict: "nam,thang,tai_khoan_id" },
    );
    if (snapErr) throw new Error(`insert snapshot: ${snapErr.message}`);

    // -- DELETE (sau khi đã build dữ liệu) --
    if (invoiceIds.length > 0) {
      const { error: e } = await sb
        .from("chi_tiet_hoa_don")
        .delete()
        .in("id_hoa_don", invoiceIds)
        .eq("tai_khoan_id", session.accountId);
      if (e) throw new Error(`delete chi_tiet_hoa_don: ${e.message}`);
    }

    const { error: invDelErr } = await sb
      .from("hoa_don_ban")
      .delete()
      .gte("ngay_tao", dateFrom)
      .lt("ngay_tao", dateTo)
      .eq("tai_khoan_id", session.accountId);
    if (invDelErr) throw new Error(`delete hoa_don_ban: ${invDelErr.message}`);

    const { error: ledDelErr } = await sb
      .from("lich_su_kho")
      .delete()
      .gte("ngay_tao", dateFrom)
      .lt("ngay_tao", dateTo)
      .eq("tai_khoan_id", session.accountId);
    if (ledDelErr) throw new Error(`delete lich_su_kho: ${ledDelErr.message}`);

    if (poIds.length > 0) {
      const { error: e } = await sb
        .from("chi_tiet_nhap")
        .delete()
        .in("id_phieu_nhap", poIds)
        .eq("tai_khoan_id", session.accountId);
      if (e) throw new Error(`delete chi_tiet_nhap: ${e.message}`);
    }

    const { error: poDelErr } = await sb
      .from("phieu_nhap")
      .delete()
      .gte("ngay_tao", dateFrom)
      .lt("ngay_tao", dateTo)
      .eq("tai_khoan_id", session.accountId);
    if (poDelErr) throw new Error(`delete phieu_nhap: ${poDelErr.message}`);

    const { error: expDelErr } = await sb
      .from("chi_phi_quang_cao")
      .delete()
      .gte("ngay_chi_phi", dateFrom)
      .lt("ngay_chi_phi", dateTo)
      .eq("tai_khoan_id", session.accountId);
    if (expDelErr)
      throw new Error(`delete chi_phi_quang_cao: ${expDelErr.message}`);

    // -- BUILD EXCEL --
    const wb = XLSX.utils.book_new();

    const addSheet = (name: string, rows: Record<string, unknown>[]) => {
      const ws =
        rows.length > 0
          ? XLSX.utils.json_to_sheet(rows)
          : XLSX.utils.aoa_to_sheet([["(Không có dữ liệu)"]]);
      XLSX.utils.book_append_sheet(wb, ws, name);
    };

    addSheet("Tong ket thang", summarySheet);
    addSheet("Don hang", invoiceSheet);
    addSheet("Chi tiet hang ban", detailSheet);
    addSheet("Phieu nhap hang", poSheet);
    addSheet("Chi tiet nhap hang", poDetailSheet);
    addSheet("Chi phi theo ngay", expSheet);

    const buf = new Uint8Array(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
    );
    const filename = `chot-so-${dateFrom.slice(0, 7)}.xlsx`;

    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Lỗi không xác định";
    return NextResponse.json(
      { message: `Lỗi khi thực hiện chốt sổ: ${msg}` },
      { status: 500 },
    );
  }
}
