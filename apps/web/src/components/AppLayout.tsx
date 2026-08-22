import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { formatDateTime } from "../lib/utils";
import { Button, EmptyState, LoadingState } from "@stockflow/ui";
import type { Data, NotificationsResponse } from "../types";
import {
  IconArrowLeftRight,
  IconBell,
  IconBox,
  IconClipboard,
  IconCustomers,
  IconDashboard,
  IconLogout,
  IconMenu,
  IconPackageIn,
  IconPackageOut,
  IconPurchase,
  IconReceipt,
  IconReports,
  IconReturn,
  IconReturnDown,
  IconSale,
  IconSettings,
  IconShield,
  IconSuppliers,
  IconTags,
  IconUsers,
  IconWarehouse,
  IconX
} from "./Icons";
import { StatusBadge } from "./common";

interface NavItem {
  label: string;
  to: string;
  icon: (props: { className?: string }) => React.ReactNode;
  end?: boolean;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const NAV: NavSection[] = [
  { items: [{ label: "Dashboard", to: "/", icon: IconDashboard, end: true }] },
  {
    title: "Sales",
    items: [
      { label: "New Sale", to: "/sales/new", icon: IconSale },
      { label: "Invoices", to: "/invoices", icon: IconReceipt },
      { label: "Sales Returns", to: "/returns/sales", icon: IconReturn }
    ]
  },
  {
    title: "Purchases",
    items: [
      { label: "New Purchase", to: "/purchases/new", icon: IconPurchase },
      { label: "Purchases", to: "/purchases", icon: IconPackageIn },
      { label: "Purchase Returns", to: "/returns/purchases", icon: IconReturnDown }
    ]
  },
  {
    title: "Inventory",
    items: [
      { label: "Products", to: "/products", icon: IconBox },
      { label: "Stock", to: "/inventory", icon: IconWarehouse },
      { label: "Stock Movements", to: "/inventory/movements", icon: IconClipboard },
      { label: "Transfers", to: "/inventory/transfers", icon: IconArrowLeftRight }
    ]
  },
  { items: [{ label: "Customers", to: "/customers", icon: IconCustomers }] },
  { items: [{ label: "Suppliers", to: "/suppliers", icon: IconSuppliers }] },
  { items: [{ label: "Reports", to: "/reports", icon: IconReports }] },
  { items: [{ label: "Master Data", to: "/settings/master-data", icon: IconTags }] },
  { items: [{ label: "Audit", to: "/audit", icon: IconShield }] },
  { items: [{ label: "Notes", to: "/notes", icon: IconClipboard }] },
  { items: [{ label: "Docs", to: "/docs", icon: IconTags }] },
  { items: [{ label: "Users", to: "/users", icon: IconUsers }] },
  { items: [{ label: "Settings", to: "/settings", icon: IconSettings }] }
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-base font-bold text-white">
          SF
        </div>
        <span className="text-lg font-bold tracking-tight text-slate-900">StockFlow</span>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV.map((section, i) => (
          <div key={i}>
            {section.title && (
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {section.title}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={isActive ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"} />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
}

function NotificationsDropdown() {
  const invalidate = useInvalidate();
  const { data, isLoading, refetch } = useApiQuery<NotificationsResponse>(
    ["notifications", "unread"],
    "/notifications?unreadOnly=true&pageSize=15"
  );
  const markRead = useApiMutation<Data<{ ok: boolean }>, { id: string }>((vars) => `/notifications/${vars.id}/read`, "post", {
    onSuccess: () => {
      invalidate(["notifications"]);
    }
  });

  return (
    <div className="absolute right-0 top-full z-40 mt-2 w-96 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <p className="text-sm font-semibold text-slate-800">Notifications</p>
        <Button variant="ghost" size="sm" onClick={() => void refetch()}>
          Refresh
        </Button>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {isLoading ? (
          <LoadingState label="Loading notifications…" />
        ) : !data || data.data.length === 0 ? (
          <EmptyState title="No unread notifications" description="You are all caught up." />
        ) : (
          data.data.map((n) => (
            <button
              key={n.id}
              className="block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50"
              onClick={() => markRead.mutate({ id: n.id })}
            >
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={n.level} />
                <span className="text-xs text-slate-400">{formatDateTime(n.createdAt)}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-slate-800">{n.title}</p>
              {n.message && <p className="mt-0.5 text-xs text-slate-500">{n.message}</p>}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const { data } = useApiQuery<NotificationsResponse>(["notifications", "count"], "/notifications?unreadOnly=true&pageSize=1");

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const unread = data?.unread ?? 0;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur print:hidden">
      <div className="flex items-center gap-2">
        <button
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <IconMenu />
        </button>
        <span className="text-sm font-semibold text-slate-400 lg:hidden">StockFlow</span>
      </div>
      <div className="flex items-center gap-1">
        <button
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          onClick={toggle}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        >
          {theme === "dark" ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
          )}
        </button>
        <div className="relative" ref={notifRef}>
          <button
            className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            onClick={() => {
              setNotifOpen((v) => !v);
              setUserOpen(false);
            }}
            aria-label="Notifications"
          >
            <IconBell />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </button>
          {notifOpen && <NotificationsDropdown />}
        </div>
        <div className="relative" ref={userRef}>
          <button
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100"
            onClick={() => {
              setUserOpen((v) => !v);
              setNotifOpen(false);
            }}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">
              {(user?.name ?? "U").slice(0, 1).toUpperCase()}
            </div>
            <span className="hidden text-sm font-medium text-slate-700 sm:block">{user?.name}</span>
          </button>
          {userOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <button
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                onClick={() => {
                  void logout().then(() => navigate("/login"));
                }}
              >
                <IconLogout />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:block print:hidden">
        <SidebarContent />
      </aside>
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <button
              className="absolute right-2 top-2 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
            >
              <IconX />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setDrawerOpen(true)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}