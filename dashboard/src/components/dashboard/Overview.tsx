import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Layers,
  Send,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { QueueStatus, Stats } from "@/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface OverviewProps {
  stats: Stats | null;
  queueStatus: QueueStatus | null;
}

// Mock chart data for 24h
const chartData = Array.from({ length: 24 }).map((_, i) => ({
  time: `${i}:00`,
  volume: Math.floor(Math.random() * 100) + 20,
  failed: Math.floor(Math.random() * 5),
}));

export function Overview({ stats, queueStatus }: OverviewProps) {
  const successRate =
    (stats?.total ?? 0) > 0
      ? (((stats?.sent ?? 0) / (stats?.total ?? 1)) * 100).toFixed(1)
      : "0.0";

  const cards = [
    {
      label: "Total Sent Today",
      value: stats?.todayCount || 0,
      icon: Send,
      color: "text-primary",
      trend: "+12%",
      trendUp: true,
    },
    {
      label: "Success Rate",
      value: `${successRate}%`,
      icon: CheckCircle2,
      color: "text-emerald-500",
      trend: "+0.4%",
      trendUp: true,
    },
    {
      label: "Failed",
      value: stats?.failed || 0,
      icon: AlertCircle,
      color:
        (stats?.failed ?? 0) > 0 ? "text-red-500" : "text-muted-foreground",
      trend: "-2%",
      trendUp: false,
    },
    {
      label: "Queue Depth",
      value:
        (queueStatus?.counts as { waiting?: number; wait?: number })?.waiting ??
        (queueStatus?.counts as { waiting?: number; wait?: number })?.wait ??
        0,
      icon: Layers,
      color: "text-amber-500",
      trend: "Normal",
      trendUp: true,
    },
    {
      label: "Sandbox Captures",
      value: stats?.sandboxCount || 0,
      icon: FlaskConical,
      color: "text-amber-500",
      trend: "Testing",
      trendUp: true,
    },
  ];

  return (
    <div className="p-8 space-y-8">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight">System Overview</h2>
        <p className="text-xs text-muted-foreground italic">
          Real-time performance metrics and delivery status.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.label}
              className="group hover:border-primary/50 transition-colors"
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-4">
                <CardTitle className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                  {card.label}
                </CardTitle>
                <Icon className={cn("w-4 h-4", card.color)} />
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight">
                    {card.value}
                  </span>
                  <div
                    className={cn(
                      "flex items-center text-[10px] font-bold",
                      card.trendUp ? "text-emerald-500" : "text-red-500",
                    )}
                  >
                    {card.trendUp ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {card.trend}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold">Send Volume</h3>
            <p className="text-xs text-muted-foreground">
              Message throughput over the last 24 hours
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-[10px] font-bold text-muted-foreground uppercase">
                Volume
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-[10px] font-bold text-muted-foreground uppercase">
                Failed
              </span>
            </div>
          </div>
        </div>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="hsl(var(--border))"
              />
              <XAxis
                dataKey="time"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                interval={2}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  borderColor: "hsl(var(--border))",
                  fontSize: "12px",
                  borderRadius: "8px",
                }}
                itemStyle={{ color: "hsl(var(--foreground))" }}
              />
              <Area
                type="monotone"
                dataKey="volume"
                stroke="hsl(var(--primary))"
                fillOpacity={1}
                fill="url(#colorVolume)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="failed"
                stroke="#ef4444"
                fill="transparent"
                strokeWidth={2}
                strokeDasharray="5 5"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
