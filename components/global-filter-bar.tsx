"use client";

type DateMode = "all" | "day" | "month" | "year";

interface GlobalFilterBarProps {
  dateMode: DateMode;
  onDateModeChange: (mode: DateMode) => void;
  dayFilter: string;
  onDayFilterChange: (value: string) => void;
  monthFilter: string;
  onMonthFilterChange: (value: string) => void;
  yearFilter: string;
  onYearFilterChange: (value: string) => void;
  channelFilter: number | null;
  onChannelFilterChange: (value: number | null) => void;
  channels: { id: number; ten_kenh: string }[];
}

export function GlobalFilterBar({
  dateMode,
  onDateModeChange,
  dayFilter,
  onDayFilterChange,
  monthFilter,
  onMonthFilterChange,
  yearFilter,
  onYearFilterChange,
  channelFilter,
  onChannelFilterChange,
  channels,
}: GlobalFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-md border bg-white p-4">
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-600">Kênh bán</label>
        <select
          className="h-9 w-48 rounded-md border px-3 text-sm"
          value={channelFilter ?? ""}
          onChange={(e) => onChannelFilterChange(Number(e.target.value) || null)}
        >
          <option value="">Tất cả</option>
          {channels.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.ten_kenh}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-600">Thời gian</label>
        <div className="flex gap-2">
          <select
            className="h-9 rounded-md border px-3 text-sm"
            value={dateMode}
            onChange={(e) => onDateModeChange(e.target.value as DateMode)}
          >
            <option value="all">Tất cả</option>
            <option value="day">Theo ngày</option>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
          </select>
          {dateMode === "day" && (
            <input
              type="date"
              className="h-9 rounded-md border px-3 text-sm"
              value={dayFilter}
              onChange={(e) => onDayFilterChange(e.target.value)}
            />
          )}
          {dateMode === "month" && (
            <input
              type="month"
              className="h-9 rounded-md border px-3 text-sm"
              value={monthFilter}
              onChange={(e) => onMonthFilterChange(e.target.value)}
            />
          )}
          {dateMode === "year" && (
            <input
              type="number"
              min={2000}
              max={2100}
              className="h-9 w-24 rounded-md border px-3 text-sm"
              value={yearFilter}
              onChange={(e) => onYearFilterChange(e.target.value)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
