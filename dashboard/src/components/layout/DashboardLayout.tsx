import type React from "react";
import { Sidebar } from "./Sidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  connected: boolean;
}

export function DashboardLayout({ children, connected }: DashboardLayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar connected={connected} />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
