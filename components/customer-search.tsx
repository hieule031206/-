"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, User } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Customer = {
  id: number;
  ten_khach_hang: string;
  so_dien_thoai: string;
};

type Props = {
  name: string;
  phone: string;
  onNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  inputClassName?: string;
};

function useDebounce(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

type ComboboxProps = {
  value: string;
  onChange: (v: string) => void;
  onSelect: (c: Customer) => void;
  field: "name" | "phone";
  placeholder: string;
  icon?: React.ReactNode;
  inputClassName?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
};

function CustomerCombobox({
  value,
  onChange,
  onSelect,
  field,
  placeholder,
  icon,
  inputClassName,
  inputMode,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Customer[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const debouncedValue = useDebounce(value, 300);

  useEffect(() => {
    const q = debouncedValue.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const apiField = field === "phone" ? "phone" : "name";
    void fetch(
      `/api/pos/customers?q=${encodeURIComponent(q)}&field=${apiField}`,
      {
        cache: "no-store",
      },
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Customer[]) => setResults(data));
  }, [debouncedValue, field]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const showList = open && results.length > 0;

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        {icon && (
          <span className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2">
            {icon}
          </span>
        )}
        <Input
          value={value}
          onChange={(e) => {
            const next =
              field === "phone"
                ? e.target.value.replace(/\D/g, "")
                : e.target.value;
            onChange(next);
            setOpen(true);
          }}
          onFocus={() => value.trim() && setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          type={field === "phone" ? "tel" : "text"}
          inputMode={inputMode}
          className={cn(icon ? "pl-9" : "", inputClassName)}
        />
      </div>
      {showList && (
        <ul
          className="absolute z-50 mt-1 max-h-52 w-full overflow-y-auto rounded-md border bg-popover py-1 text-sm shadow-md ring-1 ring-foreground/10"
          role="listbox"
        >
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-muted/80"
                onMouseDown={(e) => e.preventDefault()}
                onTouchStart={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(c);
                  setOpen(false);
                }}
              >
                <span className="font-medium">{c.ten_khach_hang}</span>
                <span className="text-xs text-muted-foreground">
                  {c.so_dien_thoai}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CustomerSearch({
  name,
  phone,
  onNameChange,
  onPhoneChange,
  inputClassName,
}: Props) {
  const handleSelectByName = (c: Customer) => {
    onNameChange(c.ten_khach_hang);
    onPhoneChange(c.so_dien_thoai);
  };

  const handleSelectByPhone = (c: Customer) => {
    onPhoneChange(c.so_dien_thoai);
    onNameChange(c.ten_khach_hang);
  };

  return (
    <>
      <CustomerCombobox
        value={name}
        onChange={onNameChange}
        onSelect={handleSelectByName}
        field="name"
        placeholder="Tên khách hàng"
        icon={<User className="h-4 w-4" />}
        inputClassName={cn("h-10", inputClassName)}
      />
      <CustomerCombobox
        value={phone}
        onChange={onPhoneChange}
        onSelect={handleSelectByPhone}
        field="phone"
        placeholder="SĐT khách hàng"
        icon={<Phone className="h-4 w-4" />}
        inputClassName={cn("h-10", inputClassName)}
        inputMode="tel"
      />
    </>
  );
}
