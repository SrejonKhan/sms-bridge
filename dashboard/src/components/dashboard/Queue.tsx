import { format } from "date-fns";
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Layers,
  RefreshCcw,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { QueueJob, QueueStatus } from "@/api";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { cn } from "@/lib/utils";

interface QueueProps {
  queueStatus: QueueStatus | null;
}

export function Queue({ queueStatus }: QueueProps) {
  const counts = queueStatus?.counts
    ? {
        wait:
          (queueStatus.counts as { waiting?: number; wait?: number }).waiting ??
          (queueStatus.counts as { waiting?: number; wait?: number }).wait ??
          0,
        active: queueStatus.counts.active,
        failed: queueStatus.counts.failed,
      }
    : { wait: 0, active: 0, failed: 0 };
  const [activePage, setActivePage] = useState(0);
  const [localActiveJobs, setLocalActiveJobs] = useState<QueueJob[]>(
    queueStatus?.activeJobs || [],
  );
  const [loadingActive, setLoadingActive] = useState(false);
  const pageSize = 20;

  const fetchActivePage = async (page: number) => {
    setLoadingActive(true);
    try {
      const start = page * pageSize;
      const end = start + pageSize - 1;
      const jobs = await API.getQueueJobs(["active"], start, end);
      setLocalActiveJobs(jobs);
      setActivePage(page);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingActive(false);
    }
  };

  useEffect(() => {
    if (activePage === 0) {
      setLocalActiveJobs(queueStatus?.activeJobs?.slice(0, pageSize) || []);
    }
  }, [queueStatus?.activeJobs, activePage]);

  const stats = [
    {
      label: "Waiting",
      value: counts.wait,
      icon: Layers,
      color: "text-blue-500",
    },
    {
      label: "Active",
      value: counts.active,
      icon: Activity,
      color: "text-emerald-500",
    },
    {
      label: "Failed",
      value: counts.failed,
      icon: AlertCircle,
      color: "text-red-500",
    },
  ];

  return (
    <div className="p-8 space-y-8">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight">System Queue</h2>
        <p className="text-xs text-muted-foreground italic">
          Monitor real-time task distribution and worker performance.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="grid grid-cols-3 gap-4 flex-1">
          {stats.map((stat) => (
            <Card
              key={stat.label}
              className="hover:border-primary/50 transition-colors shadow-sm"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    {stat.label}
                  </span>
                  <stat.icon className={cn("w-3.5 h-3.5", stat.color)} />
                </div>
                <span className="text-2xl font-bold">{stat.value}</span>
              </CardContent>
            </Card>
          ))}
        </div>
        <div>
          <Button
            variant="destructive"
            onClick={() => {
              /* Implement retry logic if available in API */
            }}
            className="flex items-center gap-2 text-xs font-bold uppercase shadow-lg shadow-destructive/20"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            Retry All Failed
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Active Jobs */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <CardTitle className="text-sm font-bold">Active Jobs</CardTitle>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  disabled={activePage === 0 || loadingActive}
                  onClick={() => fetchActivePage(activePage - 1)}
                >
                  <ChevronLeft className="w-3 h-3" />
                </Button>
                <span className="text-[10px] font-mono min-w-[3rem] text-center">
                  Page {activePage + 1}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  disabled={
                    (activePage + 1) * pageSize >= counts.active ||
                    loadingActive
                  }
                  onClick={() => fetchActivePage(activePage + 1)}
                >
                  <ChevronRight className="w-3 h-3" />
                </Button>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground uppercase">
                {counts.active} Running
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {(queueStatus?.activeJobs?.length ?? 0) > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job ID</TableHead>
                    <TableHead>Payload</TableHead>
                    <TableHead className="text-right">Started</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody
                  className={cn(
                    loadingActive && "opacity-50 transition-opacity",
                  )}
                >
                  {localActiveJobs.map((job: QueueJob) => (
                    <TableRow
                      key={job.id}
                      className="hover:bg-emerald-500/5 group transition-colors"
                    >
                      <TableCell className="font-mono text-[10px] text-muted-foreground">
                        {job.id}
                      </TableCell>
                      <TableCell>
                        <div
                          className="max-w-[200px] truncate font-mono text-[10px] bg-secondary px-1.5 py-0.5 rounded border border-border"
                          title={JSON.stringify(job.data)}
                        >
                          {JSON.stringify(job.data)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                        {job.processedOn
                          ? format(new Date(job.processedOn), "HH:mm:ss")
                          : "Just now"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
                <p className="text-xs italic">
                  No active jobs being processed.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Failed Jobs */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <CardTitle className="text-sm font-bold">Failed Jobs</CardTitle>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              {counts.failed} Errors
            </span>
          </CardHeader>

          <CardContent className="p-0">
            {(queueStatus?.failedJobs?.length ?? 0) > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job ID</TableHead>
                    <TableHead>Payload</TableHead>
                    <TableHead className="text-right">Failed At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queueStatus?.failedJobs?.map((job: QueueJob) => (
                    <TableRow
                      key={job.id}
                      className="hover:bg-destructive/5 group transition-colors"
                    >
                      <TableCell className="font-mono text-[10px] text-muted-foreground">
                        {job.id}
                      </TableCell>
                      <TableCell>
                        <div
                          className="max-w-[200px] truncate font-mono text-[10px] bg-secondary px-1.5 py-0.5 rounded border border-border"
                          title={JSON.stringify(job.data)}
                        >
                          {JSON.stringify(job.data)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                        {job.finishedOn
                          ? format(new Date(job.finishedOn), "HH:mm:ss")
                          : format(new Date(job.timestamp), "HH:mm:ss")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
                <p className="text-xs italic">No failed jobs.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Waiting Jobs */}
      <Card className="shadow-sm">
        <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-500" />
            <CardTitle className="text-sm font-bold">
              Waiting in Queue
            </CardTitle>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground uppercase">
            {counts.wait} Pending
          </span>
        </CardHeader>
        <CardContent className="p-0">
          {(queueStatus?.waitingJobs?.length ?? 0) > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job ID</TableHead>
                  <TableHead>Payload</TableHead>
                  <TableHead className="text-right">Enqueued</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queueStatus?.waitingJobs?.map((job: QueueJob) => (
                  <TableRow
                    key={job.id}
                    className="hover:bg-blue-500/5 group transition-colors"
                  >
                    <TableCell className="font-mono text-[10px] text-muted-foreground">
                      {job.id}
                    </TableCell>
                    <TableCell>
                      <div
                        className="max-w-[400px] truncate font-mono text-[10px] bg-secondary px-1.5 py-0.5 rounded border border-border"
                        title={JSON.stringify(job.data)}
                      >
                        {JSON.stringify(job.data)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                      {format(new Date(job.timestamp), "HH:mm:ss")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
              <p className="text-xs italic">Queue is empty.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
