import { useState } from "react";
import { Outlet } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNavbar } from "@/components/layout/TopNavbar";

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const toggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setCollapsed((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const closeMobileSidebar = () => setSidebarOpen(false);

  return (
    <div className='app-shell flex h-dvh overflow-hidden'>
      {/* Desktop sidebar */}
      <div className={`hidden lg:fixed lg:inset-y-0 lg:flex lg:flex-col ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}>
        <Sidebar collapsed={collapsed} />
      </div>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className='fixed inset-0 z-40 bg-black/50 lg:hidden'
              onClick={closeMobileSidebar}
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className='fixed inset-y-0 left-0 z-50 lg:hidden'
            >
              <Sidebar collapsed={false} onNavigate={closeMobileSidebar} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        <TopNavbar
          onToggleSidebar={toggleSidebar}
          sidebarOpen={sidebarOpen || !collapsed}
        />
        <main className='app-main min-h-0 overscroll-contain'>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
