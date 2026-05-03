import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";

import { supabaseAdmin } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) {
    return NextResponse.json({ message: "ID hóa đơn không hợp lệ." }, { status: 400 });
  }

  const sb = supabaseAdmin();

  const { data: invoice, error: invErr } = await sb
    .from("hoa_don_ban")
    .select("id, ngay_tao, tien_hang, giam_gia, phi_san, tong_thanh_toan, trang_thai")
    .eq("id", invoiceId)
    .eq("tai_khoan_id", session.accountId)
    .maybeSingle();
  if (invErr || !invoice) {
    return NextResponse.json({ message: "Không tìm thấy hóa đơn." }, { status: 404 });
  }

  const { data: items, error: itErr } = await sb
    .from("chi_tiet_hoa_don")
    .select("don_vi_ban, so_luong, gia_ban, id_san_pham, san_pham: san_pham(ten_sp)")
    .eq("id_hoa_don", invoiceId)
    .eq("tai_khoan_id", session.accountId);
  if (itErr) return NextResponse.json({ message: itErr.message }, { status: 500 });

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const vnd = (n: number) => n.toLocaleString("vi-VN") + " đ";

  doc.fontSize(18).text("HÓA ĐƠN BÁN HÀNG", { align: "center" });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Mã hóa đơn: ${invoice.id}`);
  doc.text(`Thời gian: ${new Date(invoice.ngay_tao).toLocaleString("vi-VN")}`);
  doc.text(`Trạng thái: ${invoice.trang_thai}`);

  doc.moveDown(1);
  doc.fontSize(12).text("Chi tiết:");
  doc.moveDown(0.5);

  doc.fontSize(10);
  for (const row of items ?? []) {
    const name = (row as any)?.san_pham?.ten_sp ?? `SP#${row.id_san_pham}`;
    const qty = Number(row.so_luong ?? 0);
    const unit = String(row.don_vi_ban ?? "");
    const price = Number(row.gia_ban ?? 0);
    doc.text(`- ${name} | SL: ${qty} ${unit} | ĐG: ${vnd(price)}`);
  }

  doc.moveDown(1);
  doc.fontSize(11).text(`Tiền hàng: ${vnd(Number(invoice.tien_hang ?? 0))}`, { align: "right" });
  doc.text(`Giảm giá: ${vnd(Number(invoice.giam_gia ?? 0))}`, { align: "right" });
  doc.text(`Phí sàn: ${vnd(Number(invoice.phi_san ?? 0))}`, { align: "right" });
  doc.moveDown(0.25);
  doc.fontSize(13).text(`Tổng thanh toán: ${vnd(Number(invoice.tong_thanh_toan ?? 0))}`, { align: "right" });

  doc.end();
  const pdf = await done;

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename=\"invoice-${invoiceId}.pdf\"`,
    },
  });
}

