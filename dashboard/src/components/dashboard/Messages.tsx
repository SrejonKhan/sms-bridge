import { format } from "date-fns";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Search,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import type { Message } from "@/api";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { cn } from "@/lib/utils";

interface MessagesProps {
  messages: Message[];
}

const STATUS_VARIANT: Record<
  string,
  "success" | "destructive" | "warning" | "default" | "outline"
> = {
  sent: "success",
  delivered: "success",
  failed: "destructive",
  dead: "destructive",
  pending: "warning",
  queued: "default",
};

function maskRecipient(recipient: string) {
  if (!recipient) return "****";
  return `****${recipient.slice(-4)}`;
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <h4 className="text-xs font-medium text-muted-foreground">{label}</h4>
      {children}
    </div>
  );
}

function LifecycleStep({ label, at }: { label: string; at?: string | Date }) {
  return (
    <div className="text-center flex-1">
      <p className="text-[11px] text-muted-foreground mb-1">{label}</p>
      <p className="font-mono text-xs">
        {at ? format(new Date(at), "HH:mm:ss.SSS") : "--"}
      </p>
    </div>
  );
}

export function Messages({ messages }: MessagesProps) {
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.recipient?.toLowerCase().includes(q) ||
        m.body?.toLowerCase().includes(q) ||
        m.id?.toLowerCase().includes(q)
      );
    });
  }, [messages, statusFilter, search]);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Messages"
        description="Audit log of all SMS traffic through the gateway."
      />

      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search recipient, body, or ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[160px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="queued">Queued</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="dead">Dead</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Strategy</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Latency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMessages.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="h-28 text-center text-sm text-muted-foreground"
                  >
                    No messages match the current filters.
                  </TableCell>
                </TableRow>
              )}
              {filteredMessages.map((m) => (
                <React.Fragment key={m.id}>
                  <TableRow
                    className={cn(
                      "cursor-pointer",
                      expandedRow === m.id && "bg-muted/40",
                    )}
                    onClick={() =>
                      setExpandedRow(expandedRow === m.id ? null : m.id)
                    }
                  >
                    <TableCell>
                      {expandedRow === m.id ? (
                        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(m.createdAt), "MMM d, HH:mm:ss")}
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-nowrap">
                      {maskRecipient(m.recipient)}
                    </TableCell>
                    <TableCell className="max-w-[240px]">
                      <p
                        className="text-xs text-muted-foreground truncate"
                        title={m.body}
                      >
                        {m.body}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.providerId === "sandbox" ? "warning" : "secondary"
                        }
                        className="font-mono text-[11px]"
                      >
                        {m.providerName || m.providerId || "auto"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {m.routingStrategy?.replace(/_/g, " ") || "default"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={STATUS_VARIANT[m.status] ?? "outline"}
                        className="text-[11px]"
                      >
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {m.latency ? `${m.latency}ms` : "--"}
                    </TableCell>
                  </TableRow>
                  {expandedRow === m.id && (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="bg-muted/20 p-6 border-b border-border"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-sm">
                          <div className="space-y-4">
                            <DetailField label="Message body">
                              <div className="bg-background border border-border p-3 rounded-md font-mono text-xs leading-relaxed">
                                {m.body}
                              </div>
                            </DetailField>
                            {m.responseBody && (
                              <DetailField label="Upstream response">
                                <pre className="bg-background border border-border p-3 rounded-md font-mono text-xs overflow-x-auto">
                                  {m.responseBody}
                                </pre>
                              </DetailField>
                            )}
                          </div>
                          <div className="space-y-5">
                            <div className="grid grid-cols-2 gap-4 text-xs">
                              <DetailField label="Message ID">
                                <p className="font-mono text-muted-foreground truncate">
                                  {m.id}
                                </p>
                              </DetailField>
                              <DetailField label="Recipient">
                                <p className="font-mono text-muted-foreground">
                                  {m.recipient}
                                </p>
                              </DetailField>
                              <DetailField label="Profile">
                                <p className="font-mono text-muted-foreground truncate">
                                  {m.profileId}
                                </p>
                              </DetailField>
                              <DetailField label="Retries">
                                <p className="font-mono text-muted-foreground">
                                  {m.retryCount || 0}
                                </p>
                              </DetailField>
                              <DetailField label="Priority">
                                <p className="font-mono text-muted-foreground">
                                  {m.priority}
                                </p>
                              </DetailField>
                            </div>

                            <div className="space-y-2">
                              <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" />
                                Lifecycle
                              </h4>
                              <div className="flex items-center gap-2 bg-background p-3 rounded-md border border-border">
                                <LifecycleStep
                                  label="Ingested"
                                  at={m.createdAt}
                                />
                                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40" />
                                <LifecycleStep label="Queued" at={m.queuedAt} />
                                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40" />
                                <LifecycleStep
                                  label="Dequeued"
                                  at={m.dequeuedAt}
                                />
                                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40" />
                                <LifecycleStep
                                  label="Processed"
                                  at={m.processedAt}
                                />
                              </div>
                              {m.latency != null && (
                                <p className="text-xs text-muted-foreground text-right">
                                  Total processing time: {m.latency}ms
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
