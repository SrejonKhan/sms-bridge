import { format } from "date-fns";
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { QueueJob, QueueStatus } from "@/api";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";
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

function JobTable({
  jobs,
  timeLabel,
  timeOf,
  emptyText,
}: {
  jobs: QueueJob[];
  timeLabel: string;
  timeOf: (job: QueueJob) => number | undefined;
  emptyText: string;
}) {
  if (jobs.length === 0) {
    return (
      <div className="py-12 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job ID</TableHead>
          <TableHead>Payload</TableHead>
          <TableHead className="text-right">{timeLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => {
          const at = timeOf(job);
          return (
            <TableRow key={job.id ?? JSON.stringify(job.data)}>
              <TableCell className="font-mono text-xs text-muted-foreground">
                {job.id}
              </TableCell>
              <TableCell>
                <code
                  className="block max-w-[280px] truncate font-mono text-xs bg-muted px-1.5 py-0.5 rounded"
                  title={JSON.stringify(job.data)}
                >
                  {JSON.stringify(job.data)}
                </code>
              </TableCell>
              <TableCell className="text-right font-mono text-xs text-muted-foreground">
                {at ? format(new Date(at), "HH:mm:ss") : "--"}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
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
      color: "text-primary",
    },
    {
      label: "Active",
      value: counts.active,
      icon: Activity,
      color: "text-success",
    },
    {
      label: "Failed",
      value: counts.failed,
      icon: AlertCircle,
      color: counts.failed > 0 ? "text-destructive" : "text-muted-foreground",
    },
  ];

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Queue"
        description="Live view of the BullMQ send queue and its workers."
      />

      <div className="grid grid-cols-3 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {stat.label}
                </span>
                <stat.icon className={cn("w-4 h-4", stat.color)} />
              </div>
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {stat.value}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="px-5 py-4 border-b border-border flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-success" />
              Active jobs
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={activePage === 0 || loadingActive}
                onClick={() => fetchActivePage(activePage - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs font-mono text-muted-foreground min-w-[3.5rem] text-center">
                Page {activePage + 1}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={
                  (activePage + 1) * pageSize >= counts.active || loadingActive
                }
                onClick={() => fetchActivePage(activePage + 1)}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent
            className={cn("p-0", loadingActive && "opacity-50 transition-opacity")}
          >
            <JobTable
              jobs={localActiveJobs}
              timeLabel="Started"
              timeOf={(job) => job.processedOn}
              emptyText="No active jobs."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-5 py-4 border-b border-border flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertCircle
                className={cn(
                  "w-4 h-4",
                  counts.failed > 0 ? "text-destructive" : "text-muted-foreground",
                )}
              />
              Failed jobs
            </CardTitle>
            <span className="text-xs font-mono text-muted-foreground">
              {counts.failed}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <JobTable
              jobs={queueStatus?.failedJobs ?? []}
              timeLabel="Failed at"
              timeOf={(job) => job.finishedOn ?? job.timestamp}
              emptyText="No failed jobs."
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="px-5 py-4 border-b border-border flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            Waiting in queue
          </CardTitle>
          <span className="text-xs font-mono text-muted-foreground">
            {counts.wait}
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <JobTable
            jobs={queueStatus?.waitingJobs ?? []}
            timeLabel="Enqueued"
            timeOf={(job) => job.timestamp}
            emptyText="Queue is empty."
          />
        </CardContent>
      </Card>
    </div>
  );
}
