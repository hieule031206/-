"use client";

import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { formatMoneyVi, parseMoneyInput } from "@/lib/currency";
import { cn } from "@/lib/utils";

type CurrencyInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange" | "type"
> & {
  value: number;
  onValueChange: (n: number) => void;
};

export function CurrencyInput({
  value,
  onValueChange,
  className,
  onBlur,
  ...props
}: CurrencyInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!focused) setDraft(formatMoneyVi(value));
  }, [value, focused]);

  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={cn(className)}
      value={focused ? draft : formatMoneyVi(value)}
      onFocus={() => {
        setFocused(true);
        setDraft(value ? String(Math.round(value)) : "");
      }}
      onBlur={(e) => {
        setFocused(false);
        const n = parseMoneyInput(draft);
        onValueChange(n);
        setDraft(formatMoneyVi(n));
        onBlur?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        onValueChange(parseMoneyInput(raw));
      }}
    />
  );
}
