import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

function matchesDate(
  isoDate: string | null | undefined,
  mode: "all" | "day" | "month" | "year",
  day: string,
  month: string,
  year: string
) {
  if (!isoDate) return false;
  if (mode === "all") return true;
  const d = new Date(isoDate);
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  if (mode === "day") return !day || `${yyyy}-${mm}-${dd}` === day;
  if (mode === "month") return !month || `${yyyy}-${mm}` === month;
  return !year || yyyy === year;
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const sb = supabaseAdmin();
  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as "all" | "day" | "month" | "year") || "all";
  const day = url.searchParams.get("day") ?? "";
  const month = url.searchParams.get("month") ?? "";
  const year = url.searchParams.get("year") ?? "";
  const channelId = url.searchParams.get("channelId");

  const { data: invoices, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("tong_thanh_toan, phi_san, phi_san_thuc_te, phi_hop, loi_nhuan_rong, trang_thai, ngay_tao, id_kenh")
    .eq("tai_khoan_id", session.accountId);
  if (invErr) return NextResponse.json({ message: invErr.message }, { status: 500 });

  const filteredInvoices = (invoices ?? []).filter((i) => {
    const dateMatch = matchesDate(i.ngay_tao, mode, day, month, year);
    const channelMatch = !channelId || i.id_kenh === Number(channelId);
    return dateMatch && channelMatch;
  });
  const success = filteredInvoices.filter((i) => i.trang_thai !== "da_huy");

  const revenue = success.reduce((s, i) => s + Number(i.tong_thanh_toan ?? 0), 0);
  const platformFees = success.reduce((s, i) => s + Number(i.phi_san ?? 0), 0);
  const packagingFees = success.reduce((s, i) => s + Number(i.phi_hop ?? 0), 0);
  const netProfitFromDB = success.reduce((s, i) => s + Number(i.loi_nhuan_rong ?? 0), 0);

  // Fetch current channel rates for fallback
  const { data: channels, error: chErr } = await sb
    .from("kenh_ban_hang")
    .select("id, phan_tram_phi")
    .eq("tai_khoan_id", session.accountId);
  if (chErr) return NextResponse.json({ message: chErr.message }, { status: 500 });

  const channelRateById = new Map<number, number>(
    (channels ?? []).map((ch) => [Number(ch.id), Number(ch.phan_tram_phi ?? 0)])
  );

  // Gross profit calculation: (Revenue - COGS)
  // loi_nhuan_rong is stored as: (Revenue - COGS) - phiSan - phiHop
  // So to get gross profit, we need to add back the fees that were deducted
  // IMPORTANT: We must use the fees that were ACTUALLY deducted when loi_nhuan_rong was calculated
  // The fees deducted were based on the channel rate at order time, not the stored phi_san value
  // Recalculate the fees that were actually deducted from profit
  // For each invoice, calculate: (tienHang + phiHop - giamGia) * channelRate / 100
  // This matches the calculation in invoice creation (line 130 in invoices/route.ts)
  const feesDeductedFromProfit = success.reduce((s, i) => {
    const savedRate = i.phi_san_thuc_te !== null && i.phi_san_thuc_te !== undefined 
      ? Number(i.phi_san_thuc_te) 
      : (channelRateById.get(Number(i.id_kenh)) ?? 0);
    // Reconstruct the base amount before fee deduction
    // tong_thanh_toan = tienHang + phiHop - giamGia - phiSan
    // So tienHang + phiHop - giamGia = tong_thanh_toan + phiSan
    const baseForFeeCalc = Number(i.tong_thanh_toan) + Number(i.phi_san ?? 0);
    const feeDeducted = Math.round((baseForFeeCalc * savedRate) / 100);
    return s + feeDeducted + Number(i.phi_hop ?? 0);
  }, 0);

  // Gross profit = loi_nhuan_rong + fees that were deducted
  const grossProfit = netProfitFromDB + feesDeductedFromProfit;

  const { data: taxSettings, error: taxErr } = await sb
    .from("cai_dat_he_thong")
    .select("nguong_thue, phan_tram_thue")
    .eq("tai_khoan_id", session.accountId)
    .order("ngay_cap_nhat", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (taxErr) return NextResponse.json({ message: taxErr.message }, { status: 500 });

  const taxRate = Number(taxSettings?.phan_tram_thue ?? 1.5);
  const taxableRevenue = revenue;
  const outputTax = Math.round((taxableRevenue * taxRate) / 100);

  const { data: receipts, error: poErr } = await sb
    .from("phieu_nhap")
    .select("tong_tien, ngay_tao")
    .eq("tai_khoan_id", session.accountId);
  if (poErr) return NextResponse.json({ message: poErr.message }, { status: 500 });
  const filteredReceipts = (receipts ?? []).filter((r) =>
    matchesDate(r.ngay_tao, mode, day, month, year)
  );
  const taxableImport = filteredReceipts.reduce((s, r) => s + Number(r.tong_tien ?? 0), 0);
  const inputTax = Math.round((taxableImport * taxRate) / 100);

  // Fetch daily expenses (ad spend and shipping)
  const { data: dailyExpenses, error: expErr } = await sb
    .from("chi_phi_quang_cao")
    .select("so_tien, phi_van_chuyen_tong, phi_hop_don_vi, ngay_chi_phi, id_kenh")
    .eq("tai_khoan_id", session.accountId);
  if (expErr) return NextResponse.json({ message: expErr.message }, { status: 500 });

  const filteredExpenses = (dailyExpenses ?? []).filter((e) => {
    const dateMatch = matchesDate(e.ngay_chi_phi, mode, day, month, year);
    const channelMatch = !channelId || e.id_kenh === Number(channelId);
    return dateMatch && channelMatch;
  });
  const totalAdSpend = filteredExpenses.reduce((s, e) => s + Number(e.so_tien ?? 0), 0);
  const totalShipping = filteredExpenses.reduce((s, e) => s + Number(e.phi_van_chuyen_tong ?? 0), 0);

  // Calculate total box fees: phi_hop_don_vi is a PER-ORDER rate, multiply by order count
  // Global Aggregation: Loop through all daily expense entries and multiply each phi_hop_don_vi
  // by the order count of its respective channel and date, then sum them up
  const totalBoxFees = (() => {
    let total = 0;

    // For each filtered expense entry (based on date filter)
    filteredExpenses.forEach((e) => {
      const boxFeePerOrder = Number(e.phi_hop_don_vi ?? 0);
      
      // Count orders for this specific channel and date
      const orderCount = success.filter((i) => {
        const invoiceDate = new Date(i.ngay_tao).toISOString().split('T')[0];
        
        // Date matching
        let dateMatch = false;
        if (mode === "all") {
          dateMatch = invoiceDate === e.ngay_chi_phi;
        } else if (mode === "day" && day) {
          dateMatch = invoiceDate === day && invoiceDate === e.ngay_chi_phi;
        } else if (mode === "month" && month) {
          dateMatch = invoiceDate.substring(0, 7) === month && invoiceDate.substring(0, 7) === e.ngay_chi_phi.substring(0, 7);
        } else if (mode === "year" && year) {
          dateMatch = invoiceDate.substring(0, 4) === year && invoiceDate.substring(0, 4) === e.ngay_chi_phi.substring(0, 4);
        }
        
        // Channel matching: if channelId is null, include all channels
        const channelMatch = !channelId || Number(i.id_kenh) === Number(channelId);
        
        return dateMatch && channelMatch;
      }).length;

      total += boxFeePerOrder * orderCount;
    });

    return total;
  })();

  // For net profit calculation, we need to recalculate platformFees using the saved rate (phi_san_thuc_te)
  // to ensure historical data is protected when channel fees change
  // Recalculate platform fees using saved rate (phi_san_thuc_te) if available, otherwise use current rate
  const historicalPlatformFees = success.reduce((s, i) => {
    const savedRate = i.phi_san_thuc_te !== null && i.phi_san_thuc_te !== undefined 
      ? Number(i.phi_san_thuc_te) 
      : (channelRateById.get(Number(i.id_kenh)) ?? 0);
    // Calculate fee based on the rate at time of order
    // We need the original revenue before fee deduction, which is roughly: tong_thanh_toan + phi_san + phi_hop - giam_gia
    // For simplicity, we use the stored phi_san as the base and adjust if rates changed
    // If phi_san_thuc_te differs from current calculation, we adjust
    const currentRate = channelRateById.get(Number(i.id_kenh)) ?? 0;
    const originalRevenue = Number(i.tong_thanh_toan) + Number(i.phi_san ?? 0) + Number(i.phi_hop ?? 0);
    const recalculatedFee = Math.round((originalRevenue * savedRate) / 100);
    return s + recalculatedFee;
  }, 0);

  // Net Profit = grossProfit - historicalPlatformFees - totalAdSpend - totalShipping - totalBoxFees
  const adjustedNetProfit = grossProfit - historicalPlatformFees - totalAdSpend - totalShipping - totalBoxFees;

  return NextResponse.json({
    revenue,
    grossProfit,
    platformFees,
    netProfit: adjustedNetProfit,
    totalAdSpend,
    totalShipping,
    totalBoxFees,
    taxThreshold: Number(taxSettings?.nguong_thue ?? 3000000000),
    taxRate,
    totalOrders: success.length,
    taxableRevenue,
    taxableImport,
    outputTax,
    inputTax,
    totalTax: Math.max(outputTax - inputTax, 0),
  });
}

