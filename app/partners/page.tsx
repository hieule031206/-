"use client";

import { useEffect, useMemo, useState } from "react";
import { MoreVertical, Plus } from "lucide-react";
import { toast } from "sonner";

import { SearchWithSuggestions } from "@/components/search-with-suggestions";
import { CurrencyInput } from "@/components/currency-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoneyViWithUnit } from "@/lib/currency";

type MasterPartner = {
  id: string;
  name: string;
  phone: string;
  address: string;
  orders: number;
  amount: number;
  debtAmount?: number;
};

type CustomerInvoice = {
  id: number;
  date: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  status: string;
};

type SupplierReceipt = {
  id: number;
  date: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  status: string;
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

type ReceiptDetailItem = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type ReceiptDetail = {
  id: number;
  date: string;
  supplierName: string;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  status: string;
  items: ReceiptDetailItem[];
};

function PartnerTable({
  rows,
  onRowDoubleClick,
}: {
  rows: MasterPartner[];
  onRowDoubleClick?: (row: MasterPartner) => void;
}) {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead>Số điện thoại</TableHead>
              <TableHead>Địa chỉ</TableHead>
              <TableHead>Tổng đơn hàng</TableHead>
              <TableHead>Tổng chi tiêu</TableHead>
              <TableHead>Công nợ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((item) => (
              <TableRow
                key={item.id}
                onDoubleClick={() => onRowDoubleClick?.(item)}
                className={onRowDoubleClick ? "cursor-pointer" : ""}
              >
                <TableCell className="font-medium">{item.name}</TableCell>
                <TableCell>{item.phone}</TableCell>
                <TableCell>{item.address}</TableCell>
                <TableCell>{item.orders}</TableCell>
                <TableCell>{formatMoneyViWithUnit(item.amount)}</TableCell>
                <TableCell
                  className={
                    Number(item.debtAmount ?? 0) > 0
                      ? "font-semibold text-red-600"
                      : ""
                  }
                >
                  {formatMoneyViWithUnit(Number(item.debtAmount ?? 0))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden space-y-2">
        {rows.length === 0 && (
          <div className="flex h-28 items-center justify-center text-sm text-slate-500">
            Không có đối tác nào.
          </div>
        )}
        {rows.map((item) => (
          <Card
            key={`${item.name}-${item.phone}`}
            className={`overflow-hidden ${onRowDoubleClick ? "cursor-pointer" : ""}`}
            onClick={() => onRowDoubleClick?.(item)}
          >
            <CardContent className="p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{item.name}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                    <span>{item.phone}</span>
                    {item.address && (
                      <span className="truncate">{item.address}</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                    <span>{item.orders} đơn</span>
                    <span>{formatMoneyViWithUnit(item.amount)}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {Number(item.debtAmount ?? 0) > 0 ? (
                    <Badge className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0">
                      Nợ: {formatMoneyViWithUnit(Number(item.debtAmount ?? 0))}
                    </Badge>
                  ) : (
                    <Badge className="bg-emerald-100 text-emerald-700 text-[10px] px-1.5 py-0">
                      Hết nợ
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function PartnersPage() {
  const [customers, setCustomers] = useState<MasterPartner[]>([]);
  const [suppliers, setSuppliers] = useState<MasterPartner[]>([]);
  const [debtOnly, setDebtOnly] = useState(false);
  const [selectedCustomer, setSelectedCustomer] =
    useState<MasterPartner | null>(null);
  const [customerInvoices, setCustomerInvoices] = useState<CustomerInvoice[]>(
    [],
  );
  const [customerDetailOpen, setCustomerDetailOpen] = useState(false);
  const [payingCustomerInvoiceId, setPayingCustomerInvoiceId] = useState<
    number | null
  >(null);
  const [customerPayAmountById, setCustomerPayAmountById] = useState<
    Record<number, number>
  >({});
  const [selectedSupplier, setSelectedSupplier] =
    useState<MasterPartner | null>(null);
  const [supplierReceipts, setSupplierReceipts] = useState<SupplierReceipt[]>(
    [],
  );
  const [supplierDetailOpen, setSupplierDetailOpen] = useState(false);
  const [payingSupplierReceiptId, setPayingSupplierReceiptId] = useState<
    number | null
  >(null);
  const [supplierPayAmountById, setSupplierPayAmountById] = useState<
    Record<number, number>
  >({});

  const [invoiceDetailOpen, setInvoiceDetailOpen] = useState(false);
  const [invoiceDetail, setInvoiceDetail] = useState<InvoiceDetail | null>(
    null,
  );
  const [invoiceDetailLoading, setInvoiceDetailLoading] = useState(false);

  const [receiptDetailOpen, setReceiptDetailOpen] = useState(false);
  const [receiptDetail, setReceiptDetail] = useState<ReceiptDetail | null>(
    null,
  );
  const [receiptDetailLoading, setReceiptDetailLoading] = useState(false);

  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [supplierDialogOpen, setSupplierDialogOpen] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [savingSupplier, setSavingSupplier] = useState(false);

  const [customerForm, setCustomerForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [supplierForm, setSupplierForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [customerSearch, setCustomerSearch] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [cusRes, supRes] = await Promise.all([
        fetch(`/api/partners?type=CUSTOMER${debtOnly ? "&debtOnly=1" : ""}`, {
          cache: "no-store",
        }),
        fetch("/api/partners?type=SUPPLIER", { cache: "no-store" }),
      ]);
      if (!cancelled && cusRes.ok) {
        const rows = (await cusRes.json()) as Array<{
          id: number;
          name: string;
          phone: string;
          address: string;
          orders: number;
          amount: number;
          debtAmount: number;
        }>;
        setCustomers(
          rows.map((r) => ({
            id: String(r.id),
            name: r.name,
            phone: r.phone,
            address: r.address,
            orders: Number(r.orders ?? 0),
            amount: Number(r.amount ?? 0),
            debtAmount: Number(r.debtAmount ?? 0),
          })),
        );
      }
      if (!cancelled && supRes.ok) {
        const rows = (await supRes.json()) as Array<{
          id: number;
          name: string;
          phone: string;
          address: string;
          orders: number;
          amount: number;
          debtAmount: number;
        }>;
        setSuppliers(
          rows.map((r) => ({
            id: String(r.id),
            name: r.name,
            phone: r.phone,
            address: r.address,
            orders: Number(r.orders ?? 0),
            amount: Number(r.amount ?? 0),
            debtAmount: Number(r.debtAmount ?? 0),
          })),
        );
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [debtOnly]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  const customerSuggestions = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((c) => ({
        key: c.id,
        item: c,
        label: c.name,
        hint: c.phone,
      }));
  }, [customers, customerSearch]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q),
    );
  }, [suppliers, supplierSearch]);

  const supplierSuggestions = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return [];
    return suppliers
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.phone.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((s) => ({
        key: s.id,
        item: s,
        label: s.name,
        hint: s.phone,
      }));
  }, [suppliers, supplierSearch]);

  const saveCustomer = () => {
    if (
      !customerForm.name ||
      !customerForm.phone ||
      !customerForm.address ||
      savingCustomer
    )
      return;
    setSavingCustomer(true);
    void (async () => {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CUSTOMER",
          name: customerForm.name,
          phone: customerForm.phone,
          address: customerForm.address,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setSavingCustomer(false);
        toast.error(data?.message || "Không thể thêm khách hàng.");
        return;
      }
      const created = (await res.json()) as {
        id: number;
        name: string;
        phone: string;
        address: string;
      };
      setCustomers((prev) => [
        {
          id: String(created.id),
          name: created.name,
          phone: created.phone,
          address: created.address,
          orders: 0,
          amount: 0,
          debtAmount: 0,
        },
        ...prev,
      ]);
      setCustomerForm({ name: "", phone: "", address: "" });
      setSavingCustomer(false);
      setCustomerDialogOpen(false);
    })();
  };

  const saveSupplier = () => {
    if (
      !supplierForm.name ||
      !supplierForm.phone ||
      !supplierForm.address ||
      savingSupplier
    )
      return;
    setSavingSupplier(true);
    void (async () => {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SUPPLIER",
          name: supplierForm.name,
          phone: supplierForm.phone,
          address: supplierForm.address,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setSavingSupplier(false);
        toast.error(data?.message || "Không thể thêm nhà cung cấp.");
        return;
      }
      const created = (await res.json()) as {
        id: number;
        name: string;
        phone: string;
        address: string;
      };
      setSuppliers((prev) => [
        {
          id: String(created.id),
          name: created.name,
          phone: created.phone,
          address: created.address,
          orders: 0,
          amount: 0,
          debtAmount: 0,
        },
        ...prev,
      ]);
      setSupplierForm({ name: "", phone: "", address: "" });
      setSavingSupplier(false);
      setSupplierDialogOpen(false);
    })();
  };

  const openCustomerDetail = (customer: MasterPartner) => {
    setSelectedCustomer(customer);
    setCustomerDetailOpen(true);
    void (async () => {
      const res = await fetch(
        `/api/partners/customers/${customer.id}/invoices`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const rows = (await res.json()) as CustomerInvoice[];
      setCustomerInvoices(rows);
      setCustomerPayAmountById(
        rows.reduce(
          (acc, row) => {
            acc[row.id] = row.debtAmount;
            return acc;
          },
          {} as Record<number, number>,
        ),
      );
    })();
  };

  const openSupplierDetail = (supplier: MasterPartner) => {
    setSelectedSupplier(supplier);
    setSupplierDetailOpen(true);
    void (async () => {
      const res = await fetch(
        `/api/partners/suppliers/${supplier.id}/purchase-orders`,
        {
          cache: "no-store",
        },
      );
      if (!res.ok) return;
      const rows = (await res.json()) as SupplierReceipt[];
      setSupplierReceipts(rows);
      setSupplierPayAmountById(
        rows.reduce(
          (acc, row) => {
            acc[row.id] = row.debtAmount;
            return acc;
          },
          {} as Record<number, number>,
        ),
      );
    })();
  };

  const payCustomerInvoiceDebt = (row: CustomerInvoice) => {
    const amount = Number(customerPayAmountById[row.id] ?? row.debtAmount);
    if (amount <= 0 || row.debtAmount <= 0) return;
    setPayingCustomerInvoiceId(row.id);
    void (async () => {
      const res = await fetch(`/api/invoices/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(data?.message || "Không thể thanh toán hóa đơn.");
        setPayingCustomerInvoiceId(null);
        return;
      }
      const data = (await res.json()) as {
        da_thanh_toan: number;
        cong_no: number;
        trang_thai: string;
      };
      setCustomerInvoices((prev) =>
        prev.map((inv) =>
          inv.id === row.id
            ? {
                ...inv,
                amountPaid: data.da_thanh_toan,
                debtAmount: data.cong_no,
                status: data.trang_thai,
              }
            : inv,
        ),
      );
      setCustomerPayAmountById((prev) => ({ ...prev, [row.id]: data.cong_no }));
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === selectedCustomer?.id
            ? {
                ...c,
                debtAmount: Math.max(
                  Number(c.debtAmount ?? 0) - Math.min(amount, row.debtAmount),
                  0,
                ),
              }
            : c,
        ),
      );
      setPayingCustomerInvoiceId(null);
    })();
  };

  const paySupplierReceiptDebt = (row: SupplierReceipt) => {
    const amount = Number(supplierPayAmountById[row.id] ?? row.debtAmount);
    if (amount <= 0 || row.debtAmount <= 0) return;
    setPayingSupplierReceiptId(row.id);
    void (async () => {
      const res = await fetch(`/api/purchase-orders/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(data?.message || "Không thể thanh toán phiếu nhập.");
        setPayingSupplierReceiptId(null);
        return;
      }
      const data = (await res.json()) as {
        da_thanh_toan: number;
        cong_no: number;
        trang_thai: string;
      };
      setSupplierReceipts((prev) =>
        prev.map((po) =>
          po.id === row.id
            ? {
                ...po,
                amountPaid: data.da_thanh_toan,
                debtAmount: data.cong_no,
                status: data.trang_thai,
              }
            : po,
        ),
      );
      setSupplierPayAmountById((prev) => ({ ...prev, [row.id]: data.cong_no }));
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === selectedSupplier?.id
            ? {
                ...s,
                debtAmount: Math.max(
                  Number(s.debtAmount ?? 0) - Math.min(amount, row.debtAmount),
                  0,
                ),
              }
            : s,
        ),
      );
      setPayingSupplierReceiptId(null);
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
      setReceiptDetailLoading(false);
    })();
  };

  return (
    <Card>
      <CardContent className="p-4">
        <Tabs defaultValue="customers" className="space-y-4">
          <TabsList>
            <TabsTrigger value="customers">Khách hàng</TabsTrigger>
            <TabsTrigger value="suppliers">Nhà cung cấp</TabsTrigger>
          </TabsList>

          <TabsContent value="customers" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2 sm:max-w-md">
                <SearchWithSuggestions
                  value={customerSearch}
                  onValueChange={setCustomerSearch}
                  suggestions={customerSuggestions}
                  onSelect={(c) => {
                    setCustomerSearch(c.name);
                  }}
                  placeholder="Tìm khách hàng theo tên hoặc SĐT..."
                  emptyHint="Không có khách hàng khớp."
                />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="debt-only"
                    checked={debtOnly}
                    onCheckedChange={(v) => setDebtOnly(Boolean(v))}
                  />
                  <Label htmlFor="debt-only">
                    Chỉ hiển thị khách hàng có nợ
                  </Label>
                </div>
              </div>
              <Button onClick={() => setCustomerDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Thêm Khách hàng
              </Button>
            </div>
            <div className="max-h-[min(70vh,36rem)] overflow-y-auto overflow-x-auto rounded-md border">
              <PartnerTable
                rows={filteredCustomers}
                onRowDoubleClick={openCustomerDetail}
              />
            </div>
          </TabsContent>

          <TabsContent value="suppliers" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1 sm:max-w-md">
                <SearchWithSuggestions
                  value={supplierSearch}
                  onValueChange={setSupplierSearch}
                  suggestions={supplierSuggestions}
                  onSelect={(s) => {
                    setSupplierSearch(s.name);
                  }}
                  placeholder="Tìm nhà cung cấp theo tên hoặc SĐT..."
                  emptyHint="Không có nhà cung cấp khớp."
                />
              </div>
              <Button onClick={() => setSupplierDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Thêm Nhà cung cấp
              </Button>
            </div>
            <div className="max-h-[min(70vh,36rem)] overflow-y-auto overflow-x-auto rounded-md border">
              <PartnerTable
                rows={filteredSuppliers}
                onRowDoubleClick={openSupplierDetail}
              />
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>

      <Dialog open={customerDialogOpen} onOpenChange={setCustomerDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Thêm Khách hàng</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="customerName">Tên đối tác</Label>
              <Input
                id="customerName"
                value={customerForm.name}
                onChange={(e) =>
                  setCustomerForm((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customerPhone">Số điện thoại</Label>
              <Input
                id="customerPhone"
                type="tel"
                inputMode="numeric"
                value={customerForm.phone}
                onChange={(e) =>
                  setCustomerForm((prev) => ({
                    ...prev,
                    phone: e.target.value.replace(/\D/g, ""),
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customerAddress">Địa chỉ</Label>
              <Input
                id="customerAddress"
                value={customerForm.address}
                onChange={(e) =>
                  setCustomerForm((prev) => ({
                    ...prev,
                    address: e.target.value,
                  }))
                }
              />
            </div>
          </div>
          <DialogFooter className="sticky bottom-0 bg-white border-t pt-4 pb-4 sm:pb-0">
            <Button
              variant="outline"
              onClick={() => setCustomerDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button onClick={saveCustomer} disabled={savingCustomer}>
              {savingCustomer ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={supplierDialogOpen} onOpenChange={setSupplierDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Thêm Nhà cung cấp</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="supplierName">Tên đối tác</Label>
              <Input
                id="supplierName"
                value={supplierForm.name}
                onChange={(e) =>
                  setSupplierForm((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplierPhone">Số điện thoại</Label>
              <Input
                id="supplierPhone"
                type="tel"
                inputMode="numeric"
                value={supplierForm.phone}
                onChange={(e) =>
                  setSupplierForm((prev) => ({
                    ...prev,
                    phone: e.target.value.replace(/\D/g, ""),
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supplierAddress">Địa chỉ</Label>
              <Input
                id="supplierAddress"
                value={supplierForm.address}
                onChange={(e) =>
                  setSupplierForm((prev) => ({
                    ...prev,
                    address: e.target.value,
                  }))
                }
              />
            </div>
          </div>
          <DialogFooter className="sticky bottom-0 bg-white border-t pt-4 pb-4 sm:pb-0">
            <Button
              variant="outline"
              onClick={() => setSupplierDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button onClick={saveSupplier} disabled={savingSupplier}>
              {savingSupplier ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={customerDetailOpen} onOpenChange={setCustomerDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Hóa đơn của khách hàng</DialogTitle>
            <DialogDescription>
              {selectedCustomer
                ? `${selectedCustomer.name} - ${selectedCustomer.phone}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[min(60vh,28rem)] overflow-y-auto overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã HĐ</TableHead>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Tổng tiền</TableHead>
                  <TableHead>Đã trả</TableHead>
                  <TableHead>Công nợ</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Thanh toán</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customerInvoices.map((row) => (
                  <TableRow
                    key={row.id}
                    onDoubleClick={() => openInvoiceDetail(row.id)}
                    className="cursor-pointer"
                  >
                    <TableCell>{row.id}</TableCell>
                    <TableCell>
                      {new Date(row.date).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell>
                      {formatMoneyViWithUnit(row.totalAmount)}
                    </TableCell>
                    <TableCell>
                      {formatMoneyViWithUnit(row.amountPaid)}
                    </TableCell>
                    <TableCell
                      className={
                        row.debtAmount > 0 ? "font-semibold text-red-600" : ""
                      }
                    >
                      {formatMoneyViWithUnit(row.debtAmount)}
                    </TableCell>
                    <TableCell>{row.status}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {row.debtAmount > 0 ? (
                        <div className="flex items-center gap-2">
                          <CurrencyInput
                            value={
                              customerPayAmountById[row.id] ?? row.debtAmount
                            }
                            onValueChange={(n) =>
                              setCustomerPayAmountById((prev) => ({
                                ...prev,
                                [row.id]: Math.max(0, n),
                              }))
                            }
                            className="h-8 w-36"
                          />
                          <Button
                            size="sm"
                            onClick={() => payCustomerInvoiceDebt(row)}
                            disabled={payingCustomerInvoiceId === row.id}
                          >
                            {payingCustomerInvoiceId === row.id
                              ? "Đang trả..."
                              : "Thanh toán"}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Đã đủ
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={supplierDetailOpen} onOpenChange={setSupplierDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Phiếu nhập của nhà cung cấp</DialogTitle>
            <DialogDescription>
              {selectedSupplier
                ? `${selectedSupplier.name} - ${selectedSupplier.phone}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[min(60vh,28rem)] overflow-y-auto overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã PN</TableHead>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Tổng tiền</TableHead>
                  <TableHead>Đã trả NCC</TableHead>
                  <TableHead>Công nợ NCC</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Thanh toán</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {supplierReceipts.map((row) => (
                  <TableRow
                    key={row.id}
                    onDoubleClick={() => openReceiptDetail(row.id)}
                    className="cursor-pointer"
                  >
                    <TableCell>{row.id}</TableCell>
                    <TableCell>
                      {new Date(row.date).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell>
                      {formatMoneyViWithUnit(row.totalAmount)}
                    </TableCell>
                    <TableCell>
                      {formatMoneyViWithUnit(row.amountPaid)}
                    </TableCell>
                    <TableCell
                      className={
                        row.debtAmount > 0 ? "font-semibold text-red-600" : ""
                      }
                    >
                      {formatMoneyViWithUnit(row.debtAmount)}
                    </TableCell>
                    <TableCell>{row.status}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {row.debtAmount > 0 ? (
                        <div className="flex items-center gap-2">
                          <CurrencyInput
                            value={
                              supplierPayAmountById[row.id] ?? row.debtAmount
                            }
                            onValueChange={(n) =>
                              setSupplierPayAmountById((prev) => ({
                                ...prev,
                                [row.id]: Math.max(0, n),
                              }))
                            }
                            className="h-8 w-36"
                          />
                          <Button
                            size="sm"
                            onClick={() => paySupplierReceiptDebt(row)}
                            disabled={payingSupplierReceiptId === row.id}
                          >
                            {payingSupplierReceiptId === row.id
                              ? "Đang trả..."
                              : "Thanh toán"}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Đã đủ
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Invoice Detail Modal */}
      <Dialog open={invoiceDetailOpen} onOpenChange={setInvoiceDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Chi tiết hóa đơn</DialogTitle>
            <DialogDescription>
              Thông tin chi tiết về hóa đơn bán hàng
            </DialogDescription>
          </DialogHeader>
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
                    {invoiceDetail.items.map((item) => (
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
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Receipt Detail Modal */}
      <Dialog open={receiptDetailOpen} onOpenChange={setReceiptDetailOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Chi tiết phiếu nhập</DialogTitle>
            <DialogDescription>
              Thông tin chi tiết về phiếu nhập hàng
            </DialogDescription>
          </DialogHeader>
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
                    ? `Còn nợ: ${formatMoneyViWithUnit(receiptDetail.debtAmount)}`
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
                    {receiptDetail.items.map((item) => (
                      <TableRow key={`${item.productId}-${item.productName}`}>
                        <TableCell>{item.productName}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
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
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
