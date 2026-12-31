"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FolderKanban, Wallet, BarChart3, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "./sidebar";

interface MobileNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

// Hanya berisi route dashboard yang benar-benar ada. Menu lengkap tersedia
// melalui drawer yang dibuka dari tombol hamburger di navbar.
const mobileNavItems: MobileNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Kegiatan", href: "/kegiatan", icon: FolderKanban },
  { label: "Donasi", href: "/donasi", icon: Wallet },
  { label: "Laporan", href: "/laporan", icon: BarChart3 },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { setMobileOpen } = useSidebar();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 md:hidden safe-area-bottom">
      <div className="flex items-center justify-around min-h-16 px-1">
        {mobileNavItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 w-16 py-1 rounded-lg transition-colors",
                isActive
                  ? "text-teal-600"
                  : "text-gray-400 hover:text-gray-600"
              )}
            >
              <item.icon
                className={cn(
                  "w-5 h-5",
                  isActive && "text-teal-600"
                )}
              />
              <span className="text-[10px] font-medium leading-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setMobileOpen(true)} aria-label="Buka menu" className="flex flex-col items-center justify-center gap-0.5 min-w-12 py-1 text-gray-400 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-lg">
          <Menu className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-tight">Menu</span>
        </button>
      </div>
    </nav>
  );
}
