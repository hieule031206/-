import { NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/lib/supabase/server";

const CreateTagSchema = z.object({
  name: z.string().trim().min(1).max(50),
});

export async function GET() {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("tags")
    .select("id, ten_tag, created_at")
    .order("ten_tag", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(
    (data ?? []).map((t) => ({
      id: t.id,
      name: t.ten_tag,
      createdAt: t.created_at,
    }))
  );
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CreateTagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Dữ liệu tag không hợp lệ." }, { status: 400 });
  }

  const { name } = parsed.data;
  const sb = supabaseAdmin();

  // Check if tag already exists
  const { data: existing, error: duplicateErr } = await sb
    .from("tags")
    .select("id")
    .eq("ten_tag", name)
    .maybeSingle();
  if (duplicateErr) return NextResponse.json({ message: duplicateErr.message }, { status: 500 });
  if (existing) {
    return NextResponse.json(
      { message: "Tag này đã tồn tại." },
      { status: 409 }
    );
  }

  const { data, error } = await sb
    .from("tags")
    .insert({ ten_tag: name })
    .select("id, ten_tag, created_at")
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json(
    {
      id: data.id,
      name: data.ten_tag,
      createdAt: data.created_at,
    },
    { status: 201 }
  );
}
