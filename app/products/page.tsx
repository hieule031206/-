"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageIcon,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { CurrencyInput } from "@/components/currency-input";
import { SearchWithSuggestions } from "@/components/search-with-suggestions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { formatMoneyViWithUnit } from "@/lib/currency";
import { UNIT_BASE_VI, UNIT_BOX_VI } from "@/lib/units";

type ChannelPrice = { id_kenh: number; gia_ban: number };

type MasterProduct = {
  id: string;
  imageUrl: string;
  sku: string;
  name: string;
  baseUnit: string;
  hasConversionUnit: boolean;
  convertedUnitName: string;
  conversionRatio: number;
  stock: number;
  mac: number;
  channelPrices: ChannelPrice[];
  status: "active" | "inactive";
  trang_thai: "dang_ban" | "ngung_ban";
  tags: { id: number; name: string }[];
  tagIds: number[];
};

const defaultForm: MasterProduct = {
  id: "",
  imageUrl: "",
  sku: "",
  name: "",
  baseUnit: UNIT_BASE_VI,
  hasConversionUnit: false,
  convertedUnitName: "",
  conversionRatio: 1,
  stock: 0,
  mac: 0,
  channelPrices: [],
  status: "active",
  trang_thai: "dang_ban",
  tags: [],
  tagIds: [],
};

function productToForm(p: MasterProduct): MasterProduct {
  return { ...p };
}

export default function ProductsPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"add" | "edit">("add");
  const [products, setProducts] = useState<MasterProduct[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [form, setForm] = useState<MasterProduct>(defaultForm);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [tags, setTags] = useState<{ id: number; name: string }[]>([]);
  const [tagSearch, setTagSearch] = useState("");
  const [showTagDropdown, setShowTagDropdown] = useState(false);
  const [channels, setChannels] = useState<{ id: number; ten_kenh: string }[]>(
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [prodRes, tagsRes, chRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/tags", { cache: "no-store" }),
        fetch("/api/channels", { cache: "no-store" }),
      ]);
      if (cancelled) return;
      if (prodRes.ok) {
        const rows = (await prodRes.json()) as MasterProduct[];
        const byId = new Map<string, MasterProduct>();
        for (const r of rows) if (!byId.has(r.id)) byId.set(r.id, r);
        if (!cancelled) setProducts([...byId.values()]);
      }
      if (tagsRes.ok && !cancelled) setTags(await tagsRes.json());
      if (chRes.ok && !cancelled) setChannels(await chRes.json());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "all" ? true : item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [products, search, statusFilter]);

  const searchSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((p) => ({
        key: p.id,
        item: p,
        label: p.name,
        hint: `SKU: ${p.sku}`,
      }));
  }, [products, search]);

  const uploadImage = async (file: File) => {
    setUploadingImage(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/products/upload-image", {
      method: "POST",
      body: fd,
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      toast.error(data?.message || "Upload ảnh thất bại.");
      setUploadingImage(false);
      return;
    }
    const { url } = (await res.json()) as { url: string };
    setForm((prev) => ({ ...prev, imageUrl: url }));
    setUploadingImage(false);
  };

  const openAdd = () => {
    setDialogMode("add");
    setForm({ ...defaultForm });
    setDialogOpen(true);
  };

  const openEdit = (p: MasterProduct) => {
    setDialogMode("edit");
    setForm(productToForm(p));
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setForm({ ...defaultForm });
    setDialogMode("add");
  };

  const submitProduct = () => {
    if (!form.sku.trim() || !form.name.trim()) {
      toast.error("Vui lòng nhập SKU và tên sản phẩm.");
      return;
    }

    setSaving(true);
    void (async () => {
      const body = {
        sku: form.sku,
        name: form.name,
        imageUrl: form.imageUrl,
        baseUnit: UNIT_BASE_VI,
        hasConversionUnit: form.hasConversionUnit,
        convertedUnitName: form.hasConversionUnit ? UNIT_BOX_VI : "",
        conversionRatio: form.conversionRatio,
        stock: form.stock,
        mac: form.mac,
        channelPrices: form.channelPrices,
        status: form.status === "inactive" ? "INACTIVE" : "ACTIVE",
        tagIds: form.tagIds,
      };

      if (dialogMode === "add") {
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            message?: string;
          } | null;
          toast.error(data?.message || "Lưu sản phẩm thất bại.");
          setSaving(false);
          return;
        }
        const created = (await res.json()) as MasterProduct;
        setProducts((prev) => {
          const rest = prev.filter((p) => p.id !== created.id);
          return [created, ...rest];
        });
        toast.success("Đã thêm sản phẩm mới.");
      } else {
        const res = await fetch(`/api/products/${form.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            message?: string;
          } | null;
          toast.error(data?.message || "Cập nhật sản phẩm thất bại.");
          setSaving(false);
          return;
        }
        const updated = (await res.json()) as MasterProduct;
        setProducts((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p)),
        );
        toast.success("Đã cập nhật sản phẩm.");
      }

      closeDialog();
      setSaving(false);
    })();
  };

  const formFields = (
    <>
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-700">
          Thông tin chung
        </h4>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1.5 md:col-span-3">
            <Label>Ảnh sản phẩm</Label>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadImage(file);
                e.target.value = "";
              }}
            />
            {form.imageUrl ? (
              <div className="relative w-32 h-32 rounded-md border overflow-hidden group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.imageUrl}
                  alt="Ảnh sản phẩm"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="rounded-full bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                    title="Thay ảnh"
                  >
                    <Upload className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, imageUrl: "" }))
                    }
                    className="rounded-full bg-white p-1.5 text-red-600 hover:bg-red-50"
                    title="Xóa ảnh"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage}
                className="flex h-32 w-32 flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-slate-400 hover:bg-slate-100 disabled:opacity-60 transition-colors"
              >
                {uploadingImage ? (
                  <span className="text-xs">Đang tải...</span>
                ) : (
                  <>
                    <Upload className="h-6 w-6" />
                    <span className="text-xs text-center px-2">
                      Chọn ảnh
                      <br />
                      (JPG, PNG, WEBP)
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="name">Tên sản phẩm</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Ví dụ: Máy khoan Bosch GSB 550"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sku">SKU</Label>
            <Input
              id="sku"
              value={form.sku}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, sku: e.target.value }))
              }
              placeholder="BK-001"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-700">
          Thiết lập đơn vị
        </h4>
        <p className="text-sm text-slate-600">
          Đơn vị tồn kho cố định:{" "}
          <span className="font-medium">{UNIT_BASE_VI}</span>. Có thể bán theo{" "}
          <span className="font-medium">{UNIT_BOX_VI}</span> nếu bật quy đổi bên
          dưới.
        </p>
        <div className="flex items-center gap-2 rounded-md border p-3">
          <Checkbox
            id="hasConversion"
            checked={form.hasConversionUnit}
            onCheckedChange={(checked) =>
              setForm((prev) => ({
                ...prev,
                hasConversionUnit: Boolean(checked),
                convertedUnitName: Boolean(checked) ? UNIT_BOX_VI : "",
              }))
            }
          />
          <Label htmlFor="hasConversion">
            Cho phép bán theo {UNIT_BOX_VI} (quy đổi sang {UNIT_BASE_VI})
          </Label>
        </div>
        {form.hasConversionUnit && (
          <div className="space-y-1.5 md:max-w-sm">
            <Label htmlFor="conversionRatio">
              1 {UNIT_BOX_VI} = bao nhiêu {UNIT_BASE_VI}?
            </Label>
            <Input
              id="conversionRatio"
              type="number"
              min={1}
              value={form.conversionRatio}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  conversionRatio: Math.max(1, Number(e.target.value) || 1),
                }))
              }
              placeholder="Ví dụ: 12"
            />
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-700">Tags</h4>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {form.tags.map((tag) => (
              <Badge
                key={tag.id}
                variant="secondary"
                className="cursor-pointer"
              >
                {tag.name}
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      tags: prev.tags.filter((t) => t.id !== tag.id),
                      tagIds: (prev.tagIds || []).filter((id) => id !== tag.id),
                    }));
                  }}
                  className="ml-1 hover:text-red-500"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
          <div className="relative">
            <Input
              placeholder="Tìm hoặc tạo tag mới..."
              value={tagSearch}
              onChange={(e) => {
                setTagSearch(e.target.value);
                setShowTagDropdown(true);
              }}
              onFocus={() => setShowTagDropdown(true)}
              onBlur={() => setTimeout(() => setShowTagDropdown(false), 200)}
            />
            {showTagDropdown && tagSearch && (
              <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                {tags
                  .filter((t) =>
                    t.name.toLowerCase().includes(tagSearch.toLowerCase()),
                  )
                  .filter((t) => !(form.tagIds || []).includes(t.id))
                  .map((tag) => (
                    <div
                      key={tag.id}
                      className="px-3 py-2 hover:bg-slate-100 cursor-pointer"
                      onMouseDown={() => {
                        setForm((prev) => ({
                          ...prev,
                          tags: [...prev.tags, tag],
                          tagIds: [...(prev.tagIds || []), tag.id],
                        }));
                        setTagSearch("");
                        setShowTagDropdown(false);
                      }}
                    >
                      {tag.name}
                    </div>
                  ))}
                {!tags.some(
                  (t) => t.name.toLowerCase() === tagSearch.toLowerCase(),
                ) && (
                  <div
                    className="px-3 py-2 hover:bg-slate-100 cursor-pointer text-blue-600"
                    onMouseDown={async () => {
                      const res = await fetch("/api/tags", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: tagSearch }),
                      });
                      if (res.ok) {
                        const newTag = (await res.json()) as {
                          id: number;
                          name: string;
                        };
                        setTags((prev) => [...prev, newTag]);
                        setForm((prev) => ({
                          ...prev,
                          tags: [...prev.tags, newTag],
                          tagIds: [...(prev.tagIds || []), newTag.id],
                        }));
                        setTagSearch("");
                        setShowTagDropdown(false);
                        toast.success("Đã tạo tag mới.");
                      }
                    }}
                  >
                    Tạo tag "{tagSearch}"
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-700">
          Giá bán đa kênh (VND)
        </h4>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {channels.map((ch) => {
            const cp = form.channelPrices.find((p) => p.id_kenh === ch.id);
            return (
              <div key={ch.id} className="space-y-1.5">
                <Label>Giá {ch.ten_kenh}</Label>
                <CurrencyInput
                  value={cp?.gia_ban ?? 0}
                  onValueChange={(n) =>
                    setForm((prev) => ({
                      ...prev,
                      channelPrices: [
                        ...prev.channelPrices.filter(
                          (p) => p.id_kenh !== ch.id,
                        ),
                        { id_kenh: ch.id, gia_ban: n },
                      ],
                    }))
                  }
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-slate-700">
          Tồn kho và giá vốn
        </h4>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="mac">MAC (giá vốn, VND)</Label>
            <CurrencyInput
              id="mac"
              value={form.mac}
              onValueChange={(n) => setForm((prev) => ({ ...prev, mac: n }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="stock">Tồn kho (số lượng)</Label>
            <Input
              id="stock"
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  stock: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                }))
              }
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Trạng thái</Label>
        <Select
          value={form.status}
          onValueChange={(v) =>
            setForm((prev) => ({ ...prev, status: v as "active" | "inactive" }))
          }
          items={[
            { value: "active", label: "Đang bán" },
            { value: "inactive", label: "Ngưng bán" },
          ]}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Đang bán</SelectItem>
            <SelectItem value="inactive">Ngưng bán</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  );

  return (
    <Card>
      <CardHeader className="space-y-4 p-3 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Quản lý Hàng hóa</CardTitle>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={openAdd}>
              <Plus className="mr-2 h-4 w-4" /> Thêm sản phẩm
            </Button>
            <Dialog
              open={dialogOpen}
              onOpenChange={(o) => {
                if (!o) closeDialog();
              }}
            >
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                  <DialogTitle>
                    {dialogMode === "add"
                      ? "Thêm sản phẩm mới"
                      : "Sửa sản phẩm"}
                  </DialogTitle>
                  <DialogDescription>
                    {dialogMode === "add"
                      ? "Nhập đầy đủ thông tin để khởi tạo hàng hóa và giá bán đa kênh."
                      : "Cập nhật thông tin sản phẩm và đồng bộ lên hệ thống."}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-5">{formFields}</div>

                <DialogFooter className="sticky bottom-0 bg-white border-t pt-4 pb-4 sm:pb-0">
                  <Button variant="outline" type="button" onClick={closeDialog}>
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    onClick={submitProduct}
                    disabled={saving}
                  >
                    {saving
                      ? "Đang lưu..."
                      : dialogMode === "add"
                        ? "Lưu sản phẩm"
                        : "Cập nhật"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2 md:grid-cols-3 md:gap-3">
          <SearchWithSuggestions
            value={search}
            onValueChange={setSearch}
            suggestions={searchSuggestions}
            onSelect={(p) => {
              setSearch(p.name);
            }}
            placeholder="Tìm theo mã hoặc tên sản phẩm..."
            emptyHint="Không có sản phẩm khớp."
          />
          <Select
            value={statusFilter}
            onValueChange={(v) =>
              setStatusFilter(v as "all" | "active" | "inactive")
            }
            items={[
              { value: "all", label: "Tất cả" },
              { value: "active", label: "Đang bán" },
              { value: "inactive", label: "Ngưng bán" },
            ]}
          >
            <SelectTrigger>
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả</SelectItem>
              <SelectItem value="active">Đang bán</SelectItem>
              <SelectItem value="inactive">Ngưng bán</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent className="p-2 md:p-6">
        {/* Desktop Table */}
        <div className="hidden md:block max-h-[min(70vh,40rem)] overflow-y-auto overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ảnh</TableHead>
                <TableHead>Mã SP</TableHead>
                <TableHead>Tên sản phẩm</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Đơn vị</TableHead>
                <TableHead>Tồn kho</TableHead>
                <TableHead>Giá vốn MAC</TableHead>
                <TableHead>Giá bán đa kênh</TableHead>
                <TableHead>Hành động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex h-9 w-9 items-center justify-center rounded border bg-slate-50 overflow-hidden">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-slate-500" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{item.sku}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        item.trang_thai === "dang_ban" ? "default" : "secondary"
                      }
                      className={
                        item.trang_thai === "dang_ban"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-700"
                      }
                    >
                      {item.trang_thai === "dang_ban"
                        ? "Đang bán"
                        : "Ngừng bán"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p>{item.baseUnit}</p>
                      {item.hasConversionUnit && (
                        <p className="text-xs text-slate-500">
                          1 {item.convertedUnitName} = {item.conversionRatio}{" "}
                          {item.baseUnit}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        item.stock > 10
                          ? "bg-emerald-100 text-emerald-700"
                          : item.stock < 5
                            ? "bg-red-100 text-red-700"
                            : "bg-orange-100 text-orange-700"
                      }
                    >
                      {item.stock}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatMoneyViWithUnit(item.mac)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {(item.channelPrices ?? []).map((cp) => {
                        const ch = channels.find((c) => c.id === cp.id_kenh);
                        return (
                          <Badge key={cp.id_kenh} variant="outline">
                            {ch?.ten_kenh ?? `Kênh ${cp.id_kenh}`}:{" "}
                            {formatMoneyViWithUnit(cp.gia_ban)}
                          </Badge>
                        );
                      })}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="mr-1 h-3.5 w-3.5" />
                      Sửa
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden h-[calc(100vh-250px)] overflow-y-auto space-y-2">
          {filteredProducts.length === 0 && (
            <div className="flex h-28 items-center justify-center text-sm text-slate-500">
              Không tìm thấy sản phẩm.
            </div>
          )}
          {filteredProducts.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border bg-slate-50 overflow-hidden">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-slate-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold truncate">{item.name}</p>
                      <Badge
                        variant={
                          item.trang_thai === "dang_ban"
                            ? "default"
                            : "secondary"
                        }
                        className={
                          item.trang_thai === "dang_ban"
                            ? "bg-emerald-100 text-emerald-700 text-[10px] px-1.5 py-0"
                            : "bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0"
                        }
                      >
                        {item.trang_thai === "dang_ban"
                          ? "Đang bán"
                          : "Ngừng bán"}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span>{item.sku}</span>
                      <span>
                        {item.baseUnit}
                        {item.hasConversionUnit
                          ? ` · 1 ${item.convertedUnitName} = ${item.conversionRatio} ${item.baseUnit}`
                          : ""}
                      </span>
                      <Badge
                        className={`text-[10px] px-1.5 py-0 ${
                          item.stock > 10
                            ? "bg-emerald-100 text-emerald-700"
                            : item.stock < 5
                              ? "bg-red-100 text-red-700"
                              : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        Tồn: {item.stock}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    onClick={() => openEdit(item)}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
