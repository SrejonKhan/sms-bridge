import { useState } from "react";
import * as API from "@/api";
import { Card, CardContent } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";
import { Switch } from "@/components/ui/Switch";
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

interface Provider {
  id: string;
  enabled: boolean;
  priority: number;
  displayName: string;
  lastUsed?: string | Date;
  balance?: number;
}

interface ProvidersProps {
  providers: Provider[];
  onRefresh: () => void;
}

export function Providers({ providers, onRefresh }: ProvidersProps) {
  const [updating, setUpdating] = useState<string | null>(null);
  const { toast } = useToast();

  const handleToggle = async (id: string, enabled: boolean) => {
    setUpdating(id);
    try {
      await API.updateProviderConfig(id, { enabled });
      toast({
        title: enabled ? "Provider enabled" : "Provider disabled",
        description: "Provider status has been updated.",
        variant: "success",
      });
      onRefresh();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update provider status.",
        variant: "destructive",
      });
      console.error(err);
    } finally {
      setUpdating(null);
    }
  };

  const handlePriorityChange = async (id: string, priority: number) => {
    if (Number.isNaN(priority)) return;
    try {
      await API.updateProviderConfig(id, { priority });
      toast({
        title: "Priority updated",
        description: `Provider priority set to ${priority}.`,
        variant: "success",
      });
      onRefresh();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update provider priority.",
        variant: "destructive",
      });
      console.error(err);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Providers"
        description="Upstream SMS gateways, their routing priority, and balances."
      />

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Provider</TableHead>
                <TableHead>Enabled</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {providers.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-28 text-center text-sm text-muted-foreground"
                  >
                    No providers configured.
                  </TableCell>
                </TableRow>
              )}
              {[...providers]
                .sort((a, b) => a.priority - b.priority)
                .map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0",
                            p.enabled ? "bg-success" : "bg-muted-foreground/30",
                          )}
                        />
                        <span className="font-medium text-sm">
                          {p.displayName}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {p.id}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={p.enabled}
                        onCheckedChange={(checked) =>
                          handleToggle(p.id, checked)
                        }
                        disabled={updating === p.id}
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="number"
                        defaultValue={p.priority}
                        min={1}
                        onBlur={(e) =>
                          handlePriorityChange(
                            p.id,
                            parseInt(e.target.value, 10),
                          )
                        }
                        className="w-14 h-8 bg-background border border-input rounded-md px-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {p.lastUsed
                        ? new Date(p.lastUsed).toLocaleString()
                        : "Never"}
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={cn(
                          "font-mono text-sm tabular-nums",
                          (p.balance ?? 0) < 10
                            ? "text-destructive font-medium"
                            : "text-foreground",
                        )}
                      >
                        {typeof p.balance === "number"
                          ? p.balance.toFixed(2)
                          : "0.00"}
                      </span>
                      <span className="text-xs text-muted-foreground ml-1.5">
                        credits
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Lower priority numbers are attempted first when the routing strategy is
        priority failover.
      </p>
    </div>
  );
}
