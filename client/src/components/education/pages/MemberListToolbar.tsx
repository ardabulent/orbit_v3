import { Search } from "lucide-react";
import { MEMBER_ROLE_TABS, type MemberRoleTab } from "./memberFilters";

/** Kurum Üyeleri listesinin üstü: rol sekmeleri ve arama (2026-12-26). */
export function MemberListToolbar({
  tab,
  onTabChange,
  counts,
  search,
  onSearchChange,
}: {
  tab: MemberRoleTab;
  onTabChange: (tab: MemberRoleTab) => void;
  counts: Record<MemberRoleTab, number>;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <div
        role="tablist"
        aria-label="Role göre süz"
        className="flex flex-wrap gap-1"
      >
        {MEMBER_ROLE_TABS.map(option => {
          const selected = option.value === tab;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onTabChange(option.value)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${
                selected
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {option.label}
              <span
                className={`ml-1.5 ${selected ? "text-slate-300" : "text-slate-400"}`}
              >
                {counts[option.value]}
              </span>
            </button>
          );
        })}
      </div>
      <label className="relative ml-auto w-full sm:w-64">
        <span className="sr-only">Üyelerde ara</span>
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={event => onSearchChange(event.target.value)}
          placeholder="Ad, giriş no veya öğrenci adı"
          className="h-9 w-full rounded-lg border border-slate-200 pl-8 pr-3 text-[13px] outline-none focus:border-slate-400"
        />
      </label>
    </div>
  );
}

/** Uzun listede sayfa geçişi; tek sayfada hiç görünmez. */
export function MemberListPager({
  page,
  pageCount,
  total,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-between gap-3 text-[12px] text-slate-600">
      <span>
        {total} üye · sayfa {page}/{pageCount}
      </span>
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold transition hover:bg-slate-50 disabled:opacity-40"
        >
          Önceki
        </button>
        <button
          type="button"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold transition hover:bg-slate-50 disabled:opacity-40"
        >
          Sonraki
        </button>
      </div>
    </div>
  );
}
