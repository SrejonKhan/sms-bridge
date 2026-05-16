import { Settings2 } from "lucide-react";
import { useState } from "react";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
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
        description: `Provider status has been updated successfully.`,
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
    <div className="p-8 space-y-8">
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight">SMS Gateways</h2>
        <p className="text-xs text-muted-foreground italic">
          Manage upstream provider connectivity and routing priorities.
        </p>
      </div>

      <Card className="overflow-hidden shadow-sm">
        <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-sm font-bold">
              Provider Configuration
            </CardTitle>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground uppercase">
            {providers.length} Active
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Last Used</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {providers
                .sort((a, b) => a.priority - b.priority)
                .map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-muted/5 transition-colors group"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            p.enabled
                              ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                              : "bg-muted",
                          )}
                        />
                        <span className="font-medium">{p.displayName}</span>
                        <span className="text-[10px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                          ({p.id})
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
                        onBlur={(e) =>
                          handlePriorityChange(
                            p.id,
                            parseInt(e.target.value, 10),
                          )
                        }
                        className="w-12 h-7 bg-secondary/50 border border-border rounded px-1.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </TableCell>
                    <TableCell className="font-mono text-[10px] text-muted-foreground uppercase">
                      {p.lastUsed
                        ? new Date(p.lastUsed).toLocaleTimeString()
                        : "Never"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={cn(
                            "font-mono font-bold",
                            (p.balance ?? 0) < 10
                              ? "text-red-500"
                              : "text-emerald-500",
                          )}
                        >
                          {typeof p.balance === "number"
                            ? p.balance.toFixed(2)
                            : "0.00"}
                        </span>
                        <span className="text-[10px] text-muted-foreground uppercase">
                          Credits
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </tr>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
