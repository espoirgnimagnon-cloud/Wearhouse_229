"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CartDrawer } from "./CartDrawer";
import { DemoBanner } from "./DemoBanner";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontHeader } from "./StorefrontHeader";
import type { StoreSettings } from "@/types";

export interface StorefrontShellProps {
  settings: StoreSettings;
  demoMode: boolean;
  children: ReactNode;
}

export function StorefrontShell({
  settings,
  demoMode,
  children,
}: StorefrontShellProps) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-alabaster text-obsidian">
      <DemoBanner visible={demoMode || settings.demoModeBanner} />
      <StorefrontHeader settings={settings} />
      <main className="flex-1">{children}</main>
      <StorefrontFooter settings={settings} />
      <CartDrawer settings={settings} />
    </div>
  );
}
