import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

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
  const sb = supabaseAdmin();
  const url = new URL(req.url);
  const mode = (url.searchParams.get("mode") as "all" | "day" | "month" | "year") || "all";
  const day = url.searchParams.get("day") ?? "";
  const month = url.searchParams.get("month") ?? "";
  const year = url.searchParams.get("year") ?? "";

  const { data: invoices, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("tong_thanh_toan, phi_san, loi_nhuan_rong, trang_thai, ngay_tao");
  if (invErr) return NextResponse.json({ message: invErr.message }, { status: 500 });

  const filteredInvoices = (invoices ?? []).filter((i) =>
    matchesDate(i.ngay_tao, mode, day, month, year)
  );
  const success = filteredInvoices.filter((i) => i.trang_thai !== "da_huy");

  const revenue = success.reduce((s, i) => s + Number(i.tong_thanh_toan ?? 0), 0);
  const platformFees = success.reduce((s, i) => s + Number(i.phi_san ?? 0), 0);
  const netProfit = success.reduce((s, i) => s + Number(i.loi_nhuan_rong ?? 0), 0);

  // Gross profit: (Revenue - COGS) = netProfit + platformFees
  const grossProfit = netProfit + platformFees;

  const { data: taxSettings, error: taxErr } = await sb
    .from("cai_dat_he_thong")
    .select("nguong_thue, phan_tram_thue")
    .order("ngay_cap_nhat", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (taxErr) return NextResponse.json({ message: taxErr.message }, { status: 500 });

  const taxRate = Number(taxSettings?.phan_tram_thue ?? 1.5);
  const taxableRevenue = revenue;
  const outputTax = Math.round((taxableRevenue * taxRate) / 100);

  const { data: receipts, error: poErr } = await sb
    .from("phieu_nhap")
    .select("tong_tien, ngay_tao");
  if (poErr) return NextResponse.json({ message: poErr.message }, { status: 500 });
  const filteredReceipts = (receipts ?? []).filter((r) =>
    matchesDate(r.ngay_tao, mode, day, month, year)
  );
  const taxableImport = filteredReceipts.reduce((s, r) => s + Number(r.tong_tien ?? 0), 0);
  const inputTax = Math.round((taxableImport * taxRate) / 100);

  // Fetch daily expenses (ad spend and shipping)
  const { data: dailyExpenses, error: expErr } = await sb
    .from("chi_phi_quang_cao")
    .select("so_tien, phi_van_chuyen_tong, phi_hop_don_vi, ngay_chi_phi");
  if (expErr) return NextResponse.json({ message: expErr.message }, { status: 500 });

  const filteredExpenses = (dailyExpenses ?? []).filter((e) =>
    matchesDate(e.ngay_chi_phi, mode, day, month, year)
  );
  const totalAdSpend = filteredExpenses.reduce((s, e) => s + Number(e.so_tien ?? 0), 0);
  const totalShipping = filteredExpenses.reduce((s, e) => s + Number(e.phi_van_chuyen_tong ?? 0), 0);
  const totalBoxFees = filteredExpenses.reduce((s, e) => s + Number(e.phi_hop_don_vi ?? 0), 0);

  // Net Profit = (Revenue - COGS - Channel Fees) - (Daily Ad Spend + Daily Shipping + Daily Box Fees)
  // Since loi_nhuan_rong already includes Channel Fees deduction, we only subtract daily expenses
  const adjustedNetProfit = netProfit - totalAdSpend - totalShipping - totalBoxFees;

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

