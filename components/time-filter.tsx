"use client";

import { Input } from "@/components/ui/input";

type DateMode = "all" | "day" | "month" | "year";

interface TimeFilterProps {
  dateMode: DateMode;
  onDateModeChange: (mode: DateMode) => void;
  dayFilter: string;
  onDayFilterChange: (value: string) => void;
  monthFilter: string;
  onMonthFilterChange: (value: string) => void;
  yearFilter: string;
  onYearFilterChange: (value: string) => void;
}

export function TimeFilter({
  dateMode,
  onDateModeChange,
  dayFilter,
  onDayFilterChange,
  monthFilter,
  onMonthFilterChange,
  yearFilter,
  onYearFilterChange,
}: TimeFilterProps) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <select
        className="h-9 rounded-md border px-2 text-sm"
        value={dateMode}
        onChange={(e) => onDateModeChange(e.target.value as DateMode)}
      >
        <option value="all">Tất cả</option>
        <option value="day">Theo ngày</option>
        <option value="month">Theo tháng</option>
        <option value="year">Theo năm</option>
      </select>
      {dateMode === "day" && (
        <Input
          type="date"
          className="h-9"
          value={dayFilter}
          onChange={(e) => onDayFilterChange(e.target.value)}
        />
      )}
      {dateMode === "month" && (
        <Input
          type="month"
          className="h-9"
          value={monthFilter}
          onChange={(e) => onMonthFilterChange(e.target.value)}
        />
      )}
      {dateMode === "year" && (
        <Input
          type="number"
          min={2000}
          max={2100}
          className="h-9"
          value={yearFilter}
          onChange={(e) => onYearFilterChange(e.target.value)}
        />
      )}
    </div>
  );
}
