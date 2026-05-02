"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl items-center justify-center py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Không tìm thấy trang</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-slate-600">
            Đường dẫn bạn truy cập không tồn tại hoặc đã bị thay đổi.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/pos" className={buttonVariants({ variant: "default", size: "default" })}>
              Về POS
            </Link>
            <Link
              href="/products"
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              Quản lý sản phẩm
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

