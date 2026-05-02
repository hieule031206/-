"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Calculator,
  LogOut,
  Package,
  Receipt,
  Users,
  Warehouse,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const navItems = [
  { href: "/pos", label: "POS Bán hàng", icon: Calculator },
  { href: "/products", label: "Sản phẩm", icon: Package },
  { href: "/inventory", label: "Nhập hàng & Kho", icon: Warehouse },
  { href: "/orders", label: "Đơn hàng", icon: Receipt },
  { href: "/partners", label: "Đối tác", icon: Users },
  { href: "/reports", label: "Báo cáo & Thuế", icon: BarChart3 },
];

const pageTitles: Record<string, string> = {
  "/pos": "Bán hàng tại quầy (POS)",
  "/products": "Quản lý Hàng hóa",
  "/inventory": "Nhập hàng & Kho",
  "/orders": "Lịch sử Đơn hàng",
  "/partners": "Quản lý Đối tác",
  "/reports": "Báo cáo & Thuế",
};

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const pageTitle = useMemo(() => pageTitles[pathname] ?? "Tổng quan hệ thống", [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <aside className="hidden w-[250px] shrink-0 border-r bg-white lg:flex lg:flex-col">
        <div className="border-b px-5 py-4">
          <h1 className="text-lg font-bold text-slate-900">ERP Kim Khí Đa kênh</h1>
          <p className="text-sm text-slate-500">Quản lý kho và bán hàng</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-orange-100 text-orange-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <DropdownMenu>
            <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <Avatar className="h-8 w-8 border">
                <AvatarFallback className="bg-slate-200 text-slate-700">NV</AvatarFallback>
              </Avatar>
              <span className="flex-1 text-left">Người dùng</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                <LogOut className="mr-2 h-4 w-4" />
                Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b bg-white px-4 py-3 md:px-6">
          <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 md:text-lg">{pageTitle}</h2>
            <p suppressHydrationWarning className="text-xs text-slate-500 md:text-sm">
              {now.toLocaleString("vi-VN", { hour12: false })}
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger>
              <Avatar className="h-9 w-9 border cursor-pointer">
                <AvatarFallback className="bg-slate-200 text-slate-700">NV</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                <LogOut className="mr-2 h-4 w-4" />
                Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {navItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                    isActive
                      ? "bg-orange-100 text-orange-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto bg-slate-50 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
