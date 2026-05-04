"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { CurrencyInput } from "@/components/currency-input";
import { SearchWithSuggestions } from "@/components/search-with-suggestions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatMoneyViWithUnit } from "@/lib/currency";

type StockProduct = {
  id: string;
  sku: string;
  name: string;
  baseUnit: string;
  currentStock: number;
  minStock: number;
  mac: number;
};

type PurchaseItem = {
  productId: string;
  name: string;
  baseUnit: string;
  oldStock: number;
  oldMac: number;
  importQty: number;
  importPrice: number;
};

type LedgerRow = {
  id: number;
  ngay_tao: string;
  loai_bien_dong: string;
  so_luong: number;
  id_tham_chieu: number;
  id_san_pham: number;
  san_pham: { ten_sp: string } | null;
};

type PurchaseReceipt = {
  id: number;
  date: string;
  supplierId: number;
  supplierName: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  status: string;
};

type ReceiptDetail = {
  id: number;
  date: string;
  supplierName: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  status: string;
  items: Array<{
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
};

type DocumentHistoryItem = {
  id: string | number;
  date: string;
  type: "import" | "sale" | "cancelled";
  documentId: number;
  partnerName: string;
  totalValue: number;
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

export default function InventoryPage() {
  const [stockProducts, setStockProducts] = useState<StockProduct[]>([]);
  const [suppliers, setSuppliers] = useState<
    Array<{ id: number; name: string }>
  >([]);
  const [ledgerRows, setLedgerRows] = useState<LedgerRow[]>([]);
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);

  const [supplierId, setSupplierId] = useState<string>("");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [productSearch, setProductSearch] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [amountPaid, setAmountPaid] = useState(0);
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([]);
  const [historyDateMode, setHistoryDateMode] = useState<
    "all" | "day" | "month" | "year"
  >("all");
  const [historyDay, setHistoryDay] = useState("");
  const [historyMonth, setHistoryMonth] = useState("");
  const [historyYear, setHistoryYear] = useState(
    String(new Date().getFullYear()),
  );
  const [historySupplierId, setHistorySupplierId] = useState("all");
  const [receiptDetailOpen, setReceiptDetailOpen] = useState(false);
  const [receiptDetail, setReceiptDetail] = useState<ReceiptDetail | null>(
    null,
  );
  const [receiptDetailLoading, setReceiptDetailLoading] = useState(false);
  const [receiptPayAmount, setReceiptPayAmount] = useState(0);
  const [payingReceiptDebt, setPayingReceiptDebt] = useState(false);

  const [documentHistory, setDocumentHistory] = useState<DocumentHistoryItem[]>(
    [],
  );
  const [documentTypeFilter, setDocumentTypeFilter] = useState<
    "all" | "import" | "sale" | "cancelled"
  >("all");

  const [invoiceDetailOpen, setInvoiceDetailOpen] = useState(false);
  const [invoiceDetail, setInvoiceDetail] = useState<InvoiceDetail | null>(
    null,
  );
  const [invoiceDetailLoading, setInvoiceDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadInventoryData = async () => {
      const [supRes, prodRes, ledgerRes, receiptRes, docHistoryRes] =
        await Promise.all([
          fetch("/api/partners?type=SUPPLIER", { cache: "no-store" }),
          fetch("/api/pos/products", { cache: "no-store" }),
          fetch("/api/inventory/ledger", { cache: "no-store" }),
          fetch("/api/purchase-orders", { cache: "no-store" }),
          fetch("/api/inventory/document-history", { cache: "no-store" }),
        ]);

      let supplierRows = suppliers;
      if (!cancelled && supRes.ok) {
        supplierRows = (await supRes.json()) as Array<{
          id: number;
          name: string;
        }>;
        setSuppliers(supplierRows);
      }

      if (!cancelled && prodRes.ok) {
        const rows = (await prodRes.json()) as Array<{
          id: number;
          sku: string;
          name: string;
          baseUnit: string;
          stock: number;
          minStock: number;
          mac: number;
        }>;
        setStockProducts(
          rows.map((p) => ({
            id: String(p.id),
            sku: p.sku ?? "",
            name: p.name,
            baseUnit: p.baseUnit,
            currentStock: Number(p.stock),
            minStock: Number(p.minStock ?? 5),
            mac: Number(p.mac),
          })),
        );
      }

      if (!cancelled && ledgerRes.ok) {
        setLedgerRows((await ledgerRes.json()) as LedgerRow[]);
      }
      if (!cancelled && receiptRes.ok) {
        const rows = (await receiptRes.json()) as Array<{
          id: number;
          ngay_tao: string;
          id_nha_cung_cap: number;
          tong_tien: number;
          so_tien_da_thanh_toan: number;
          trang_thai: string;
        }>;
        setReceipts(
          rows.map((r) => ({
            id: r.id,
            date: r.ngay_tao,
            supplierId: Number(r.id_nha_cung_cap),
            supplierName:
              supplierRows.find(
                (s) => Number(s.id) === Number(r.id_nha_cung_cap),
              )?.name ?? `NCC#${r.id_nha_cung_cap}`,
            totalAmount: Number(r.tong_tien ?? 0),
            amountPaid: Number(r.so_tien_da_thanh_toan ?? 0),
            debtAmount: Math.max(
              Number(r.tong_tien ?? 0) - Number(r.so_tien_da_thanh_toan ?? 0),
              0,
            ),
            status: r.trang_thai,
          })),
        );
      }
      if (!cancelled && docHistoryRes.ok) {
        setDocumentHistory(
          (await docHistoryRes.json()) as DocumentHistoryItem[],
        );
      }
    };

    void loadInventoryData();
    const timer = setInterval(() => {
      void loadInventoryData();
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const addProductToPo = () => {
    if (!selectedProductId) return;
    const product = stockProducts.find((p) => p.id === selectedProductId);
    if (!product) return;

    setPurchaseItems((prev) => {
      const existed = prev.some((item) => item.productId === product.id);
      if (existed) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          baseUnit: product.baseUnit,
          oldStock: product.currentStock,
          oldMac: product.mac,
          importQty: 1,
          importPrice: product.mac,
        },
      ];
    });
  };

  const updatePurchaseItem = (
    productId: string,
    field: "importQty" | "importPrice",
    value: number,
  ) => {
    setPurchaseItems((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, [field]: Math.max(0, value || 0) }
          : item,
      ),
    );
  };

  const totalImport = useMemo(
    () =>
      purchaseItems.reduce(
        (sum, item) => sum + item.importQty * item.importPrice,
        0,
      ),
    [purchaseItems],
  );
  const supplierDebt = Math.max(totalImport - amountPaid, 0);
  const filteredProductOptions = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return stockProducts;
    return stockProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
    );
  }, [stockProducts, productSearch]);

  const productPickSuggestions = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return [];
    return stockProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((p) => ({
        key: p.id,
        item: p,
        label: p.name,
        hint: `${p.sku} · MAC ${formatMoneyViWithUnit(p.mac)}`,
      }));
  }, [stockProducts, productSearch]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => s.name.toLowerCase().includes(q));
  }, [suppliers, supplierSearch]);

  const supplierSelectItems = useMemo(
    () =>
      filteredSuppliers.map((s) => ({ value: String(s.id), label: s.name })),
    [filteredSuppliers],
  );

  const productSelectItems = useMemo(
    () => filteredProductOptions.map((p) => ({ value: p.id, label: p.name })),
    [filteredProductOptions],
  );

  const supplierPickSuggestions = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return [];
    return suppliers
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((s) => ({
        key: String(s.id),
        item: s,
        label: s.name,
        hint: `ID ${s.id}`,
      }));
  }, [suppliers, supplierSearch]);

  const createPurchaseOrder = () => {
    if (!supplierId) {
      toast.error("Vui lòng chọn nhà cung cấp.");
      return;
    }
    if (purchaseItems.length === 0) {
      toast.error("Phiếu nhập đang trống. Vui lòng thêm sản phẩm.");
      return;
    }
    void (async () => {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: Number(supplierId),
          amountPaid,
          items: purchaseItems.map((i) => ({
            productId: Number(i.productId),
            importQty: i.importQty,
            importPrice: i.importPrice,
          })),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(data?.message || "Tạo phiếu nhập thất bại.");
        return;
      }
      const po = (await res.json()) as { tong_tien: number; cong_no: number };
      toast.success(
        `Đã tạo phiếu nhập. Tổng giá trị: ${formatMoneyViWithUnit(po.tong_tien)}. ${
          po.cong_no > 0
            ? `Công nợ NCC: ${formatMoneyViWithUnit(po.cong_no)}.`
            : "Đã thanh toán đủ."
        }`,
      );
      setPurchaseItems([]);
      setSelectedProductId("");
      setProductSearch("");
      setAmountPaid(0);
      const [prodRes, ledgerRes, receiptRes] = await Promise.all([
        fetch("/api/pos/products", { cache: "no-store" }),
        fetch("/api/inventory/ledger", { cache: "no-store" }),
        fetch("/api/purchase-orders", { cache: "no-store" }),
      ]);
      if (prodRes.ok) {
        const rows = (await prodRes.json()) as Array<{
          id: number;
          sku: string;
          name: string;
          baseUnit: string;
          stock: number;
          minStock: number;
          mac: number;
        }>;
        setStockProducts(
          rows.map((p) => ({
            id: String(p.id),
            sku: p.sku ?? "",
            name: p.name,
            baseUnit: p.baseUnit,
            currentStock: Number(p.stock),
            minStock: Number(p.minStock ?? 5),
            mac: Number(p.mac),
          })),
        );
      }
      if (ledgerRes.ok) {
        setLedgerRows((await ledgerRes.json()) as LedgerRow[]);
      }
      if (receiptRes.ok) {
        const rows = (await receiptRes.json()) as Array<{
          id: number;
          ngay_tao: string;
          id_nha_cung_cap: number;
          tong_tien: number;
          so_tien_da_thanh_toan: number;
          trang_thai: string;
        }>;
        setReceipts(
          rows.map((r) => ({
            id: r.id,
            date: r.ngay_tao,
            supplierId: Number(r.id_nha_cung_cap),
            supplierName:
              suppliers.find((s) => Number(s.id) === Number(r.id_nha_cung_cap))
                ?.name ?? `NCC#${r.id_nha_cung_cap}`,
            totalAmount: Number(r.tong_tien ?? 0),
            amountPaid: Number(r.so_tien_da_thanh_toan ?? 0),
            debtAmount: Math.max(
              Number(r.tong_tien ?? 0) - Number(r.so_tien_da_thanh_toan ?? 0),
              0,
            ),
            status: r.trang_thai,
          })),
        );
      }
    })();
  };

  const filteredReceipts = useMemo(() => {
    return receipts.filter((r) => {
      const d = new Date(r.date);
      const yyyy = String(d.getFullYear());
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dayValue = `${yyyy}-${mm}-${dd}`;
      const monthValue = `${yyyy}-${mm}`;

      const supplierOk =
        historySupplierId === "all" ||
        String(r.supplierId) === historySupplierId;
      const dateOk =
        historyDateMode === "all"
          ? true
          : historyDateMode === "day"
            ? !historyDay || historyDay === dayValue
            : historyDateMode === "month"
              ? !historyMonth || historyMonth === monthValue
              : !historyYear || historyYear === yyyy;
      return supplierOk && dateOk;
    });
  }, [
    receipts,
    historySupplierId,
    historyDateMode,
    historyDay,
    historyMonth,
    historyYear,
  ]);

  const filteredDocumentHistory = useMemo(() => {
    if (documentTypeFilter === "all") return documentHistory;
    return documentHistory.filter((doc) => doc.type === documentTypeFilter);
  }, [documentHistory, documentTypeFilter]);

  const openReceiptDetail = (id: number) => {
    setReceiptDetailOpen(true);
    setReceiptDetail(null);
    setReceiptDetailLoading(true);
    void (async () => {
      const res = await fetch(`/api/purchase-orders/${id}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setReceiptDetailLoading(false);
        return;
      }
      const data = (await res.json()) as ReceiptDetail;
      setReceiptDetail(data);
      setReceiptPayAmount(data.debtAmount);
      setReceiptDetailLoading(false);
    })();
  };

  const openInvoiceDetail = (id: number) => {
    setInvoiceDetailOpen(true);
    setInvoiceDetail(null);
    setInvoiceDetailLoading(true);
    void (async () => {
      const res = await fetch(`/api/invoices/${id}`, { cache: "no-store" });
      if (!res.ok) {
        setInvoiceDetailLoading(false);
        return;
      }
      const data = (await res.json()) as InvoiceDetail;
      setInvoiceDetail(data);
      setInvoiceDetailLoading(false);
    })();
  };

  const payReceiptDebt = () => {
    if (
      !receiptDetail ||
      receiptPayAmount <= 0 ||
      receiptDetail.debtAmount <= 0
    )
      return;
    setPayingReceiptDebt(true);
    void (async () => {
      const res = await fetch(`/api/purchase-orders/${receiptDetail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: receiptPayAmount }),
      });
      if (!res.ok) {
        setPayingReceiptDebt(false);
        return;
      }
      const data = (await res.json()) as {
        da_thanh_toan: number;
        cong_no: number;
        trang_thai: string;
      };
      setReceiptDetail((prev) =>
        prev
          ? {
              ...prev,
              amountPaid: data.da_thanh_toan,
              debtAmount: data.cong_no,
              status: data.trang_thai,
            }
          : prev,
      );
      setReceiptPayAmount(data.cong_no);
      setReceipts((prev) =>
        prev.map((r) =>
          r.id === receiptDetail.id
            ? {
                ...r,
                amountPaid: data.da_thanh_toan,
                debtAmount: data.cong_no,
                status: data.trang_thai,
              }
            : r,
        ),
      );
      setPayingReceiptDebt(false);
    })();
  };

  return (
    <Card className="h-full">
      <CardContent className="p-4">
        <Tabs defaultValue="stock" className="space-y-4">
          <TabsList>
            <TabsTrigger value="stock">Tồn kho hiện tại</TabsTrigger>
            <TabsTrigger value="purchase">Nhập hàng mới</TabsTrigger>
            <TabsTrigger value="import-history">Lịch sử nhập kho</TabsTrigger>
            <TabsTrigger value="ledger">Lịch sử kho</TabsTrigger>
          </TabsList>

          <TabsContent value="stock">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tồn kho hiện tại</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-[min(70vh,36rem)] overflow-y-auto overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tên sản phẩm</TableHead>
                        <TableHead>Đơn vị cơ bản</TableHead>
                        <TableHead>Tồn hiện tại</TableHead>
                        <TableHead>MAC (Giá vốn)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stockProducts.map((item) => {
                        const isLowStock = item.currentStock <= item.minStock;
                        return (
                          <TableRow
                            key={item.id}
                            className={isLowStock ? "bg-red-50/60" : ""}
                          >
                            <TableCell
                              className={
                                isLowStock ? "text-red-700 font-medium" : ""
                              }
                            >
                              {item.name}
                            </TableCell>
                            <TableCell>{item.baseUnit}</TableCell>
                            <TableCell>
                              {isLowStock ? (
                                <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                                  {item.currentStock} (Sắp hết)
                                </Badge>
                              ) : (
                                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                                  {item.currentStock}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {formatMoneyViWithUnit(item.mac)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="import-history" className="space-y-3">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
              <select
                className="h-9 rounded-md border px-2 text-sm"
                value={historyDateMode}
                onChange={(e) =>
                  setHistoryDateMode(
                    e.target.value as "all" | "day" | "month" | "year",
                  )
                }
              >
                <option value="all">Tất cả thời gian</option>
                <option value="day">Theo ngày</option>
                <option value="month">Theo tháng</option>
                <option value="year">Theo năm</option>
              </select>
              {historyDateMode === "day" && (
                <input
                  type="date"
                  className="h-9 rounded-md border px-2 text-sm"
                  value={historyDay}
                  onChange={(e) => setHistoryDay(e.target.value)}
                />
              )}
              {historyDateMode === "month" && (
                <input
                  type="month"
                  className="h-9 rounded-md border px-2 text-sm"
                  value={historyMonth}
                  onChange={(e) => setHistoryMonth(e.target.value)}
                />
              )}
              {historyDateMode === "year" && (
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  className="h-9 rounded-md border px-2 text-sm"
                  value={historyYear}
                  onChange={(e) => setHistoryYear(e.target.value)}
                />
              )}
              <select
                className="h-9 rounded-md border px-2 text-sm"
                value={historySupplierId}
                onChange={(e) => setHistorySupplierId(e.target.value)}
              >
                <option value="all">Tất cả NCC</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-[min(70vh,36rem)] overflow-y-auto overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã PN</TableHead>
                    <TableHead>Ngày</TableHead>
                    <TableHead>Nhà cung cấp</TableHead>
                    <TableHead>Tổng tiền</TableHead>
                    <TableHead>Đã trả</TableHead>
                    <TableHead>Công nợ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReceipts.map((r) => (
                    <TableRow
                      key={r.id}
                      onDoubleClick={() => openReceiptDetail(r.id)}
                      className="cursor-pointer"
                    >
                      <TableCell>{r.id}</TableCell>
                      <TableCell>
                        {new Date(r.date).toLocaleDateString("vi-VN")}
                      </TableCell>
                      <TableCell>{r.supplierName}</TableCell>
                      <TableCell>
                        {formatMoneyViWithUnit(r.totalAmount)}
                      </TableCell>
                      <TableCell>
                        {formatMoneyViWithUnit(r.amountPaid)}
                      </TableCell>
                      <TableCell
                        className={
                          r.debtAmount > 0 ? "font-semibold text-red-600" : ""
                        }
                      >
                        {formatMoneyViWithUnit(r.debtAmount)}
                      </TableCell>
                      <TableCell>{r.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="purchase" className="space-y-4">
            <Card className="border-orange-300 bg-orange-50/60">
              <CardContent className="space-y-2 p-4">
                <h3 className="font-semibold text-orange-900">
                  Công thức MAC sau nhập hàng
                </h3>
                <p className="text-sm text-orange-800">
                  MAC Mới = ((Tồn cũ * MAC cũ) + (SL Nhập * Giá Nhập)) / (Tồn cũ
                  + SL Nhập)
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tạo phiếu nhập hàng</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">
                      Nhà cung cấp
                    </p>
                    <SearchWithSuggestions
                      value={supplierSearch}
                      onValueChange={setSupplierSearch}
                      suggestions={supplierPickSuggestions}
                      onSelect={(s) => {
                        setSupplierId(String(s.id));
                        setSupplierSearch(s.name);
                      }}
                      placeholder="Tìm NCC theo tên..."
                      emptyHint="Không có NCC khớp."
                    />
                    <Select
                      value={supplierId}
                      onValueChange={(value) => value && setSupplierId(value)}
                      items={supplierSelectItems}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Hoặc chọn trong danh sách" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60 overflow-y-auto">
                        {filteredSuppliers.map((sup) => (
                          <SelectItem key={sup.id} value={String(sup.id)}>
                            {sup.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">
                      Sản phẩm nhập kho
                    </p>
                    <SearchWithSuggestions
                      value={productSearch}
                      onValueChange={setProductSearch}
                      suggestions={productPickSuggestions}
                      onSelect={(p) => {
                        setSelectedProductId(p.id);
                        setProductSearch(p.name);
                      }}
                      placeholder="Tìm sản phẩm theo tên hoặc SKU..."
                      emptyHint="Không có sản phẩm khớp."
                    />
                    <Select
                      value={selectedProductId}
                      onValueChange={(value) =>
                        value && setSelectedProductId(value)
                      }
                      items={productSelectItems}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Hoặc chọn trong danh sách" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60 overflow-y-auto">
                        {filteredProductOptions.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={addProductToPo}>
                  <Plus className="mr-2 h-4 w-4" />
                  Thêm vào phiếu nhập
                </Button>

                <div className="max-h-[min(50vh,24rem)] overflow-y-auto overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead>Đơn vị cơ bản</TableHead>
                        <TableHead>Số lượng nhập</TableHead>
                        <TableHead>Giá nhập</TableHead>
                        <TableHead>Thành tiền</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {purchaseItems.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="text-center text-slate-500"
                          >
                            Chưa có sản phẩm trong phiếu nhập.
                          </TableCell>
                        </TableRow>
                      )}
                      {purchaseItems.map((item) => (
                        <TableRow key={item.productId}>
                          <TableCell>{item.name}</TableCell>
                          <TableCell>{item.baseUnit}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={item.importQty}
                              onChange={(e) =>
                                updatePurchaseItem(
                                  item.productId,
                                  "importQty",
                                  Number(e.target.value),
                                )
                              }
                              className="h-9"
                            />
                          </TableCell>
                          <TableCell>
                            <CurrencyInput
                              value={item.importPrice}
                              onValueChange={(n) =>
                                updatePurchaseItem(
                                  item.productId,
                                  "importPrice",
                                  n,
                                )
                              }
                              className="h-9"
                            />
                          </TableCell>
                          <TableCell>
                            {formatMoneyViWithUnit(
                              item.importQty * item.importPrice,
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex flex-col gap-3 border-t pt-3 md:flex-row md:items-center md:justify-between">
                  <p className="text-sm text-slate-600">
                    Nhà cung cấp:{" "}
                    <span className="font-medium">
                      {suppliers.find((s) => String(s.id) === supplierId)
                        ?.name ?? "Chưa chọn"}
                    </span>
                  </p>
                  <div className="text-right">
                    <p className="text-sm text-slate-500">Tổng tiền nhập</p>
                    <p className="text-xl font-bold text-slate-900">
                      {formatMoneyViWithUnit(totalImport)}
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm">Đã thanh toán NCC (VND)</p>
                  <CurrencyInput
                    value={amountPaid}
                    onValueChange={(n) => setAmountPaid(Math.max(0, n))}
                  />
                </div>
                <p
                  className={
                    supplierDebt > 0
                      ? "text-sm font-semibold text-red-600"
                      : "text-sm font-semibold text-emerald-700"
                  }
                >
                  {supplierDebt > 0
                    ? `Công nợ NCC: ${formatMoneyViWithUnit(supplierDebt)}`
                    : "Không còn công nợ nhà cung cấp"}
                </p>

                <Button
                  size="lg"
                  className="h-12 w-full text-base font-bold"
                  onClick={createPurchaseOrder}
                  disabled={!supplierId || purchaseItems.length === 0}
                >
                  TẠO PHIẾU NHẬP
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ledger">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Lịch sử chứng từ</CardTitle>
                  <Select
                    value={documentTypeFilter}
                    onValueChange={(
                      value: "all" | "import" | "sale" | "cancelled" | null,
                    ) => value && setDocumentTypeFilter(value)}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="import">Phiếu nhập</SelectItem>
                      <SelectItem value="sale">Hóa đơn bán</SelectItem>
                      <SelectItem value="cancelled">Đơn hủy</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className="max-h-[min(70vh,36rem)] overflow-y-auto overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Thời gian</TableHead>
                        <TableHead>Loại phiếu</TableHead>
                        <TableHead>Mã phiếu</TableHead>
                        <TableHead>Đối tác</TableHead>
                        <TableHead>Tổng tiền</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocumentHistory.map((doc) => (
                        <TableRow
                          key={doc.id}
                          onDoubleClick={() => {
                            if (doc.type === "import") {
                              openReceiptDetail(doc.documentId);
                            } else {
                              openInvoiceDetail(doc.documentId);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          <TableCell>
                            {new Date(doc.date).toLocaleString("vi-VN")}
                          </TableCell>
                          <TableCell>
                            {doc.type === "import" && (
                              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                                Nhập hàng
                              </Badge>
                            )}
                            {doc.type === "sale" && (
                              <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">
                                Hóa đơn bán
                              </Badge>
                            )}
                            {doc.type === "cancelled" && (
                              <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                                Đơn hủy
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>{doc.documentId}</TableCell>
                          <TableCell>{doc.partnerName}</TableCell>
                          <TableCell>
                            {formatMoneyViWithUnit(doc.totalValue)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>

      <Dialog open={receiptDetailOpen} onOpenChange={setReceiptDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          {receiptDetailLoading && (
            <p className="text-sm text-muted-foreground">
              Đang tải chi tiết phiếu nhập...
            </p>
          )}
          {receiptDetail && !receiptDetailLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="font-semibold">Mã phiếu:</span>{" "}
                  {receiptDetail.id}
                </p>
                <p>
                  <span className="font-semibold">Ngày:</span>{" "}
                  {new Date(receiptDetail.date).toLocaleString("vi-VN")}
                </p>
                <p>
                  <span className="font-semibold">Nhà cung cấp:</span>{" "}
                  {receiptDetail.supplierName}
                </p>
                <p>
                  <span className="font-semibold">Tổng tiền:</span>{" "}
                  {formatMoneyViWithUnit(receiptDetail.totalAmount)}
                </p>
                <p>
                  <span className="font-semibold">Đã trả:</span>{" "}
                  {formatMoneyViWithUnit(receiptDetail.amountPaid)}
                </p>
                <p
                  className={
                    receiptDetail.debtAmount > 0
                      ? "font-semibold text-red-600"
                      : "font-semibold text-emerald-700"
                  }
                >
                  {receiptDetail.debtAmount > 0
                    ? `Debt: ${formatMoneyViWithUnit(receiptDetail.debtAmount)}`
                    : "Đã thanh toán đủ"}
                </p>
              </div>
              <div className="max-h-80 overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead>Số lượng</TableHead>
                      <TableHead>Giá nhập</TableHead>
                      <TableHead>Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receiptDetail.items.map((it) => (
                      <TableRow key={`${it.productId}-${it.productName}`}>
                        <TableCell>{it.productName}</TableCell>
                        <TableCell>{it.quantity}</TableCell>
                        <TableCell>
                          {formatMoneyViWithUnit(it.unitPrice)}
                        </TableCell>
                        <TableCell>
                          {formatMoneyViWithUnit(it.subtotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {receiptDetail.debtAmount > 0 && (
                <div className="grid grid-cols-1 gap-2 rounded-md border p-3 sm:grid-cols-[1fr_auto]">
                  <CurrencyInput
                    value={receiptPayAmount}
                    onValueChange={(n) => setReceiptPayAmount(Math.max(0, n))}
                    placeholder="Số tiền thanh toán NCC (VND)"
                  />
                  <Button
                    onClick={payReceiptDebt}
                    disabled={payingReceiptDebt || receiptPayAmount <= 0}
                  >
                    Thanh toán
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={invoiceDetailOpen} onOpenChange={setInvoiceDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          {invoiceDetailLoading && (
            <p className="text-sm text-muted-foreground">
              Đang tải chi tiết hóa đơn...
            </p>
          )}
          {invoiceDetail && !invoiceDetailLoading && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="font-semibold">Mã hóa đơn:</span>{" "}
                  {invoiceDetail.id}
                </p>
                <p>
                  <span className="font-semibold">Ngày:</span>{" "}
                  {new Date(invoiceDetail.date).toLocaleString("vi-VN")}
                </p>
                <p>
                  <span className="font-semibold">Khách hàng:</span>{" "}
                  {invoiceDetail.customerName}
                </p>
                <p>
                  <span className="font-semibold">Tổng tiền:</span>{" "}
                  {formatMoneyViWithUnit(invoiceDetail.totalAmount)}
                </p>
                <p>
                  <span className="font-semibold">Đã thanh toán:</span>{" "}
                  {formatMoneyViWithUnit(invoiceDetail.amountPaid)}
                </p>
                <p
                  className={
                    invoiceDetail.debtAmount > 0
                      ? "font-semibold text-red-600"
                      : "font-semibold text-emerald-700"
                  }
                >
                  {invoiceDetail.debtAmount > 0
                    ? `Còn nợ: ${formatMoneyViWithUnit(invoiceDetail.debtAmount)}`
                    : "Đã thanh toán đủ"}
                </p>
              </div>
              <div className="max-h-80 overflow-auto rounded-md border">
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
                    {invoiceDetail.items.map((it) => (
                      <TableRow key={`${it.productId}-${it.productName}`}>
                        <TableCell>{it.productName}</TableCell>
                        <TableCell>
                          {it.quantity}{" "}
                          <span className="text-muted-foreground font-medium">
                            {it.saleUnit ?? "Cái"}
                          </span>
                        </TableCell>
                        <TableCell>
                          {formatMoneyViWithUnit(it.unitPrice)}
                        </TableCell>
                        <TableCell>
                          {formatMoneyViWithUnit(it.subtotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
