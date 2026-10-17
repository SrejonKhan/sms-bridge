import {
  FlaskConical,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Send,
  Server,
  Sun,
  Users,
  Zap,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

interface SidebarProps {
  connected: boolean;
}

const navGroups = [
  {
    label: "Monitor",
    items: [
      { id: "overview", label: "Overview", icon: LayoutDashboard, path: "/overview" },
      { id: "messages", label: "Messages", icon: MessageSquare, path: "/messages" },
      { id: "queue", label: "Queue", icon: Layers, path: "/queue" },
    ],
  },
  {
    label: "Configure",
    items: [
      { id: "providers", label: "Providers", icon: Server, path: "/providers" },
      { id: "profiles", label: "Profiles", icon: Users, path: "/profiles" },
    ],
  },
  {
    label: "Develop",
    items: [
      { id: "testing", label: "Testing", icon: Send, path: "/testing" },
      { id: "sandbox", label: "Sandbox", icon: FlaskConical, path: "/sandbox" },
    ],
  },
] as const;

export function Sidebar({ connected }: SidebarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-card flex flex-col">
      <div className="h-14 px-4 flex items-center gap-2 border-b border-border">
        <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center">
          <Zap className="w-4 h-4 text-primary" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">SMSBridge</div>
          <div className="text-[11px] text-muted-foreground">Console</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/70">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 h-8 px-2 rounded-md text-[13px] transition-colors",
                        isActive
                          ? "bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground",
                      )
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-2 px-2">
          <span
            className={cn(
              "w-2 h-2 rounded-full",
              connected ? "bg-success" : "bg-destructive",
            )}
          />
          <span className="text-xs text-muted-foreground">
            {connected ? "Connected" : "Offline"}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="p-2 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>
    </aside>
  );
}
