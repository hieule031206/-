"use client";

import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { CurrencyInput } from "@/components/currency-input";
import { SearchWithSuggestions } from "@/components/search-with-suggestions";
import { TimeFilter } from "@/components/time-filter";
import { GlobalFilterBar } from "@/components/global-filter-bar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoneyViWithUnit } from "@/lib/currency";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createBrowserClient } from "@/lib/supabase/client";

type DailyExpense = {
  id: number;
  ngay_chi_phi: string;
  so_tien: number;
  phi_van_chuyen_tong: number;
  phi_hop_don_vi: number;
  ghi_chu: string | null;
  ghi_chu_ngay: string | null;
  id_kenh: number;
};

type Order = {
  id: string;
  customer: string;
  channel: string;
  total: number;
  profit: number;
  packagingFee: number;
  phi_san_thuc_te?: number | null;
  createdAt: string;
  status: "Đã thanh toán" | "Còn nợ" | "Đã hủy";
};

type DbInvoice = {
  id: number;
  ngay_tao: string;
  trang_thai: string;
  tong_thanh_toan: number;
  loi_nhuan_rong?: number;
  phi_hop?: number;
  phi_san_thuc_te?: number | null;
  id_khach_hang: number;
  id_kenh: number;
  id_nguoi_tao: number;
  khach_hang: { ten_khach_hang: string } | null;
  kenh: { ten_kenh: string } | null;
};

type InvoiceDetailItem = {
  productId: number;
  productName: string;
  quantity: number;
  saleUnit: string;
  unitPrice: number;
  subtotal: number;
};

type InvoiceDetail = {
  id: number;
  date: string;
  customerName: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  items: InvoiceDetailItem[];
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null,
  );
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<InvoiceDetail | null>(null);
  const [payingDebt, setPayingDebt] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [dateMode, setDateMode] = useState<"all" | "day" | "month" | "year">(
    "all",
  );
  const [dayFilter, setDayFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [yearFilter, setYearFilter] = useState(
    String(new Date().getFullYear()),
  );
  const [channelFilter, setChannelFilter] = useState<number | null>(null);
  const [dailyFinanceDate, setDailyFinanceDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [dailyFinanceChannelId, setDailyFinanceChannelId] = useState<
    number | null
  >(null);
  const [dailyAdSpend, setDailyAdSpend] = useState(0);
  const [dailyShippingTotal, setDailyShippingTotal] = useState(0);
  const [dailyBoxFeePerOrder, setDailyBoxFeePerOrder] = useState(0);
  const [dailyNote, setDailyNote] = useState("");
  const [dailyExpenses, setDailyExpenses] = useState<DailyExpense[]>([]);
  const [channels, setChannels] = useState<
    { id: number; ten_kenh: string; phan_tram_phi: number }[]
  >([]);
  const [syncing, setSyncing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "CONNECTED" | "DISCONNECTED" | "ERROR"
  >("DISCONNECTED");

  // Function to fetch orders (used for initial load and manual sync)
  const fetchOrders = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/invoices", { cache: "no-store" });
      if (!res.ok) return;
      const rows = (await res.json()) as DbInvoice[];
      setOrders(
        rows.map((r) => ({
          id: String(r.id),
          customer: r.khach_hang?.ten_khach_hang || "-",
          channel: r.kenh?.ten_kenh || String(r.id_kenh),
          total: Number(r.tong_thanh_toan ?? 0),
          profit: Number(r.loi_nhuan_rong ?? 0),
          packagingFee: Number(r.phi_hop ?? 0),
          phi_san_thuc_te: r.phi_san_thuc_te,
          createdAt: r.ngay_tao,
          status:
            r.trang_thai === "da_huy"
              ? "Đã hủy"
              : r.trang_thai === "cong_no"
                ? "Còn nợ"
                : "Đã thanh toán",
        })),
      );
      toast.success("Đã đồng bộ danh sách đơn hàng");
    } catch (error) {
      console.error("Failed to fetch orders:", error);
      toast.error("Không thể tải danh sách đơn hàng");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Supabase Realtime subscription for hoa_don_ban table
  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase
      .channel("hoa_don_ban_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "hoa_don_ban",
        },
        (payload) => {
          // Realtime event received
          switch (payload.eventType) {
            case "INSERT":
              // Add new order to the list
              const newRecord = payload.new as any;
              setOrders((prev) => [
                {
                  id: String(newRecord.id),
                  customer: newRecord.khach_hang?.ten_khach_hang || "-",
                  channel:
                    newRecord.kenh?.ten_kenh || String(newRecord.id_kenh),
                  total: Number(newRecord.tong_thanh_toan ?? 0),
                  profit: Number(newRecord.loi_nhuan_rong ?? 0),
                  packagingFee: Number(newRecord.phi_hop ?? 0),
                  phi_san_thuc_te: newRecord.phi_san_thuc_te,
                  createdAt: newRecord.ngay_tao,
                  status:
                    newRecord.trang_thai === "da_huy"
                      ? "Đã hủy"
                      : newRecord.trang_thai === "cong_no"
                        ? "Còn nợ"
                        : "Đã thanh toán",
                },
                ...prev,
              ]);
              break;
            case "UPDATE":
              // Update existing order
              const updatedRecord = payload.new as any;
              setOrders((prev) =>
                prev.map((order) =>
                  order.id === String(updatedRecord.id)
                    ? {
                        ...order,
                        total: Number(updatedRecord.tong_thanh_toan ?? 0),
                        profit: Number(updatedRecord.loi_nhuan_rong ?? 0),
                        packagingFee: Number(updatedRecord.phi_hop ?? 0),
                        phi_san_thuc_te: updatedRecord.phi_san_thuc_te,
                        status:
                          updatedRecord.trang_thai === "da_huy"
                            ? "Đã hủy"
                            : updatedRecord.trang_thai === "cong_no"
                              ? "Còn nợ"
                              : "Đã thanh toán",
                      }
                    : order,
                ),
              );
              break;
            case "DELETE":
              // Remove order from the list
              const deletedId = payload.old.id;
              setOrders((prev) =>
                prev.filter((order) => order.id !== String(deletedId)),
              );
              break;
          }
        },
      )
      .subscribe((status) => {
        // Realtime subscription status
        if (status === "SUBSCRIBED") {
          setConnectionStatus("CONNECTED");
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setConnectionStatus("ERROR");
        }
      });

    return () => {
      // Cleaning up Realtime subscription
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/channels", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        id: number;
        ten_kenh: string;
        phan_tram_phi: number;
      }[];
      if (cancelled) return;
      setChannels(data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch all daily expenses for metric calculations
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/daily-expenses/all", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as DailyExpense[];
        if (!cancelled) {
          setDailyExpenses(data);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (dateMode === "day" && dayFilter) {
      setDailyFinanceDate(dayFilter);
    }
    if (channelFilter && !dailyFinanceChannelId) {
      setDailyFinanceChannelId(channelFilter);
    }
  }, [dateMode, dayFilter, channelFilter, dailyFinanceChannelId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!dailyFinanceDate || !dailyFinanceChannelId) {
        setDailyAdSpend(0);
        setDailyShippingTotal(0);
        setDailyNote("");
        return;
      }

      const qs = new URLSearchParams({
        channelId: String(dailyFinanceChannelId),
        date: dailyFinanceDate,
      });
      const res = await fetch(`/api/daily-expenses?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as DailyExpense[];
        if (!cancelled && data.length > 0) {
          setDailyAdSpend(Number(data[0].so_tien) || 0);
          setDailyShippingTotal(Number(data[0].phi_van_chuyen_tong) || 0);
          setDailyBoxFeePerOrder(Number(data[0].phi_hop_don_vi) || 0);
          setDailyNote(data[0].ghi_chu_ngay || "");
        } else if (!cancelled) {
          setDailyAdSpend(0);
          setDailyShippingTotal(0);
          setDailyBoxFeePerOrder(0);
          setDailyNote("");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dailyFinanceDate, dailyFinanceChannelId]);

  // Sync daily finance channel with global channel filter
  useEffect(() => {
    if (dateMode === "day" && dayFilter) {
      setDailyFinanceDate(dayFilter);
    }
    if (channelFilter && !dailyFinanceChannelId) {
      setDailyFinanceChannelId(channelFilter);
    }
  }, [dateMode, dayFilter, channelFilter, dailyFinanceChannelId]);

  const saveDailyExpense = async () => {
    // Use global filter values if daily finance values are not set
    const channelId = dailyFinanceChannelId || channelFilter;
    const date =
      dailyFinanceDate ||
      (dateMode === "day" ? dayFilter : new Date().toISOString().split("T")[0]);

    if (!channelId || !date) {
      toast.error("Vui lòng chọn kênh và ngày trong bộ lọc.");
      return;
    }

    const res = await fetch("/api/daily-expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId,
        date,
        adSpend: dailyAdSpend,
        shippingTotal: dailyShippingTotal,
        boxFeePerOrder: dailyBoxFeePerOrder,
        note: dailyNote,
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      toast.error(data?.message || "Lưu chi phí ngày thất bại.");
      return;
    }
    toast.success("Đã lưu chi phí ngày.");
  };

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const d = new Date(order.createdAt);
      const yyyy = String(d.getFullYear());
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dayValue = `${yyyy}-${mm}-${dd}`;
      const monthValue = `${yyyy}-${mm}`;

      const textOk =
        !q ||
        order.id.toLowerCase().includes(q) ||
        order.customer.toLowerCase().includes(q);
      const dateOk =
        dateMode === "all"
          ? true
          : dateMode === "day"
            ? !dayFilter || dayFilter === dayValue
            : dateMode === "month"
              ? !monthFilter || monthFilter === monthValue
              : !yearFilter || yearFilter === yyyy;
      const channelOk =
        !channelFilter ||
        channels.some(
          (ch) => ch.id === channelFilter && ch.ten_kenh === order.channel,
        );
      return textOk && dateOk && channelOk;
    });
  }, [
    orders,
    searchTerm,
    dateMode,
    dayFilter,
    monthFilter,
    yearFilter,
    channelFilter,
    channels,
  ]);

  const summary = useMemo(() => {
    const active = filteredOrders.filter((o) => o.status !== "Đã hủy");
    const totalRevenue = active.reduce((s, o) => s + o.total, 0);
    const totalProfit = active.reduce((s, o) => s + Number(o.profit || 0), 0);
    const totalPackagingFees = active.reduce(
      (s, o) => s + Number(o.packagingFee || 0),
      0,
    );

    // Calculate total expenses for the selected filter from chi_phi_quang_cao table
    let totalAdSpend = 0;
    let totalShipping = 0;

    // Filter expenses based on global filter
    const filteredExpenses = dailyExpenses.filter((exp) => {
      const expDate = exp.ngay_chi_phi;
      const expChannelId = exp.id_kenh;

      // Date filter
      let dateMatch = false;
      if (dateMode === "all") {
        dateMatch = true;
      } else if (dateMode === "day" && dayFilter) {
        dateMatch = expDate === dayFilter;
      } else if (dateMode === "month" && monthFilter) {
        const expMonth = expDate.substring(0, 7);
        dateMatch = expMonth === monthFilter;
      } else if (dateMode === "year" && yearFilter) {
        const expYear = expDate.substring(0, 4);
        dateMatch = expYear === yearFilter;
      }

      // Channel filter
      const channelMatch = !channelFilter || expChannelId === channelFilter;

      return dateMatch && channelMatch;
    });

    totalAdSpend = filteredExpenses.reduce(
      (s, e) => s + Number(e.so_tien || 0),
      0,
    );
    totalShipping = filteredExpenses.reduce(
      (s, e) => s + Number(e.phi_van_chuyen_tong || 0),
      0,
    );

    // Calculate total box fees: phi_hop_don_vi is a PER-ORDER rate, multiply by order count
    // Global Aggregation: Loop through all daily expense entries and multiply each phi_hop_don_vi
    // by the order count of its respective channel and date, then sum them up
    const totalBoxFees = (() => {
      let total = 0;

      // For each filtered expense entry (based on date filter)
      filteredExpenses.forEach((e) => {
        const boxFeePerOrder = Number(e.phi_hop_don_vi ?? 0);

        // Count orders for this specific channel and date
        const orderCount = active.filter((o) => {
          const orderDate = new Date(o.createdAt).toISOString().split("T")[0];
          const orderChannel = channels.find(
            (ch) => ch.ten_kenh === o.channel,
          )?.id;

          // Date matching
          let dateMatch = false;
          if (dateMode === "all") {
            dateMatch = orderDate === e.ngay_chi_phi;
          } else if (dateMode === "day" && dayFilter) {
            dateMatch = orderDate === dayFilter && orderDate === e.ngay_chi_phi;
          } else if (dateMode === "month" && monthFilter) {
            dateMatch =
              orderDate.substring(0, 7) === monthFilter &&
              orderDate.substring(0, 7) === e.ngay_chi_phi.substring(0, 7);
          } else if (dateMode === "year" && yearFilter) {
            dateMatch =
              orderDate.substring(0, 4) === yearFilter &&
              orderDate.substring(0, 4) === e.ngay_chi_phi.substring(0, 4);
          }

          // Channel matching: if channelFilter is null, include all channels
          const channelMatch =
            !channelFilter || Number(orderChannel) === Number(e.id_kenh);

          return dateMatch && channelMatch;
        }).length;

        total += boxFeePerOrder * orderCount;
      });

      // Fallback: If no saved daily expenses found for the filter, use current input value
      if (filteredExpenses.length === 0 && dailyBoxFeePerOrder > 0) {
        const orderCount = active.filter((o) => {
          const orderDate = new Date(o.createdAt).toISOString().split("T")[0];

          // Date matching
          let dateMatch = false;
          if (dateMode === "all") {
            dateMatch = true;
          } else if (dateMode === "day" && dayFilter) {
            dateMatch = orderDate === dayFilter;
          } else if (dateMode === "month" && monthFilter) {
            dateMatch = orderDate.substring(0, 7) === monthFilter;
          } else if (dateMode === "year" && yearFilter) {
            dateMatch = orderDate.substring(0, 4) === yearFilter;
          }

          // Channel matching
          const orderChannel = channels.find(
            (ch) => ch.ten_kenh === o.channel,
          )?.id;
          const channelMatch =
            !channelFilter || Number(orderChannel) === Number(channelFilter);

          return dateMatch && channelMatch;
        }).length;

        total = dailyBoxFeePerOrder * orderCount;
      }

      return total;
    })();

    // Net Profit = (Revenue - COGS) - (Channel Fees + Ad Spend + Shipping + Box Fees)
    // Using loi_nhuan_rong from database which is (Revenue - COGS - Channel Fees - Packaging Fee)
    // We need to add back channel fees and packaging fee, then subtract all operating expenses
    const totalChannelFees = active.reduce((s, o) => {
      // Use saved phi_san_thuc_te if available (historical data), otherwise fallback to current channel rate
      const savedFeeRate =
        o.phi_san_thuc_te !== null && o.phi_san_thuc_te !== undefined
          ? Number(o.phi_san_thuc_te)
          : null;
      const channel = channels.find((ch) => ch.ten_kenh === o.channel);
      const feePercent =
        savedFeeRate !== null
          ? savedFeeRate
          : channel
            ? channel.phan_tram_phi || 0
            : 0;
      return s + (Number(o.total) * feePercent) / 100;
    }, 0);

    // grossProfit = (Revenue - COGS) = loi_nhuan_rong + channelFees + packagingFees
    const grossProfit = totalProfit + totalChannelFees + totalPackagingFees;

    // netProfit = grossProfit - channelFees - adSpend - shipping - boxFees
    const netProfit =
      grossProfit -
      totalChannelFees -
      totalAdSpend -
      totalShipping -
      totalBoxFees;

    return {
      totalOrders: active.length,
      totalProfit,
      totalRevenue,
      netProfit,
      totalAdSpend,
      totalShipping,
      totalBoxFees: totalBoxFees,
    };
  }, [
    filteredOrders,
    dateMode,
    dayFilter,
    monthFilter,
    yearFilter,
    channelFilter,
    dailyExpenses,
    dailyBoxFeePerOrder,
  ]);

  const orderSuggestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return orders
      .filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((o) => ({
        key: o.id,
        item: o,
        label: `Hóa đơn #${o.id}`,
        hint: `Khách: ${o.customer}`,
      }));
  }, [orders, searchTerm]);

  const confirmCancelOrder = () => {
    if (!cancelTargetId) return;
    void (async () => {
      const res = await fetch(`/api/invoices/${cancelTargetId}/cancel`, {
        method: "POST",
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((item) =>
            item.id === cancelTargetId ? { ...item, status: "Đã hủy" } : item,
          ),
        );
      }
      setCancelTargetId(null);
    })();
  };

  const openDetailModal = (orderId: string) => {
    setSelectedInvoiceId(orderId);
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);

    void (async () => {
      const res = await fetch(`/api/invoices/${orderId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setDetailError(data?.message || "Không tải được chi tiết hóa đơn.");
        setDetailLoading(false);
        return;
      }
      const data = (await res.json()) as InvoiceDetail;
      setDetailData(data);
      setPayAmount(Math.max(data.debtAmount, 0));
      setDetailLoading(false);
    })();
  };

  const submitDebtPayment = () => {
    if (!detailData || payAmount <= 0 || detailData.debtAmount <= 0) return;
    setPayingDebt(true);
    void (async () => {
      const res = await fetch(`/api/invoices/${detailData.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: payAmount }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setDetailError(data?.message || "Không thể thanh toán công nợ.");
        setPayingDebt(false);
        return;
      }
      const data = (await res.json()) as {
        da_thanh_toan: number;
        cong_no: number;
        trang_thai: string;
      };
      setDetailData((prev) =>
        prev
          ? {
              ...prev,
              amountPaid: data.da_thanh_toan,
              debtAmount: data.cong_no,
              status: data.trang_thai,
            }
          : prev,
      );
      setOrders((prev) =>
        prev.map((item) =>
          item.id === String(detailData.id)
            ? {
                ...item,
                status:
                  data.trang_thai === "cong_no" ? "Còn nợ" : "Đã thanh toán",
              }
            : item,
        ),
      );
      setPayAmount(data.cong_no);
      setPayingDebt(false);
    })();
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        {/* Unified Global Filter Bar */}
        <div className="flex items-center justify-between gap-3">
          <GlobalFilterBar
            dateMode={dateMode}
            onDateModeChange={setDateMode}
            dayFilter={dayFilter}
            onDayFilterChange={setDayFilter}
            monthFilter={monthFilter}
            onMonthFilterChange={setMonthFilter}
            yearFilter={yearFilter}
            onYearFilterChange={setYearFilter}
            channelFilter={channelFilter}
            onChannelFilterChange={setChannelFilter}
            channels={channels}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchOrders}
            disabled={syncing}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Đang đồng bộ..." : "Đồng bộ"}
          </Button>
        </div>
        {/* Connection Status Indicator */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-600">Trạng thái kết nối:</span>
          <Badge
            variant={
              connectionStatus === "CONNECTED" ? "default" : "destructive"
            }
            className={
              connectionStatus === "CONNECTED"
                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                : "bg-red-100 text-red-700 hover:bg-red-100"
            }
          >
            {connectionStatus === "CONNECTED" ? "Đã kết nối" : "Ngắt kết nối"}
          </Badge>
        </div>

        {/* Unified Financial Metric Cards - 6 Cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card className="border-blue-200 bg-blue-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-blue-900">Tổng doanh thu</p>
              <p className="text-xl font-bold text-blue-700">
                {formatMoneyViWithUnit(summary.totalRevenue)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-emerald-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-emerald-900">Lợi nhuận ròng</p>
              <p className="text-xl font-bold text-emerald-700">
                {formatMoneyViWithUnit(summary.netProfit)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-amber-200 bg-amber-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-amber-900">Lãi thu nhập</p>
              <p className="text-xl font-bold text-amber-700">
                {formatMoneyViWithUnit(summary.totalProfit)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-red-200 bg-red-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-red-900">Tổng phí quảng cáo</p>
              <p className="text-xl font-bold text-red-700">
                {formatMoneyViWithUnit(summary.totalAdSpend)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-purple-200 bg-purple-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-purple-900">Tổng phí vận chuyển</p>
              <p className="text-xl font-bold text-purple-700">
                {formatMoneyViWithUnit(summary.totalShipping)}
              </p>
            </CardContent>
          </Card>
          <Card className="border-orange-200 bg-orange-50/60">
            <CardContent className="p-3">
              <p className="text-sm text-orange-900">Tổng phí hộp/đơn</p>
              <p className="text-xl font-bold text-orange-700">
                {formatMoneyViWithUnit(summary.totalBoxFees)}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quản lý Chi phí Ngày</CardTitle>
            <p className="text-xs text-slate-500">
              {channelFilter
                ? `Kênh: ${channels.find((ch) => ch.id === channelFilter)?.ten_kenh}`
                : "Tất cả kênh"}{" "}
              -{" "}
              {dateMode === "day" && dayFilter
                ? `Ngày: ${dayFilter}`
                : dateMode === "month" && monthFilter
                  ? `Tháng: ${monthFilter}`
                  : dateMode === "year" && yearFilter
                    ? `Năm: ${yearFilter}`
                    : "Tất cả thời gian"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <Label>Phí quảng cáo (VND)</Label>
                <CurrencyInput
                  value={dailyAdSpend}
                  onValueChange={setDailyAdSpend}
                />
              </div>
              <div className="space-y-1">
                <Label>Tổng phí vận chuyển ngày (VND)</Label>
                <CurrencyInput
                  value={dailyShippingTotal}
                  onValueChange={setDailyShippingTotal}
                />
              </div>
              <div className="space-y-1">
                <Label>Phí hộp/đơn (VND)</Label>
                <CurrencyInput
                  value={dailyBoxFeePerOrder}
                  onValueChange={setDailyBoxFeePerOrder}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Ghi chú</Label>
              <Input
                value={dailyNote}
                onChange={(e) => setDailyNote(e.target.value)}
                placeholder="Ghi chú cho ngày này..."
              />
            </div>
            <div className="flex gap-2">
              <Button type="button" onClick={saveDailyExpense}>
                Lưu chi phí ngày
              </Button>
            </div>
          </CardContent>
        </Card>

        <SearchWithSuggestions
          value={searchTerm}
          onValueChange={setSearchTerm}
          suggestions={orderSuggestions}
          onSelect={(o) => {
            setSearchTerm(o.id);
            openDetailModal(o.id);
          }}
          placeholder="Tìm theo mã hóa đơn hoặc mã khách..."
          emptyHint="Không có hóa đơn khớp."
        />
        {/* Desktop Table */}
        <div className="hidden md:block max-h-[min(70vh,40rem)] overflow-y-auto overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã HĐ</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>Ngày</TableHead>
                <TableHead>Kênh bán</TableHead>
                <TableHead>Tổng tiền</TableHead>
                <TableHead>Lãi</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow
                  key={order.id}
                  onDoubleClick={() => openDetailModal(order.id)}
                  className="cursor-pointer"
                >
                  <TableCell className="font-medium">{order.id}</TableCell>
                  <TableCell>{order.customer}</TableCell>
                  <TableCell>
                    {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                  </TableCell>
                  <TableCell>{order.channel}</TableCell>
                  <TableCell>{formatMoneyViWithUnit(order.total)}</TableCell>
                  <TableCell>{formatMoneyViWithUnit(order.profit)}</TableCell>
                  <TableCell>
                    <Badge
                      className={
                        order.status === "Đã thanh toán"
                          ? "bg-emerald-100 text-emerald-700"
                          : order.status === "Còn nợ"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                      }
                    >
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100">
                        <span className="sr-only">Mở menu thao tác</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-red-600 focus:text-red-700"
                          onClick={() => setCancelTargetId(order.id)}
                          disabled={order.status === "Đã hủy"}
                        >
                          Hủy đơn
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden h-[calc(100vh-250px)] overflow-y-auto space-y-2">
          {filteredOrders.length === 0 && (
            <div className="flex h-28 items-center justify-center text-sm text-slate-500">
              Không có đơn hàng nào.
            </div>
          )}
          {filteredOrders.map((order) => (
            <Card
              key={order.id}
              className="overflow-hidden cursor-pointer"
              onClick={() => openDetailModal(order.id)}
            >
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">#{order.id}</p>
                      <Badge
                        className={`text-[10px] px-1.5 py-0 ${
                          order.status === "Đã thanh toán"
                            ? "bg-emerald-100 text-emerald-700"
                            : order.status === "Còn nợ"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {order.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600 truncate">
                      {order.customer}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span>
                        {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                      </span>
                      <span>{order.channel}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-sm">
                      {formatMoneyViWithUnit(order.total)}
                    </p>
                    <p className="text-xs text-emerald-600">
                      Lãi: {formatMoneyViWithUnit(order.profit)}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex justify-end">
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100">
                      <MoreHorizontal className="h-4 w-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="text-red-600 focus:text-red-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCancelTargetId(order.id);
                        }}
                        disabled={order.status === "Đã hủy"}
                      >
                        Hủy đơn
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <AlertDialog
          open={Boolean(cancelTargetId)}
          onOpenChange={(open) => !open && setCancelTargetId(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xác nhận hủy đơn hàng</AlertDialogTitle>
              <AlertDialogDescription>
                Bạn có chắc muốn hủy đơn{" "}
                <span className="font-semibold">{cancelTargetId}</span> không?
                Thao tác này không thể hoàn tác.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="sticky bottom-0 bg-white border-t pt-4 pb-4 sm:pb-0 print:hidden">
              <AlertDialogCancel>Đóng</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmCancelOrder}
                className="bg-red-600 hover:bg-red-700"
              >
                Xác nhận hủy đơn
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog
          open={detailOpen}
          onOpenChange={(open) => {
            setDetailOpen(open);
            if (!open) {
              setDetailData(null);
              setDetailError(null);
              setDetailLoading(false);
              setSelectedInvoiceId(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader className="print:hidden">
              <DialogTitle>Chi tiết hóa đơn</DialogTitle>
              <DialogDescription>
                Nhấp đúp vào một dòng để xem thông tin chi tiết hóa đơn và sản
                phẩm.
              </DialogDescription>
            </DialogHeader>

            {detailLoading && (
              <p className="text-sm text-muted-foreground">
                Đang tải chi tiết hóa đơn...
              </p>
            )}

            {detailError && !detailLoading && (
              <p className="text-sm text-red-600">{detailError}</p>
            )}

            {detailData && !detailLoading && (
              <div id="invoice-print-content" className="space-y-4">
                {/* Company Header - Only visible in print */}
                <div className="hidden print:block text-center space-y-2 mb-6">
                  <h1 className="text-2xl font-bold uppercase tracking-wider">
                    NHÀ PHÂN PHỐI KIM KHÍ TUẤN ANH
                  </h1>
                  <div className="border-t-2 border-black pt-2">
                    <p className="text-sm font-semibold">HÓA ĐƠN BÁN HÀNG</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <p>
                    <span className="font-semibold">Mã hóa đơn:</span>{" "}
                    {detailData.id}
                  </p>
                  <p>
                    <span className="font-semibold">Ngày:</span>{" "}
                    {new Date(detailData.date).toLocaleString("vi-VN")}
                  </p>
                  <p>
                    <span className="font-semibold">Khách hàng:</span>{" "}
                    {detailData.customerName}
                  </p>
                  <p>
                    <span className="font-semibold">Tổng tiền:</span>{" "}
                    {formatMoneyViWithUnit(detailData.totalAmount)}
                  </p>
                  <p>
                    <span className="font-semibold">Đã thanh toán:</span>{" "}
                    {formatMoneyViWithUnit(detailData.amountPaid)}
                  </p>
                  <p
                    className={
                      detailData.debtAmount > 0
                        ? "font-semibold text-red-600"
                        : "font-semibold text-emerald-700"
                    }
                  >
                    {detailData.debtAmount > 0
                      ? `Còn nợ: ${formatMoneyViWithUnit(detailData.debtAmount)}`
                      : "Đã thanh toán đủ"}
                  </p>
                </div>

                <div className="max-h-80 overflow-auto rounded-md border -webkit-overflow-scrolling: touch">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead>Số lượng & đơn vị</TableHead>
                        <TableHead>Đơn giá</TableHead>
                        <TableHead>Thành tiền</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailData.items.map((item) => (
                        <TableRow key={`${item.productId}-${item.productName}`}>
                          <TableCell>{item.productName}</TableCell>
                          <TableCell>
                            {item.quantity}{" "}
                            <span className="text-muted-foreground font-medium">
                              {item.saleUnit ?? "Cái"}
                            </span>
                          </TableCell>
                          <TableCell>
                            {formatMoneyViWithUnit(item.unitPrice)}
                          </TableCell>
                          <TableCell>
                            {formatMoneyViWithUnit(item.subtotal)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {detailData.debtAmount > 0 && (
                  <div className="grid grid-cols-1 gap-2 rounded-md border p-3 sm:grid-cols-[1fr_auto] print:hidden">
                    <CurrencyInput
                      value={payAmount}
                      onValueChange={(n) => setPayAmount(Math.max(0, n))}
                      placeholder="Số tiền thanh toán (VND)"
                    />
                    <Button
                      type="button"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      disabled={payingDebt || payAmount <= 0}
                      onClick={submitDebtPayment}
                    >
                      {payingDebt ? "Đang cập nhật..." : "Thanh toán công nợ"}
                    </Button>
                  </div>
                )}

                {/* Print Button - Hidden during print */}
                <div className="flex justify-end pt-2 print:hidden">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.print()}
                    className="gap-2"
                  >
                    🖨️ In hóa đơn
                  </Button>
                </div>
              </div>
            )}

            {!detailLoading &&
              !detailError &&
              !detailData &&
              selectedInvoiceId && (
                <p className="text-sm text-muted-foreground">
                  Không có dữ liệu chi tiết cho hóa đơn {selectedInvoiceId}.
                </p>
              )}
          </DialogContent>
        </Dialog>

        {/* Print-specific styles */}
        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #invoice-print-content,
            #invoice-print-content * {
              visibility: visible;
            }
            #invoice-print-content {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              padding: 20px;
            }
          }
        `}</style>
      </CardContent>
    </Card>
  );
}
