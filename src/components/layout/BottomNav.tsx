"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  House,
  LibraryBig,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  center?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/binder", label: "Binder", icon: LibraryBig },
  { href: "/capture", label: "Capture", icon: Camera, center: true },
  { href: "/social", label: "Social", icon: Users },
  { href: "/profile", label: "Profile", icon: UserRound },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50">
      <nav
        aria-label="Primary"
        className="pointer-events-auto border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] sm:bg-bg/95 sm:backdrop-blur-md"
      >
        <ul className="mx-auto grid h-[62px] max-w-[560px] grid-cols-5 items-stretch px-2">
          {NAV_ITEMS.map((item) => {
            const isActive = isRouteActive(pathname, item.href);
            const Icon = item.icon;

            if (item.center) {
              return (
                <li key={item.href} className="flex justify-center">
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className="group relative -mt-[18px] flex flex-col items-center gap-1.5"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full border-4 border-bg bg-ink text-bg transition-opacity group-hover:opacity-85">
                      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-medium transition-colors",
                        isActive ? "text-ink" : "text-muted",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            }

            return (
              <li key={item.href} className="flex">
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg text-[10px] font-medium transition-colors",
                    isActive ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <Icon
                    size={18}
                    strokeWidth={isActive ? 2 : 1.6}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
