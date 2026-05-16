import {
  FlaskConical,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Send,
  Server,
  Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";

export type Page =
  | "overview"
  | "messages"
  | "providers"
  | "queue"
  | "profiles"
  | "testing"
  | "sandbox";

const navItems = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    path: "/overview",
  },
  { id: "providers", label: "Providers", icon: Server, path: "/providers" },
  { id: "messages", label: "Messages", icon: MessageSquare, path: "/messages" },
  { id: "queue", label: "Queue", icon: Layers, path: "/queue" },
  { id: "profiles", label: "Profiles", icon: Users, path: "/profiles" },
  { id: "testing", label: "Testing", icon: Send, path: "/testing" },
  { id: "sandbox", label: "Sandbox", icon: FlaskConical, path: "/sandbox" },
] as const;

export function Sidebar() {
  return (
    <aside className="w-48 border-r border-border bg-background flex flex-col z-40">
      <div className="flex-1 py-4 flex flex-col gap-1 px-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  "flex items-center h-9 w-full rounded-md transition-colors relative overflow-hidden",
                  isActive
                    ? "bg-secondary text-primary font-medium"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div className="min-w-[40px] flex justify-center">
                    <Icon
                      className={cn("w-4 h-4", isActive && "text-primary")}
                    />
                  </div>
                  <span
                    className={cn(
                      "text-xs whitespace-nowrap",
                      isActive ? "text-foreground" : "",
                    )}
                  >
                    {item.label}
                  </span>
                  {isActive && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-primary rounded-r-full" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </aside>
  );
}
