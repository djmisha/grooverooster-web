"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DashboardHamburger } from "./dashboard-hamburger";
import Icon from "@/components/Icon/Icon";

interface SidebarProps extends React.HTMLAttributes<HTMLDivElement> {
  onLogout?: () => void;
}

interface NavItem {
  title: string;
  href: string;
  icon: string;
  description?: string;
}

const navItems: NavItem[] = [
  {
    title: "Overview",
    href: "/dashboard",
    icon: "lucide-layout-dashboard",
    description: "Dashboard home",
  },
  {
    title: "My Cities",
    href: "/dashboard/cities",
    icon: "lucide-map-pin",
    description: "Manage your locations",
  },
  {
    title: "My Artists",
    href: "/dashboard/artists",
    icon: "lucide-music",
    description: "Track your favorite artists",
  },
  {
    title: "Profile",
    href: "/dashboard/profile",
    icon: "lucide-user",
    description: "Account settings",
  },
];

export function DashboardSidebar({ className, onLogout }: SidebarProps) {
  const pathname = usePathname();

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Logo/Header */}
      <div className="flex h-16 items-center border-b border-gray-200 dark:border-gray-700 px-6 bg-white dark:bg-gray-800 transition-colors duration-200">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 font-semibold text-gray-900 dark:text-gray-100"
        >
          <Icon
            lib="lucide"
            name="lucide-layout-dashboard"
            lucideClass="lucide lucide-layout-dashboard"
            className="h-6 w-6"
          />
          <span className="text-xl">GrooveRooster</span>
        </Link>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon
                  lib="lucide"
                  name={item.icon}
                  lucideClass={`lucide ${item.icon}`}
                  className="h-5 w-5"
                />
                <div className="flex flex-col">
                  <span>{item.title}</span>
                  {item.description && (
                    <span className="text-xs opacity-70">
                      {item.description}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-gray-700 p-4 transition-colors duration-200">
        <Button
          variant="outline"
          className="w-full justify-start gap-3"
          onClick={onLogout}
        >
          <Icon
            lib="lucide"
            name="lucide-log-out"
            lucideClass="lucide lucide-log-out"
            className="h-5 w-5"
          />
          <span>Sign Out</span>
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden w-64 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 transition-colors duration-200 lg:block",
          className
        )}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <DashboardHamburger>
        <SidebarContent />
      </DashboardHamburger>
    </>
  );
}
