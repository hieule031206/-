"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, DatabaseZap, Download, Calendar } from "lucide-react";
import { toast } from "sonner";
import { formatMoneyViWithUnit } from "@/lib/currency";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CurrencyInput } from "@/components/currency-input";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { TimeFilter } from "@/components/time-filter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Summary = {
  revenue: number;
  grossProfit: number;
  platformFees: number;
  netProfit: number;
  totalAdSpend: number;
  totalShipping: number;
  totalBoxFees: number;
  taxThreshold: number;
  taxRate: number;
  totalOrders: number;
  taxableRevenue: number;
  taxableImport: number;
  outputTax: number;
  inputTax: number;
  totalTax: number;
};

type SalesChannel = {
  id: number;
  ten_kenh: string;
  phan_tram_phi: number;
};

const topProducts = [
  { name: "Đinh 5 phân hộp", qty: 1420, revenue: 78100000 },
  { name: "Kìm điện C-Mart 8 inch", qty: 530, revenue: 76850000 },
  { name: "Máy khoan Bosch GSB 550", qty: 115, revenue: 148350000 },
];

export default function ReportsPage() {
  const [summary, setSummary] = useState<Summary>({
    revenue: 0,
    grossProfit: 0,
    platformFees: 0,
    netProfit: 0,
    totalAdSpend: 0,
    totalShipping: 0,
    totalBoxFees: 0,
    taxThreshold: 3000000000,
    taxRate: 1.5,
    totalOrders: 0,
    taxableRevenue: 0,
    taxableImport: 0,
    outputTax: 0,
    inputTax: 0,
    totalTax: 0,
  });
  const [taxThreshold, setTaxThreshold] = useState(3000000000);
  const [taxRate, setTaxRate] = useState(1.5);
  const [dateMode, setDateMode] = useState<"all" | "day" | "month" | "year">(
    "all",
  );
  const [dayFilter, setDayFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [yearFilter, setYearFilter] = useState(
    String(new Date().getFullYear()),
  );
  const [channelFilter, setChannelFilter] = useState<number | null>(null);
  const [channels, setChannels] = useState<SalesChannel[]>([]);
  const [editingChannelId, setEditingChannelId] = useState<number | null>(null);
  const [editingPercentage, setEditingPercentage] = useState(0);
  const [closeMonth, setCloseMonth] = useState(
    String(new Date().getMonth() + 1),
  );
  const [closeYear, setCloseYear] = useState(String(new Date().getFullYear()));
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const qs = new URLSearchParams({
        mode: dateMode,
        day: dayFilter,
        month: monthFilter,
        year: yearFilter,
        ...(channelFilter && { channelId: String(channelFilter) }),
      });
      const res = await fetch(`/api/reports/summary?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as Summary;
      if (cancelled) return;
      setSummary(data);
      setTaxThreshold(data.taxThreshold);
      setTaxRate(data.taxRate);
    })();
    return () => {
      cancelled = true;
    };
  }, [dateMode, dayFilter, monthFilter, yearFilter, channelFilter]);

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

  const taxDue = useMemo(() => {
    if (summary.taxableRevenue <= taxThreshold) return 0;
    return Math.max(summary.totalTax, 0);
  }, [summary.revenue, taxThreshold, taxRate]);

  const progressValue = useMemo(() => {
    if (taxThreshold <= 0) return 100;
    return Math.min((summary.taxableRevenue / taxThreshold) * 100, 100);
  }, [summary.revenue, taxThreshold]);

  const saveTaxSettings = async () => {
    const res = await fetch("/api/settings/tax", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nguong_thue: taxThreshold,
        phan_tram_thue: taxRate,
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      toast.error(data?.message || "Lưu cài đặt thuế thất bại.");
      return;
    }
    toast.success("Đã lưu cài đặt thuế.");
  };

  const startEditingChannel = (channel: SalesChannel) => {
    setEditingChannelId(channel.id);
    setEditingPercentage(channel.phan_tram_phi);
  };

  const saveChannelPercentage = async (channelId: number) => {
    const res = await fetch(`/api/channels/${channelId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phan_tram_phi: editingPercentage }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      toast.error(data?.message || "Lưu tỷ lệ phí thất bại.");
      return;
    }
    toast.success("Đã cập nhật tỷ lệ phí.");
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId ? { ...ch, phan_tram_phi: editingPercentage } : ch,
      ),
    );
    setEditingChannelId(null);
  };

  const cancelEditingChannel = () => {
    setEditingChannelId(null);
    setEditingPercentage(0);
  };

  const handleMonthEndClose = async () => {
    setClosing(true);
    try {
      const res = await fetch("/api/reports/month-end-close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: Number(closeMonth),
          year: Number(closeYear),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(data?.message || "Chốt sổ thất bại.");
        return;
      }
      const data = await res.json();
      toast.success(
        `Chốt sổ thành công. Đã xuất ${data.exportedRecords.hoa_don_ban} đơn hàng.`,
      );

      // Download the export data as JSON
      const blob = new Blob([JSON.stringify(data.exportData, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chot-so-${closeYear}-${String(closeMonth).padStart(2, "0")}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Month-end close error:", error);
      toast.error("Lỗi khi thực hiện chốt sổ.");
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-slate-200 bg-slate-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-slate-900">Doanh thu chịu thuế</p>
            <p className="text-xl font-bold text-slate-700">
              {formatMoneyViWithUnit(summary.taxableRevenue)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-emerald-900">Tổng Lợi nhuận gộp</p>
            <p className="text-xl font-bold text-emerald-700">
              {formatMoneyViWithUnit(summary.grossProfit)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-amber-900">Tổng Phí sàn</p>
            <p className="text-xl font-bold text-amber-700">
              {formatMoneyViWithUnit(summary.platformFees)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-blue-200 bg-blue-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-blue-900">Lãi Thực</p>
            <p className="text-xl font-bold text-blue-700">
              {formatMoneyViWithUnit(summary.netProfit)}
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-purple-200 bg-purple-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-purple-900">Tổng Phí quảng cáo</p>
            <p className="text-xl font-bold text-purple-700">
              {formatMoneyViWithUnit(summary.totalAdSpend)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-orange-900">Tổng Phí vận chuyển</p>
            <p className="text-xl font-bold text-orange-700">
              {formatMoneyViWithUnit(summary.totalShipping)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-pink-200 bg-pink-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-pink-900">Tổng Phí hộp/đơn</p>
            <p className="text-xl font-bold text-pink-700">
              {formatMoneyViWithUnit(summary.totalBoxFees)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-slate-50/60">
          <CardContent className="p-3">
            <p className="text-sm text-slate-900">Tổng Chi phí khác</p>
            <p className="text-xl font-bold text-slate-700">
              {formatMoneyViWithUnit(
                summary.totalAdSpend +
                  summary.totalShipping +
                  summary.totalBoxFees,
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bộ lọc báo cáo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Kênh bán</label>
            <select
              value={channelFilter ?? "all"}
              onChange={(e) =>
                setChannelFilter(
                  e.target.value === "all" ? null : Number(e.target.value),
                )
              }
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="all">Tất cả kênh</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.ten_kenh}
                </option>
              ))}
            </select>
          </div>
          <TimeFilter
            dateMode={dateMode}
            onDateModeChange={setDateMode}
            dayFilter={dayFilter}
            onDayFilterChange={setDayFilter}
            monthFilter={monthFilter}
            onMonthFilterChange={setMonthFilter}
            yearFilter={yearFilter}
            onYearFilterChange={setYearFilter}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quản lý Thuế Hộ Kinh Doanh</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <p className="text-sm text-slate-600">Ngưỡng chịu thuế (VND)</p>
              <CurrencyInput
                value={taxThreshold}
                onValueChange={setTaxThreshold}
              />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-slate-600">Tỷ lệ thuế (%)</p>
              <Input
                type="number"
                step="0.1"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm text-slate-600">
              <span>Doanh thu / Ngưỡng thuế</span>
              <span>
                {formatMoneyViWithUnit(summary.taxableRevenue)} /{" "}
                {formatMoneyViWithUnit(taxThreshold)}
              </span>
            </div>
            <Progress value={progressValue} className="h-3" />
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-md border p-3 md:grid-cols-2">
            <p className="text-sm">
              Tổng số đơn hàng:{" "}
              <span className="font-semibold">{summary.totalOrders}</span>
            </p>
            <p className="text-sm">
              Doanh thu tính thuế:{" "}
              <span className="font-semibold">
                {formatMoneyViWithUnit(summary.taxableRevenue)}
              </span>
            </p>
            <p className="text-sm">
              Giá trị nhập tính thuế:{" "}
              <span className="font-semibold">
                {formatMoneyViWithUnit(summary.taxableImport)}
              </span>
            </p>
            <p className="text-sm">
              Thuế đầu ra:{" "}
              <span className="font-semibold text-red-700">
                {formatMoneyViWithUnit(summary.outputTax)}
              </span>
            </p>
            <p className="text-sm">
              Thuế đầu vào:{" "}
              <span className="font-semibold text-emerald-700">
                {formatMoneyViWithUnit(summary.inputTax)}
              </span>
            </p>
            <p className="text-sm">
              Thuế phải nộp:{" "}
              <span className="font-semibold text-orange-700">
                {formatMoneyViWithUnit(summary.totalTax)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveTaxSettings}
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Lưu cài đặt thuế
            </button>
          </div>

          {summary.taxableRevenue > taxThreshold && (
            <Alert className="border-red-200 bg-red-50 text-red-800">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Đã vượt ngưỡng chịu thuế</AlertTitle>
              <AlertDescription>
                Thuế tạm tính cần nộp:{" "}
                <span className="font-semibold">
                  {formatMoneyViWithUnit(taxDue)}
                </span>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quản lý tỷ lệ phí kênh bán</CardTitle>
        </CardHeader>
        <CardContent className="p-2 md:p-6">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên kênh</TableHead>
                  <TableHead>Tỷ lệ phí (%)</TableHead>
                  <TableHead>Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {channels.map((channel) => (
                  <TableRow key={channel.id}>
                    <TableCell>{channel.ten_kenh}</TableCell>
                    <TableCell>
                      {editingChannelId === channel.id ? (
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={editingPercentage}
                          onChange={(e) =>
                            setEditingPercentage(Number(e.target.value) || 0)
                          }
                          className="w-24"
                        />
                      ) : (
                        <span className="font-medium">
                          {channel.phan_tram_phi}%
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {editingChannelId === channel.id ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => saveChannelPercentage(channel.id)}
                            className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            Lưu
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingChannel}
                            className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium hover:bg-slate-100"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditingChannel(channel)}
                          className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium hover:bg-slate-100"
                        >
                          Sửa
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2">
            {channels.map((channel) => (
              <Card key={channel.id} className="overflow-hidden">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold">{channel.ten_kenh}</p>
                      {editingChannelId === channel.id ? (
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          value={editingPercentage}
                          onChange={(e) =>
                            setEditingPercentage(Number(e.target.value) || 0)
                          }
                          className="w-24 h-8 mt-1"
                          inputMode="decimal"
                        />
                      ) : (
                        <p className="text-sm text-slate-500">
                          Phí: {channel.phan_tram_phi}%
                        </p>
                      )}
                    </div>
                    {editingChannelId === channel.id ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveChannelPercentage(channel.id)}
                          className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                        >
                          Lưu
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditingChannel}
                          className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-md border px-3 text-xs font-medium hover:bg-slate-100"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEditingChannel(channel)}
                        className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-md border px-3 text-xs font-medium hover:bg-slate-100"
                      >
                        Sửa
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-red-300 bg-red-50/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-700">
            <DatabaseZap className="h-5 w-5" />
            Chốt sổ & Dọn dẹp dữ liệu (Tiết kiệm dung lượng Cloud)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger className="inline-flex h-10 items-center justify-center rounded-md bg-destructive px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-destructive/90">
              Chốt sổ cuối năm
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Xác nhận chốt sổ cuối năm</AlertDialogTitle>
                <AlertDialogDescription>
                  Thao tác này sẽ xuất file Excel, lưu số dư đầu kỳ và xóa lịch
                  sử giao dịch cũ.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction>Đồng ý chốt sổ</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top hàng bán chạy</CardTitle>
        </CardHeader>
        <CardContent className="p-2 md:p-6">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Số lượng bán</TableHead>
                  <TableHead>Doanh thu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((item) => (
                  <TableRow key={item.name}>
                    <TableCell>{item.name}</TableCell>
                    <TableCell>{item.qty}</TableCell>
                    <TableCell>{formatMoneyViWithUnit(item.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2">
            {topProducts.length === 0 && (
              <div className="flex h-28 items-center justify-center text-sm text-slate-500">
                Chưa có dữ liệu.
              </div>
            )}
            {topProducts.map((item) => (
              <Card key={item.name} className="overflow-hidden">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">SL: {item.qty}</p>
                    </div>
                    <p className="font-semibold text-sm shrink-0">
                      {formatMoneyViWithUnit(item.revenue)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chốt sổ tháng (Month-End Close)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-amber-200 bg-amber-50 text-amber-800">
            <DatabaseZap className="h-4 w-4" />
            <AlertTitle>Cảnh báo quan trọng</AlertTitle>
            <AlertDescription>
              Chốt sổ sẽ xuất và XÓA VĨNHỄU tất cả dữ liệu của tháng được chọn.
              Hành động này không thể hoàn tác. Sản phẩm, tồn kho và đối tác sẽ
              được giữ lại.
            </AlertDescription>
          </Alert>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="closeMonth">Tháng</Label>
              <select
                id="closeMonth"
                value={closeMonth}
                onChange={(e) => setCloseMonth(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="closeYear">Năm</Label>
              <Input
                id="closeYear"
                type="number"
                min="2020"
                max="2100"
                value={closeYear}
                onChange={(e) => setCloseYear(e.target.value)}
              />
            </div>
          </div>
          <AlertDialog>
            <AlertDialogTrigger
              className="inline-flex shrink-0 items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-destructive text-destructive-foreground shadow hover:bg-destructive/90 h-9 px-4 py-2 w-full"
              disabled={closing}
            >
              <DatabaseZap className="h-4 w-4 mr-2" />
              {closing ? "Đang chốt sổ..." : "Chốt sổ tháng này"}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Xác nhận chốt sổ</AlertDialogTitle>
                <AlertDialogDescription>
                  Bạn có chắc chắn muốn chốt sổ tháng {closeMonth}/{closeYear}?
                  Hành động này sẽ:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>
                      Xuất dữ liệu (đơn hàng, phiếu nhập, chi phí, lịch sử kho)
                    </li>
                    <li>Xóa vĩnh viễn tất cả dữ liệu của tháng này</li>
                    <li>Giữ lại sản phẩm, tồn kho và đối tác</li>
                  </ul>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction onClick={handleMonthEndClose}>
                  Xác nhận chốt sổ
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
