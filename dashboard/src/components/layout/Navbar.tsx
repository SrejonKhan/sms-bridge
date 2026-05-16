import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavbarProps {
  status: "operational" | "degraded" | "down";
  version: string;
}

export function Navbar({ status, version }: NavbarProps) {
  return (
    <nav className="h-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-4 z-50">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 group">
          <Zap className="w-4 h-4 text-primary fill-primary" />
          <span className="font-bold text-sm tracking-tight">SMSBridge</span>
        </div>
        <div className="h-4 w-px bg-border mx-1" />
        <div className="flex items-center gap-2 px-2 py-0.5 rounded-full bg-secondary/50 border border-border">
          <div
            className={cn(
              "w-1.5 h-1.5 rounded-full animate-pulse",
              status === "operational"
                ? "bg-emerald-500"
                : status === "degraded"
                  ? "bg-amber-500"
                  : "bg-red-500",
            )}
          />
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
            {status}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
          <span className="uppercase tracking-widest opacity-50">Version</span>
          <span className="font-bold text-foreground bg-secondary px-1.5 py-0.5 rounded border border-border">
            {version}
          </span>
        </div>
      </div>
    </nav>
  );
}
