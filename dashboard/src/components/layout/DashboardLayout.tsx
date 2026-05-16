import type React from "react";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  status: "operational" | "degraded" | "down";
  version: string;
}

export function DashboardLayout({
  children,
  status,
  version,
}: DashboardLayoutProps) {
  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      <Navbar status={status} version={version} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-background/50 relative custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
