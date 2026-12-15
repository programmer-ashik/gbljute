import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

const navGroups = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", end: true }],
  },
  {
    label: "Catalogue",
    items: [
      { to: "/categories", label: "Categories" },
      { to: "/products", label: "Products" },
      { to: "/templates", label: "Templates" },
      { to: "/front-templates", label: "Front templates" },
      { to: "/book-view", label: "Book view editor" },
    ],
  },
  {
    label: "Sales",
    items: [
      { to: "/quotations", label: "Quotations", end: true },
      { to: "/quotations/template", label: "Quote PDF template" },
      { to: "/import-cost", label: "Import cost" },
      { to: "/orders", label: "Orders" },
    ],
  },
  {
    label: "Customers",
    items: [
      { to: "/users", label: "Customers" },
      { to: "/carts", label: "Carts" },
      { to: "/reviews", label: "Reviews" },
    ],
  },
  {
    label: "Website",
    items: [
      { to: "/website", label: "Logo & contact", end: true },
      { to: "/website/nav", label: "Navigation" },
      { to: "/website/social", label: "Social links" },
      { to: "/website/banners", label: "Banners" },
      { to: "/website/catalogue-rail", label: "Catalogue rail" },
      { to: "/website/blog", label: "Blog" },
      { to: "/website/certificates", label: "Certificates" },
      { to: "/website/partners", label: "Partners" },
    ],
  },
  {
    label: "Settings",
    items: [{ to: "/settings", label: "Settings" }],
  },
] as const;

const matchesPath = (pathname: string, to: string, end = false) =>
  pathname === to || (!end && to !== "/" && pathname.startsWith(`${to}/`));

interface SidebarProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onNavigate }: SidebarProps) {
  const { pathname } = useLocation();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(navGroups.map((group) => [
      group.label,
      group.items.some((item) => matchesPath(pathname, item.to, "end" in item ? item.end : false)),
    ])),
  );

  useEffect(() => {
    const active = navGroups.find((group) =>
      group.items.some((item) => matchesPath(pathname, item.to, "end" in item ? item.end : false)),
    );
    if (active) setOpenGroups((current) => ({ ...current, [active.label]: true }));
  }, [pathname]);

  return (
    <aside className={`flex h-full min-h-0 flex-col bg-sidebar text-white transition-all duration-300 ${collapsed ? "w-20" : "w-64"}`}>
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-lg font-bold">G</div>
        {!collapsed && <div><p className="text-sm font-semibold">GBL Jute</p><p className="text-xs text-slate-400">Admin Panel</p></div>}
      </div>

      <nav aria-label="Dashboard navigation" className="sidebar-scroll min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
        {navGroups.map((group) => {
          const open = Boolean(openGroups[group.label]);
          const active = group.items.some((item) => matchesPath(pathname, item.to, "end" in item ? item.end : false));
          const panelId = `sidebar-${group.label.toLowerCase()}`;
          return (
            <section key={group.label}>
              <button
                type="button"
                aria-label={collapsed ? group.label : undefined}
                aria-expanded={open}
                aria-controls={panelId}
                title={collapsed ? group.label : undefined}
                onClick={() => setOpenGroups((current) => ({ ...current, [group.label]: !open }))}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-sidebar-hover ${active ? "text-white" : "text-slate-300"}`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/10 text-xs">{group.label.charAt(0)}</span>
                {!collapsed && <><span className="flex-1">{group.label}</span><span aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>⌄</span></>}
              </button>
              {open && (
                <div id={panelId} className="mt-1 space-y-1">
                  {group.items.map(({ to, label, ...rest }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={"end" in rest ? rest.end : false}
                      onClick={onNavigate}
                      title={collapsed ? label : undefined}
                      aria-label={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${collapsed ? "justify-center" : "pl-7"} ${isActive ? "bg-primary-600 text-white" : "text-slate-300 hover:bg-sidebar-hover hover:text-white"}`
                      }
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/10 text-xs font-semibold">{label.charAt(0)}</span>
                      {!collapsed && <span>{label}</span>}
                    </NavLink>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
