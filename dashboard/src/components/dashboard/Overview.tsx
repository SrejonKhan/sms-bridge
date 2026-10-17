import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Layers,
  Send,
} from "lucide-react";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Message, QueueStatus, Stats } from "@/api";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";
import { cn } from "@/lib/utils";

interface OverviewProps {
  stats: Stats | null;
  queueStatus: QueueStatus | null;
  messages: Message[];
}

interface HourBucket {
  time: string;
  sent: number;
  failed: number;
}

/** Buckets recent messages into hourly counts for the last 24 hours. */
function buildHourlyVolume(messages: Message[]): HourBucket[] {
  const now = new Date();
  const buckets: HourBucket[] = [];
  const index = new Map<string, HourBucket>();

  for (let i = 23; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 3_600_000);
    const key = `${d.toDateString()}|${d.getHours()}`;
    const bucket = {
      time: `${String(d.getHours()).padStart(2, "0")}:00`,
      sent: 0,
      failed: 0,
    };
    buckets.push(bucket);
    index.set(key, bucket);
  }

  for (const m of messages) {
    const d = new Date(m.createdAt);
    const bucket = index.get(`${d.toDateString()}|${d.getHours()}`);
    if (!bucket) continue;
    if (m.status === "failed" || m.status === "dead") {
      bucket.failed += 1;
    } else {
      bucket.sent += 1;
    }
  }

  return buckets;
}

export function Overview({ stats, queueStatus, messages }: OverviewProps) {
  const successRate =
    (stats?.total ?? 0) > 0
      ? (((stats?.sent ?? 0) / (stats?.total ?? 1)) * 100).toFixed(1)
      : "0.0";

  const queueDepth =
    (queueStatus?.counts as { waiting?: number; wait?: number })?.waiting ??
    (queueStatus?.counts as { waiting?: number; wait?: number })?.wait ??
    0;

  const chartData = useMemo(() => buildHourlyVolume(messages), [messages]);
  const hasTraffic = chartData.some((b) => b.sent > 0 || b.failed > 0);

  const tiles = [
    {
      label: "Sent today",
      value: stats?.todayCount ?? 0,
      icon: Send,
      iconColor: "text-primary",
    },
    {
      label: "Success rate",
      value: `${successRate}%`,
      icon: CheckCircle2,
      iconColor: "text-success",
    },
    {
      label: "Failed",
      value: stats?.failed ?? 0,
      icon: AlertCircle,
      iconColor:
        (stats?.failed ?? 0) > 0 ? "text-destructive" : "text-muted-foreground",
    },
    {
      label: "Queue depth",
      value: queueDepth,
      icon: Layers,
      iconColor: "text-muted-foreground",
    },
    {
      label: "Sandbox captures",
      value: stats?.sandboxCount ?? 0,
      icon: FlaskConical,
      iconColor: "text-warning",
    },
  ];

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Overview"
        description="Delivery metrics and system status at a glance."
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Card key={tile.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-muted-foreground">
                    {tile.label}
                  </span>
                  <Icon className={cn("w-4 h-4", tile.iconColor)} />
                </div>
                <div className="text-2xl font-semibold tracking-tight">
                  {tile.value}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Send volume</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Hourly message counts over the last 24 hours (latest{" "}
              {messages.length} messages)
            </p>
          </div>

          {hasTraffic ? (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
                >
                  <defs>
                    <linearGradient id="fillSent" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-series-1)"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-series-1)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="0"
                    vertical={false}
                    stroke="var(--chart-grid)"
                  />
                  <XAxis
                    dataKey="time"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--chart-axis-ink)" }}
                    interval={2}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--chart-axis-ink)" }}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--chart-axis-ink)", strokeWidth: 1 }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      color: "hsl(var(--popover-foreground))",
                      fontSize: "12px",
                      borderRadius: "8px",
                    }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                  <Legend
                    iconType="plainline"
                    wrapperStyle={{ fontSize: "12px" }}
                  />
                  <Area
                    type="monotone"
                    name="Sent"
                    dataKey="sent"
                    stroke="var(--chart-series-1)"
                    fill="url(#fillSent)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                  <Area
                    type="monotone"
                    name="Failed"
                    dataKey="failed"
                    stroke="var(--chart-failed)"
                    fill="transparent"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground gap-1">
              <p className="text-sm">No traffic in the last 24 hours</p>
              <p className="text-xs">
                Send a test message from the Testing page to see it here.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground mb-3">
              Lifetime totals
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Total messages</dt>
                <dd className="font-medium tabular-nums">{stats?.total ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivered</dt>
                <dd className="font-medium tabular-nums">
                  {stats?.delivered ?? 0}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Dead-lettered</dt>
                <dd className="font-medium tabular-nums">{stats?.dead ?? 0}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground mb-3">
              In flight
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Pending</dt>
                <dd className="font-medium tabular-nums">
                  {stats?.pending ?? 0}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Queued</dt>
                <dd className="font-medium tabular-nums">{stats?.queued ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Workers active</dt>
                <dd className="font-medium tabular-nums">
                  {queueStatus?.counts?.active ?? 0}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground mb-3">
              Queue health
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Waiting</dt>
                <dd className="font-medium tabular-nums">{queueDepth}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Failed jobs</dt>
                <dd
                  className={cn(
                    "font-medium tabular-nums",
                    (queueStatus?.counts?.failed ?? 0) > 0 &&
                      "text-destructive",
                  )}
                >
                  {queueStatus?.counts?.failed ?? 0}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Completed</dt>
                <dd className="font-medium tabular-nums">
                  {queueStatus?.counts?.completed ?? 0}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
