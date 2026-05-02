"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type SearchSuggestion<T> = {
  key: string;
  item: T;
  label: string;
  hint?: string;
};

type Props<T> = {
  value: string;
  onValueChange: (q: string) => void;
  suggestions: SearchSuggestion<T>[];
  onSelect: (item: T) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  maxVisible?: number;
  emptyHint?: string;
};

export function SearchWithSuggestions<T>({
  value,
  onValueChange,
  suggestions,
  onSelect,
  placeholder,
  className,
  inputClassName,
  maxVisible = 8,
  emptyHint,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const visible = suggestions.slice(0, maxVisible);
  const showList = open && value.trim().length > 0 && visible.length > 0;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <Input
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className={inputClassName}
        autoComplete="off"
      />
      {showList && (
        <ul
          className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-popover py-1 text-sm shadow-md ring-1 ring-foreground/10"
          role="listbox"
        >
          {visible.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-muted/80"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(s.item);
                  setOpen(false);
                }}
              >
                <span className="font-medium">{s.label}</span>
                {s.hint ? <span className="text-xs text-muted-foreground">{s.hint}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && value.trim().length > 0 && visible.length === 0 && emptyHint ? (
        <p className="text-muted-foreground absolute z-50 mt-1 w-full rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
          {emptyHint}
        </p>
      ) : null}
    </div>
  );
}
