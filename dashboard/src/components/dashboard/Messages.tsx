import { format } from "date-fns";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  Search,
  Zap,
} from "lucide-react";
import React, { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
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

interface Message {
  id: string;
  status: string;
  createdAt: string | Date;
  recipient: string;
  body: string;
  providerId?: string;
  providerName?: string;
  routingStrategy?: string;
  latency?: number;
  failedReason?: string;
  profileId?: string;
  retryCount?: number;
  priority?: string;
  queuedAt?: string | Date;
  dequeuedAt?: string | Date;
  processedAt?: string | Date;
  responseBody?: string;
}

interface MessagesProps {
  messages: Message[];
}

export function Messages({ messages }: MessagesProps) {
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filteredMessages =
    statusFilter === "all"
      ? messages
      : messages.filter((m) => m.status === statusFilter);

  const getStatusVariant = (
    status: string,
  ): "success" | "destructive" | "warning" | "default" | "outline" => {
    switch (status) {
      case "sent":
        return "success";
      case "failed":
        return "destructive";
      case "pending":
        return "warning";
      case "queued":
        return "default";
      case "delivered":
        return "success";
      case "sandbox":
        return "warning";
      default:
        return "outline";
    }
  };

  const maskRecipient = (recipient: string) => {
    if (!recipient) return "****";
    const last4 = recipient.slice(-4);
    return `****${last4}`;
  };

  return (
    <div className="p-8 space-y-8">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight">Message Audit</h2>
        <p className="text-xs text-muted-foreground italic">
          Comprehensive logs of all incoming and outgoing SMS traffic.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative w-full">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search recipient..."
              className="pl-8 h-9 text-xs"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-[150px] text-xs">
              <div className="flex items-center gap-2">
                <Filter className="w-3 h-3 text-muted-foreground" />
                <SelectValue placeholder="All Statuses" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="queued">Queued</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Strategy</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Latency</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMessages.map((m) => (
                <React.Fragment key={m.id}>
                  <TableRow
                    className={cn(
                      "cursor-pointer",
                      expandedRow === m.id && "bg-muted/10",
                    )}
                    onClick={() =>
                      setExpandedRow(expandedRow === m.id ? null : m.id)
                    }
                  >
                    <TableCell>
                      {expandedRow === m.id ? (
                        <ChevronDown className="w-3 h-3" />
                      ) : (
                        <ChevronRight className="w-3 h-3" />
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-[10px] text-muted-foreground">
                      {format(new Date(m.createdAt), "HH:mm:ss.SSS")}
                    </TableCell>
                    <TableCell className="font-medium whitespace-nowrap">
                      {maskRecipient(m.recipient)}
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <p
                        className="text-[11px] text-muted-foreground truncate"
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
                        className={cn(
                          "font-mono text-[10px] uppercase",
                          m.providerId === "sandbox" &&
                            "bg-amber-500/10 text-amber-500 border-amber-500/20",
                        )}
                      >
                        {m.providerName || m.providerId || "AUTO"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-[10px] font-mono text-muted-foreground uppercase">
                        {m.routingStrategy?.replace(/_/g, " ") || "DEFAULT"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={getStatusVariant(m.status)}
                        className="uppercase text-[10px]"
                      >
                        {m.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                      {m.latency ? `${m.latency}ms` : "--"}
                    </TableCell>
                  </TableRow>
                  {expandedRow === m.id && (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="bg-muted/5 p-6 border-b border-border/50"
                      >
                        <div className="grid grid-cols-2 gap-8 text-xs">
                          <div className="space-y-4">
                            <div className="space-y-1">
                              <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                Message Body
                              </h4>
                              <div className="bg-background border border-border p-3 rounded-md font-mono text-[11px] leading-relaxed">
                                {m.body}
                              </div>
                            </div>
                            {m.failedReason && (
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-destructive tracking-widest">
                                  Error Message
                                </h4>
                                <div className="bg-destructive/10 border border-destructive/20 p-3 rounded-md text-destructive font-mono text-[11px]">
                                  {m.failedReason}
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                  Message ID
                                </h4>
                                <p className="font-mono text-muted-foreground truncate">
                                  {m.id}
                                </p>
                              </div>
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                  Profile
                                </h4>
                                <p className="font-mono text-muted-foreground truncate">
                                  {m.profileId}
                                </p>
                              </div>
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                  Retries
                                </h4>
                                <p className="font-mono text-muted-foreground">
                                  {m.retryCount || 0}
                                </p>
                              </div>
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                  Priority
                                </h4>
                                <p className="font-mono text-muted-foreground">
                                  {m.priority}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-3 pt-2">
                              <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest flex items-center gap-2">
                                <Clock className="w-3 h-3" />
                                Internal Lifecycle
                              </h4>
                              <div className="flex items-center gap-3 bg-background/50 p-3 rounded-lg border border-border/50">
                                <div className="text-center flex-1">
                                  <p className="text-[9px] text-muted-foreground uppercase mb-1">
                                    Ingested
                                  </p>
                                  <p className="font-mono text-[10px]">
                                    {m.createdAt
                                      ? format(
                                          new Date(m.createdAt),
                                          "HH:mm:ss.SSS",
                                        )
                                      : "--"}
                                  </p>
                                </div>
                                <ArrowRight className="w-3 h-3 text-muted-foreground/30" />
                                <div className="text-center flex-1">
                                  <p className="text-[9px] text-muted-foreground uppercase mb-1">
                                    Queued
                                  </p>
                                  <p className="font-mono text-[10px]">
                                    {m.queuedAt
                                      ? format(
                                          new Date(m.queuedAt),
                                          "HH:mm:ss.SSS",
                                        )
                                      : "--"}
                                  </p>
                                </div>
                                <ArrowRight className="w-3 h-3 text-muted-foreground/30" />
                                <div className="text-center flex-1">
                                  <p className="text-[9px] text-muted-foreground uppercase mb-1">
                                    Dequeued
                                  </p>
                                  <p className="font-mono text-[10px]">
                                    {m.dequeuedAt
                                      ? format(
                                          new Date(m.dequeuedAt),
                                          "HH:mm:ss.SSS",
                                        )
                                      : "--"}
                                  </p>
                                </div>
                                <ArrowRight className="w-3 h-3 text-muted-foreground/30" />
                                <div className="text-center flex-1">
                                  <p className="text-[9px] text-muted-foreground uppercase mb-1">
                                    Processed
                                  </p>
                                  <p className="font-mono text-[10px]">
                                    {m.processedAt
                                      ? format(
                                          new Date(m.processedAt),
                                          "HH:mm:ss.SSS",
                                        )
                                      : "--"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 justify-end text-[10px] text-muted-foreground italic">
                                <Zap className="w-3 h-3 text-emerald-500" />
                                Total processing time:{" "}
                                {m.latency
                                  ? `${m.latency}ms`
                                  : "Calculating..."}
                              </div>
                            </div>

                            {m.responseBody && (
                              <div className="space-y-1">
                                <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                  Upstream Response
                                </h4>
                                <pre className="bg-background border border-border p-3 rounded-md font-mono text-[10px] overflow-x-auto">
                                  {m.responseBody}
                                </pre>
                              </div>
                            )}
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
