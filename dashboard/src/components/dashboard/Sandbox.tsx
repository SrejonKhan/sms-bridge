import { format } from "date-fns";
import {
  ChevronDown,
  ChevronRight,
  Database,
  FlaskConical,
  RefreshCw,
  Settings2,
  Trash2,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import * as API from "@/api";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface SandboxMessage {
  id: string;
  createdAt: string;
  providerType: string;
  recipient: string;
  body: string;
  senderId?: string;
  rawRequest?: string;
}

interface SandboxSetting {
  providerType: string;
  failureRate: number;
  latency: number;
  errorCode?: string;
  updatedAt?: string;
}

export function Sandbox() {
  const [messages, setMessages] = useState<SandboxMessage[]>([]);
  const [settings, setSettings] = useState<SandboxSetting[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [msgs, sets] = await Promise.all([
        API.getSandboxMessages(),
        API.getSandboxSettings(),
      ]);
      setMessages(msgs);
      setSettings(sets);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // Auto refresh every 5s
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleUpdateSettings = async (
    providerType: string,
    data: {
      failureRate?: string | number;
      latency?: string | number;
      errorCode?: string;
    },
  ) => {
    try {
      const formattedData = {
        ...data,
        failureRate:
          data.failureRate !== undefined ? Number(data.failureRate) : undefined,
        latency: data.latency !== undefined ? Number(data.latency) : undefined,
      };
      await API.updateSandboxSettings(providerType, formattedData);
      toast({
        title: "Settings updated",
        description: `Sandbox configuration for ${providerType} saved.`,
        variant: "success",
      });
      fetchData();
    } catch (_err) {
      toast({
        title: "Error",
        description: "Failed to update sandbox settings.",
        variant: "destructive",
      });
    }
  };

  const handleClear = async () => {
    try {
      await API.clearSandboxMessages();
      setMessages([]);
      toast({
        title: "Cleared",
        description: "Sandbox captures have been deleted.",
        variant: "default",
      });
    } catch (err) {
      console.error(err);
    }
  };

  const getSetting = (providerType: string) => {
    return (
      settings.find((s) => s.providerType === providerType) || {
        providerType,
        failureRate: 0,
        latency: 0,
        errorCode: "",
      }
    );
  };

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold tracking-tight">
              Provider Sandbox
            </h2>
          </div>
          <p className="text-xs text-muted-foreground italic">
            "MailCatcher" for SMS. Inspect caught traffic and simulate gateway
            failures.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleClear}
            className="gap-2"
          >
            <Trash2 className="w-3 h-3" />
            Clear Captures
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Settings Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase text-muted-foreground tracking-widest flex items-center gap-2">
              <Settings2 className="w-3 h-3" />
              Mock Settings
            </h3>
            <p className="text-[10px] text-muted-foreground">
              Configure how providers behave in sandbox mode.
            </p>
          </div>

          {["bulksmsbd", "greenweb"].map((type) => (
            <Card key={type} className="overflow-hidden border-border/50">
              <CardHeader className="p-4 bg-muted/30 border-b border-border/50">
                <CardTitle className="text-xs font-bold uppercase tracking-wider">
                  {type}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`failure-rate-${type}`}
                      className="text-[10px] font-bold text-muted-foreground uppercase"
                    >
                      Failure Rate (0-1)
                    </label>
                    <span className="text-[10px] font-mono">
                      {(getSetting(type).failureRate * 100).toFixed(0)}%
                    </span>
                  </div>
                  <Input
                    id={`failure-rate-${type}`}
                    type="number"
                    step="0.1"
                    min="0"
                    max="1"
                    defaultValue={getSetting(type).failureRate}
                    onBlur={(e) =>
                      handleUpdateSettings(type, {
                        failureRate: e.target.value,
                      })
                    }
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor={`latency-${type}`}
                    className="text-[10px] font-bold text-muted-foreground uppercase"
                  >
                    Latency (ms)
                  </label>
                  <Input
                    id={`latency-${type}`}
                    type="number"
                    defaultValue={getSetting(type).latency}
                    onBlur={(e) =>
                      handleUpdateSettings(type, { latency: e.target.value })
                    }
                    className="h-8 text-xs font-mono"
                    placeholder="0"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor={`error-code-${type}`}
                    className="text-[10px] font-bold text-muted-foreground uppercase"
                  >
                    Custom Error Code
                  </label>
                  <Input
                    id={`error-code-${type}`}
                    defaultValue={getSetting(type).errorCode}
                    onBlur={(e) =>
                      handleUpdateSettings(type, { errorCode: e.target.value })
                    }
                    className="h-8 text-xs font-mono"
                    placeholder={type === "bulksmsbd" ? "1005" : "FAILED"}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Captures Panel */}
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase text-muted-foreground tracking-widest flex items-center gap-2">
              <Database className="w-3 h-3" />
              Captured Traffic
            </h3>
            <p className="text-[10px] text-muted-foreground">
              Real-time stream of incoming requests to mock endpoints.
            </p>
          </div>

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Message</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="h-32 text-center text-xs text-muted-foreground"
                      >
                        No traffic captured yet. Point your provider base_url to
                        this sandbox.
                      </TableCell>
                    </TableRow>
                  ) : (
                    messages.map((m) => (
                      <React.Fragment key={m.id}>
                        <TableRow
                          className={cn(
                            "cursor-pointer group",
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
                              <ChevronRight className="w-3 h-3 text-muted-foreground" />
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-[10px] text-muted-foreground">
                            {format(new Date(m.createdAt), "HH:mm:ss.SSS")}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="text-[9px] uppercase font-mono"
                            >
                              {m.providerType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium text-xs">
                            {m.recipient}
                          </TableCell>
                          <TableCell className="max-w-[200px]">
                            <p className="text-[11px] text-muted-foreground truncate">
                              {m.body}
                            </p>
                          </TableCell>
                        </TableRow>
                        {expandedRow === m.id && (
                          <TableRow>
                            <TableCell
                              colSpan={5}
                              className="bg-muted/5 p-6 border-b border-border/50"
                            >
                              <div className="space-y-6">
                                <div className="grid grid-cols-2 gap-8 text-xs">
                                  <div className="space-y-4">
                                    <div className="space-y-1">
                                      <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                        Message Payload
                                      </h4>
                                      <div className="bg-background border border-border p-3 rounded-md font-mono text-[11px] leading-relaxed">
                                        {m.body}
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-1">
                                        <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                          Recipient
                                        </h4>
                                        <p className="font-mono text-muted-foreground">
                                          {m.recipient}
                                        </p>
                                      </div>
                                      <div className="space-y-1">
                                        <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                          Sender ID
                                        </h4>
                                        <p className="font-mono text-muted-foreground">
                                          {m.senderId || "N/A"}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="space-y-4">
                                    <div className="space-y-1">
                                      <h4 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                                        Raw HTTP Request Body
                                      </h4>
                                      <pre className="bg-background border border-border p-3 rounded-md font-mono text-[10px] overflow-x-auto text-muted-foreground">
                                        {JSON.stringify(
                                          JSON.parse(m.rawRequest || "{}"),
                                          null,
                                          2,
                                        )}
                                      </pre>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
