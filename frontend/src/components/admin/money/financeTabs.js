import { ArrowUpRight, BookOpen, Coins, LayoutDashboard, Settings, Truck } from "@/components/icons";

/** Finance screens. Each one has its own address (/admin/money?tab=…), used by the sidebar and breadcrumbs. */
export const FINANCE_TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "expenses", label: "Expenses", icon: ArrowUpRight },
  { id: "capital", label: "Capital & cash", icon: Coins },
  { id: "couriers", label: "Courier payments", icon: Truck },
  { id: "book", label: "Cash book", icon: BookOpen },
  { id: "settings", label: "Settings", icon: Settings },
];

export const FINANCE_PATH = "/admin/money";

const IDS = new Set(FINANCE_TABS.map((tab) => tab.id));

/** The open Finance tab from the address bar; anything unknown is the overview. */
export function financeTabFrom(searchParams) {
  const id = searchParams?.get?.("tab") || "";
  return IDS.has(id) ? id : "overview";
}

export function financeHref(id) {
  return !id || id === "overview" ? FINANCE_PATH : `${FINANCE_PATH}?tab=${id}`;
}
