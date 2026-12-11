import { NavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/categories", label: "Categories" },
  { to: "/products", label: "Products" },
  { to: "/templates", label: "Templates" },
  { to: "/front-templates", label: "Front templates" },
  { to: "/quotations", label: "Quotations", end: true },
  { to: "/quotations/template", label: "Quote PDF template" },
  { to: "/import-cost", label: "Import cost" },
  { to: "/orders", label: "Orders" },
  { to: "/users", label: "Customers" },
  { to: "/carts", label: "Carts" },
  { to: "/reviews", label: "Reviews" },
  { to: "/website", label: "Logo & contact" },
  { to: "/website/nav", label: "Navigation" },
  { to: "/website/banners", label: "Banners" },
  { to: "/website/blog", label: "Blog" },
  { to: "/website/certificates", label: "Certificates" },
  { to: "/website/partners", label: "Partners" },
  { to: "/settings", label: "Settings" },
] as const;

interface SidebarProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onNavigate }: SidebarProps) {
  return (
    <aside
      className={`flex h-full flex-col bg-sidebar text-white transition-all duration-300 ${
        collapsed ? "w-20" : "w-64"
      }`}
    >
      <div className='flex h-16 items-center gap-3 border-b border-white/10 px-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-lg font-bold'>
          G
        </div>
        {!collapsed && (
          <div>
            <p className='text-sm font-semibold'>GBL Jute</p>
            <p className='text-xs text-slate-400'>Admin Panel</p>
          </div>
        )}
      </div>

      <nav className='flex-1 space-y-1 p-3'>
        {navItems.map(({ to, label, ...rest }) => (
          <NavLink
            key={to}
            to={to}
            end={"end" in rest ? rest.end : false}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-primary-600 text-white"
                  : "text-slate-300 hover:bg-sidebar-hover hover:text-white"
              }`
            }
          >
            <span className='flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/10 text-xs font-semibold'>
              {label.charAt(0)}
            </span>
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
