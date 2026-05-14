"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ImageIcon,
  Minus,
  Package2,
  Plus,
  ShoppingCart,
  Trash2,
  RefreshCw,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { CurrencyInput } from "@/components/currency-input";
import { CustomerSearch } from "@/components/customer-search";
import { SearchWithSuggestions } from "@/components/search-with-suggestions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatMoneyViWithUnit } from "@/lib/currency";
import { UNIT_BASE_VI, UNIT_BOX_VI } from "@/lib/units";
import { createBrowserClient } from "@/lib/supabase/client";
import { useDoubleTap } from "@/hooks/use-double-tap";

type SaleUnit = "piece" | "box";

type DbChannel = { id: number; ten_kenh: string; phan_tram_phi: number };
type DbProduct = {
  id: number;
  sku: string;
  name: string;
  imageUrl: string | null;
  baseUnit: string;
  stock: number;
  minStock: number;
  conversion: { ten_don_vi: string; ty_le_quy_doi: number } | null;
  prices: { id_kenh: number; gia_ban: number }[];
  tags: { id: number; name: string }[];
};
type DbTag = { id: number; name: string };

type CartItem = {
  productId: number;
  name: string;
  quantity: number;
  customPrice: number;
  stock: number;
  boxSize: number;
  unit: SaleUnit;
  baseUnit: string;
};

const ProductCard = memo(function ProductCard({
  product,
  selectedChannelId,
  addToCart,
}: {
  product: DbProduct;
  selectedChannelId: number | null;
  addToCart: (product: DbProduct) => void;
}) {
  const handleDoubleTap = useDoubleTap({
    onDoubleTap: () => addToCart(product),
    delay: 300,
  });

  return (
    <button
      onClick={handleDoubleTap}
      onTouchStart={handleDoubleTap}
      className="text-left select-none touch-manipulation w-full"
    >
      <Card className="transition hover:border-orange-300 hover:shadow-sm">
        <CardContent className="space-y-3 p-4">
          <div className="aspect-square w-full rounded-md border bg-slate-50 overflow-hidden flex items-center justify-center">
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.imageUrl}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-8 w-8 text-slate-300" />
            )}
          </div>
          <p className="line-clamp-2 min-h-10 font-semibold">{product.name}</p>
          <p className="text-lg font-bold text-emerald-600">
            {formatMoneyViWithUnit(
              selectedChannelId
                ? (product.prices.find((p) => p.id_kenh === selectedChannelId)
                    ?.gia_ban ?? 0)
                : 0,
            )}
          </p>
          <Badge
            className={
              product.stock > 10
                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                : product.stock > 2
                  ? "bg-orange-100 text-orange-700 hover:bg-orange-100"
                  : "bg-red-100 text-red-700 hover:bg-red-100"
            }
          >
            Tồn kho: {product.stock} {UNIT_BASE_VI}
          </Badge>
        </CardContent>
      </Card>
    </button>
  );
});

export default function PosPage() {
  const [channels, setChannels] = useState<DbChannel[]>([]);
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [tags, setTags] = useState<DbTag[]>([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeTagId, setActiveTagId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [selectedChannelId, setSelectedChannelId] = useState<number | null>(
    null,
  );
  const [discount, setDiscount] = useState(0);
  const [packagingFee, setPackagingFee] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const channelLocked = cart.length > 0;
  const [syncing, setSyncing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "CONNECTED" | "DISCONNECTED" | "ERROR"
  >("DISCONNECTED");
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProducts = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/pos/products", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as DbProduct[];
      setProducts(data);
    } catch (error) {
      console.error("Failed to fetch products:", error);
      toast.error("Không thể tải danh sách sản phẩm");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [chRes, prRes, tagsRes] = await Promise.all([
        fetch("/api/channels", { cache: "no-store" }),
        fetch("/api/pos/products", { cache: "no-store" }),
        fetch("/api/tags", { cache: "no-store" }),
      ]);
      if (!cancelled && chRes.ok) {
        const ch = (await chRes.json()) as DbChannel[];
        setChannels(ch);
        setSelectedChannelId((prev) =>
          prev === null && ch.length ? ch[0].id : prev,
        );
      }
      if (!cancelled && prRes.ok) {
        setProducts((await prRes.json()) as DbProduct[]);
      }
      if (!cancelled && tagsRes.ok) {
        setTags((await tagsRes.json()) as DbTag[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Supabase Realtime subscription for san_pham table
  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase
      .channel("san_pham_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "san_pham",
        },
        (payload) => {
          switch (payload.eventType) {
            case "INSERT":
            case "UPDATE":
              // Fetch all products on insert/update to ensure consistency
              fetchProducts();
              break;
            case "DELETE":
              // Remove deleted product from the list
              const deletedId = payload.old.id;
              setProducts((prev) =>
                prev.filter((product) => product.id !== deletedId),
              );
              break;
          }
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnectionStatus("CONNECTED");
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setConnectionStatus("ERROR");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const selectedChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) ?? null,
    [channels, selectedChannelId],
  );

  const channelSelectItems = useMemo(
    () =>
      channels.map((c) => ({
        value: String(c.id),
        label: `${c.ten_kenh} (Phí ${c.phan_tram_phi}%)`,
      })),
    [channels],
  );

  const saleUnitSelectItems = useMemo(
    () => [
      { value: "piece", label: UNIT_BASE_VI },
      { value: "box", label: UNIT_BOX_VI },
    ],
    [],
  );

  useEffect(() => {
    if (!selectedChannelId || cart.length === 0) return;
    setCart((prev) =>
      prev.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return item;
        const nextPrice = Number(
          product.prices.find((p) => p.id_kenh === selectedChannelId)
            ?.gia_ban ?? 0,
        );
        return { ...item, customPrice: nextPrice };
      }),
    );
  }, [selectedChannelId, products]); // reprice all cart lines when channel changes

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const matchKeyword = product.name
          .toLowerCase()
          .includes(searchTerm.trim().toLowerCase());
        const matchTag =
          activeTagId === null ||
          product.tags?.some((t) => t.id === activeTagId);
        return matchKeyword && matchTag;
      }),
    [searchTerm, activeTagId, products],
  );

  const productSuggestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((p) => ({
        key: String(p.id),
        item: p,
        label: p.name,
        hint: `${p.sku} · Tồn ${p.stock}`,
      }));
  }, [products, searchTerm]);

  const getUnitMultiplier = (item: CartItem) =>
    item.unit === "box" ? item.boxSize : 1;
  const maxQuantity = (item: CartItem) =>
    item.unit === "box"
      ? Math.max(1, Math.floor(item.stock / item.boxSize))
      : item.stock;

  const addToCart = useCallback(
    (product: DbProduct) => {
      setCart((prev) => {
        const found = prev.find((item) => item.productId === product.id);
        if (found) {
          return prev.map((item) =>
            item.productId === product.id
              ? {
                  ...item,
                  quantity: Math.min(item.quantity + 1, maxQuantity(item)),
                }
              : item,
          );
        }

        const boxSize = product.conversion
          ? Number(product.conversion.ty_le_quy_doi)
          : 1;
        const priceForChannel =
          selectedChannelId === null
            ? 0
            : (product.prices.find((p) => p.id_kenh === selectedChannelId)
                ?.gia_ban ?? 0);

        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            quantity: 1,
            customPrice: Number(priceForChannel) || 0,
            stock: Number(product.stock) || 0,
            boxSize: Number(boxSize) || 1,
            unit: "piece",
            baseUnit: UNIT_BASE_VI,
          },
        ];
      });
    },
    [selectedChannelId, products],
  );

  const updateQuantity = (productId: number, nextQty: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const safeQty = Number.isFinite(nextQty) ? nextQty : 0;
        const qty = Math.max(0, Math.min(safeQty, maxQuantity(item)));
        return { ...item, quantity: qty };
      }),
    );
  };

  const updateCustomPrice = (productId: number, value: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, customPrice: Math.max(0, value || 0) }
          : item,
      ),
    );
  };

  const updateUnit = (productId: number, unit: SaleUnit) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const oldUnit = item.unit;
        const updated = { ...item, unit };
        // Adjust customPrice when switching units
        // Ensure: Price = BasePrice × ConversionRate
        // When switching to box: multiply by boxSize (conversion rate)
        // When switching to piece: divide by boxSize (conversion rate)
        if (oldUnit === "piece" && unit === "box") {
          updated.customPrice = updated.customPrice * updated.boxSize;
        } else if (oldUnit === "box" && unit === "piece") {
          updated.customPrice = updated.customPrice / updated.boxSize;
        }
        return {
          ...updated,
          quantity: Math.min(updated.quantity, maxQuantity(updated)),
        };
      }),
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.customPrice * item.quantity, 0),
    [cart],
  );
  const feePercent = selectedChannel?.phan_tram_phi ?? 0;
  const platformFee = Math.round((subtotal * feePercent) / 100);
  // Packaging fee is added to the total order value
  // Customer pays: subtotal + packagingFee - discount - platformFee
  const finalPayable = Math.max(
    subtotal + Number(packagingFee) - discount - platformFee,
    0,
  );

  const handleSaveInvoice = async () => {
    if (isSubmitting) return;
    if (!selectedChannelId) {
      toast.error("Vui lòng chọn kênh bán.");
      return;
    }
    if (cart.length === 0) {
      toast.error("Giỏ hàng đang trống.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error("Vui lòng nhập đầy đủ tên khách hàng và số điện thoại.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          channelId: selectedChannelId,
          discount,
          packagingFee: Number(packagingFee),
          amountPaid,
          items: cart.map((i) => ({
            productId: i.productId,
            unit: i.unit === "box" ? UNIT_BOX_VI : UNIT_BASE_VI,
            quantity: i.quantity,
            unitPrice: i.customPrice,
          })),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(data?.message || "Lưu hóa đơn thất bại.");
        return;
      }
      const data = (await res.json()) as {
        tong_thanh_toan: number;
        loi_nhuan_rong: number;
        id: number;
        cong_no: number;
        trang_thai: string;
      };
      toast.success(
        `Hóa đơn đã lưu. Tổng thu: ${formatMoneyViWithUnit(data.tong_thanh_toan)}. ${
          data.cong_no > 0
            ? `Công nợ: ${formatMoneyViWithUnit(data.cong_no)}.`
            : "Đã thanh toán đủ."
        } Lãi ròng: ${formatMoneyViWithUnit(data.loi_nhuan_rong)}.`,
      );
      setCart([]);
      setDiscount(0);
      setPackagingFee(0);
      setAmountPaid(0);
      setCartDrawerOpen(false);
    } catch {
      toast.error("Lỗi kết nối. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid h-full grid-cols-1 gap-4 xl:grid-cols-12">
      <Card className="xl:col-span-7">
        <CardContent className="flex h-[calc(100vh-8.5rem)] flex-col gap-4 p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <SearchWithSuggestions
                value={searchTerm}
                onValueChange={setSearchTerm}
                suggestions={productSuggestions}
                onSelect={(p) => {
                  addToCart(p);
                  setSearchTerm("");
                }}
                placeholder="Tìm sản phẩm theo tên hoặc SKU..."
                inputClassName="h-11"
                emptyHint="Không có sản phẩm khớp."
              />
              <Button
                variant="outline"
                size="sm"
                onClick={fetchProducts}
                disabled={syncing}
                className="flex items-center gap-2"
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                />
                {syncing ? "Đang đồng bộ..." : "Đồng bộ"}
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={selectedChannelId ? String(selectedChannelId) : ""}
                onValueChange={(v) => {
                  if (!channelLocked && v) setSelectedChannelId(Number(v));
                }}
                items={channelSelectItems}
              >
                <SelectTrigger
                  className="h-10 flex-1 min-w-0"
                  disabled={channelLocked}
                >
                  <SelectValue placeholder="Chọn kênh bán" />
                </SelectTrigger>
                <SelectContent>
                  {channels.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.ten_kenh} (Phí {c.phan_tram_phi}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {channelLocked && (
                <span className="text-xs text-amber-700 shrink-0">Đã khóa</span>
              )}
            </div>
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
                {connectionStatus === "CONNECTED"
                  ? "Đã kết nối"
                  : "Ngắt kết nối"}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={activeTagId === null ? "default" : "outline"}
                onClick={() => setActiveTagId(null)}
              >
                Tất cả
              </Button>
              {tags.map((tag) => (
                <Button
                  key={tag.id}
                  variant={activeTagId === tag.id ? "default" : "outline"}
                  onClick={() => setActiveTagId(tag.id)}
                >
                  {tag.name}
                </Button>
              ))}
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1 rounded-md border bg-white p-3 overflow-y-auto -webkit-overflow-scrolling: touch">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  selectedChannelId={selectedChannelId}
                  addToCart={addToCart}
                />
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      <Card className="xl:col-span-5 hidden lg:block">
        <CardContent className="flex h-[calc(100vh-8.5rem)] flex-col p-4">
          <div className="space-y-3">
            <CardTitle className="text-lg">Giỏ hàng / Thanh toán</CardTitle>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <CustomerSearch
                name={customerName}
                phone={customerPhone}
                onNameChange={setCustomerName}
                onPhoneChange={setCustomerPhone}
              />
            </div>
            {selectedChannel && (
              <p className="text-xs text-slate-500">
                Kênh:{" "}
                <span className="font-semibold text-slate-700">
                  {selectedChannel.ten_kenh}
                </span>
                {selectedChannel.phan_tram_phi > 0 && (
                  <span className="text-amber-600">
                    {" "}
                    (Phí {selectedChannel.phan_tram_phi}%)
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="mt-4 min-h-0 flex-1 rounded-md border">
            <ScrollArea className="h-full overflow-y-auto -webkit-overflow-scrolling: touch">
              <div className="space-y-2 p-3">
                {cart.length === 0 && (
                  <div className="flex h-28 flex-col items-center justify-center gap-2 text-sm text-slate-500">
                    <Package2 className="h-5 w-5" />
                    Chưa có sản phẩm trong giỏ.
                  </div>
                )}
                {cart.map((item) => (
                  <Card key={item.productId}>
                    <CardContent className="p-2">
                      <div className="grid grid-cols-12 items-center gap-2">
                        <p className="col-span-4 truncate text-sm font-semibold">
                          {item.name}
                        </p>
                        <Select
                          value={item.unit}
                          onValueChange={(v) =>
                            v && updateUnit(item.productId, v as SaleUnit)
                          }
                          items={saleUnitSelectItems}
                        >
                          <SelectTrigger className="col-span-2 h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="piece">
                              {UNIT_BASE_VI}
                            </SelectItem>
                            <SelectItem value="box">{UNIT_BOX_VI}</SelectItem>
                          </SelectContent>
                        </Select>
                        <CurrencyInput
                          value={item.customPrice}
                          onValueChange={(n) =>
                            updateCustomPrice(item.productId, n)
                          }
                          className="col-span-2 h-9"
                        />
                        <div className="col-span-3 flex flex-wrap items-center gap-1">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8"
                            onClick={() =>
                              updateQuantity(item.productId, item.quantity - 1)
                            }
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            type="number"
                            value={item.quantity}
                            onChange={(e) =>
                              updateQuantity(
                                item.productId,
                                Number(e.target.value),
                              )
                            }
                            className="h-8 w-20 text-center"
                          />
                          <span className="text-muted-foreground min-w-[2.25rem] text-xs font-semibold">
                            {item.unit === "box" ? UNIT_BOX_VI : UNIT_BASE_VI}
                          </span>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8"
                            onClick={() =>
                              updateQuantity(item.productId, item.quantity + 1)
                            }
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="col-span-1 flex justify-end">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => removeFromCart(item.productId)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Đơn giá áp dụng:{" "}
                        {formatMoneyViWithUnit(item.customPrice)}
                        {item.unit === "box"
                          ? ` (×${item.boxSize} ${UNIT_BASE_VI}/${UNIT_BOX_VI})`
                          : ""}
                      </p>
                      <p className="mt-1 text-right text-xs font-semibold text-slate-600">
                        Thành tiền:{" "}
                        {formatMoneyViWithUnit(
                          item.customPrice * item.quantity,
                        )}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </div>

          <Card className="mt-4">
            <CardContent className="space-y-3 p-3">
              <div className="flex justify-between text-sm">
                <span>Tổng tiền hàng</span>
                <span className="font-semibold">
                  {formatMoneyViWithUnit(subtotal)}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-sm">Giảm giá (VND)</span>
                <CurrencyInput value={discount} onValueChange={setDiscount} />
              </div>
              <div className="space-y-1">
                <span className="text-sm">Khách trả trước (VND)</span>
                <CurrencyInput
                  value={amountPaid}
                  onValueChange={(n) => setAmountPaid(Math.max(0, n))}
                />
              </div>
              <div className="flex justify-between text-sm">
                <span>Phí sàn ({feePercent}%)</span>
                <span className="font-semibold text-amber-600">
                  {formatMoneyViWithUnit(platformFee)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="font-semibold">Khách cần trả</span>
                <span className="text-2xl font-extrabold text-orange-600">
                  {formatMoneyViWithUnit(finalPayable)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Trạng thái thanh toán</span>
                <span
                  className={
                    amountPaid >= finalPayable
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-red-700"
                  }
                >
                  {amountPaid >= finalPayable
                    ? "Đã thanh toán"
                    : `Còn nợ: ${formatMoneyViWithUnit(Math.max(finalPayable - amountPaid, 0))}`}
                </span>
              </div>
              <Button
                size="lg"
                className="h-14 w-full text-base font-bold"
                onClick={handleSaveInvoice}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Đang lưu...
                  </span>
                ) : (
                  "LƯU & IN HÓA ĐƠN"
                )}
              </Button>
            </CardContent>
          </Card>
        </CardContent>
      </Card>

      {/* Mobile Floating Cart Button */}
      <div className="lg:hidden fixed bottom-4 right-4 z-50">
        <Button
          size="lg"
          onClick={() => setCartDrawerOpen(true)}
          className="h-16 w-16 rounded-full shadow-lg bg-orange-600 hover:bg-orange-700"
        >
          <ShoppingCart className="h-6 w-6" />
          {cart.length > 0 && (
            <Badge className="absolute -top-1 -right-1 h-6 w-6 flex items-center justify-center bg-red-600 text-white text-xs font-bold rounded-full">
              {cart.length}
            </Badge>
          )}
        </Button>
      </div>

      {/* Mobile Cart Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setCartDrawerOpen(false)}
          />
          <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-xl">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b px-6 py-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Giỏ hàng ({cart.length} sản phẩm)
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setCartDrawerOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Cart Items */}
              <div
                className="flex-1 overflow-y-auto p-3 space-y-2"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                {cart.length === 0 && (
                  <div className="flex h-28 flex-col items-center justify-center gap-2 text-sm text-slate-500">
                    <Package2 className="h-5 w-5" />
                    Chưa có sản phẩm trong giỏ.
                  </div>
                )}
                {cart.map((item) => (
                  <Card key={item.productId}>
                    <CardContent className="p-2.5 space-y-2">
                      {/* Row 1: Product name + Delete */}
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex-1 min-w-0 truncate text-sm font-semibold text-slate-800">
                          {item.name}
                        </p>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 shrink-0 text-red-500 hover:bg-red-50 hover:text-red-700"
                          onClick={() => removeFromCart(item.productId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      {/* Row 2: Unit Select + Price Input */}
                      <div className="flex items-center gap-2">
                        <Select
                          value={item.unit}
                          onValueChange={(v) =>
                            v && updateUnit(item.productId, v as SaleUnit)
                          }
                          items={saleUnitSelectItems}
                        >
                          <SelectTrigger className="h-9 w-[90px] shrink-0 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="piece">
                              {UNIT_BASE_VI}
                            </SelectItem>
                            <SelectItem value="box">{UNIT_BOX_VI}</SelectItem>
                          </SelectContent>
                        </Select>
                        <CurrencyInput
                          value={item.customPrice}
                          onValueChange={(n) =>
                            updateCustomPrice(item.productId, n)
                          }
                          className="h-9 flex-1 min-w-0 text-sm"
                          inputMode="decimal"
                        />
                      </div>
                      {/* Row 3: Qty controls + Subtotal */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 shrink-0"
                            onClick={() =>
                              updateQuantity(item.productId, item.quantity - 1)
                            }
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={item.quantity}
                            onChange={(e) =>
                              updateQuantity(
                                item.productId,
                                Number(e.target.value),
                              )
                            }
                            className="h-8 w-14 text-center text-sm"
                          />
                          <span className="text-muted-foreground text-xs font-medium">
                            {item.unit === "box" ? UNIT_BOX_VI : UNIT_BASE_VI}
                          </span>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 shrink-0"
                            onClick={() =>
                              updateQuantity(item.productId, item.quantity + 1)
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <p className="text-xs font-semibold text-slate-700 shrink-0">
                          {formatMoneyViWithUnit(
                            item.customPrice * item.quantity,
                          )}
                        </p>
                      </div>
                      {item.unit === "box" && (
                        <p className="text-xs text-slate-400">
                          ×{item.boxSize} {UNIT_BASE_VI}/{UNIT_BOX_VI} · Đơn
                          giá: {formatMoneyViWithUnit(item.customPrice)}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Cart Footer */}
              <div className="border-t bg-white p-4 space-y-3">
                <div className="space-y-2">
                  <CustomerSearch
                    name={customerName}
                    phone={customerPhone}
                    onNameChange={setCustomerName}
                    onPhoneChange={setCustomerPhone}
                  />
                </div>
                {selectedChannel && (
                  <p className="text-xs text-slate-500">
                    Kênh:{" "}
                    <span className="font-semibold text-slate-700">
                      {selectedChannel.ten_kenh}
                    </span>
                    {selectedChannel.phan_tram_phi > 0 && (
                      <span className="text-amber-600">
                        {" "}
                        (Phí {selectedChannel.phan_tram_phi}%)
                      </span>
                    )}
                  </p>
                )}
                <div className="flex justify-between text-sm">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold">
                    {formatMoneyViWithUnit(subtotal)}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-sm">Giảm giá (VND)</span>
                  <CurrencyInput value={discount} onValueChange={setDiscount} />
                </div>
                <div className="space-y-1">
                  <span className="text-sm">Khách trả trước (VND)</span>
                  <CurrencyInput
                    value={amountPaid}
                    onValueChange={(n) => setAmountPaid(Math.max(0, n))}
                  />
                </div>
                <div className="flex justify-between text-sm">
                  <span>Phí sàn ({feePercent}%)</span>
                  <span className="font-semibold text-amber-600">
                    {formatMoneyViWithUnit(platformFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="font-semibold">Khách cần trả</span>
                  <span className="text-xl font-bold text-orange-600">
                    {formatMoneyViWithUnit(finalPayable)}
                  </span>
                </div>
                <Button
                  size="lg"
                  className="w-full h-14 text-base font-bold"
                  onClick={handleSaveInvoice}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Đang lưu...
                    </span>
                  ) : (
                    "LƯU & IN HÓA ĐƠN"
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
