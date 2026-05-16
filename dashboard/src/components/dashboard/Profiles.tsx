import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Key,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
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
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Profile {
  id: string;
  name: string;
  apiKey: string;
  routingStrategy: string;
  routingConfig?: string;
  fixedProviderId?: string;
}

interface Provider {
  id: string;
  name?: string;
  displayName: string;
  senderIds?: string[];
}

interface ProfileProvider {
  id: string;
  profileId: string;
  providerId: string;
  senderId?: string;
}

interface ProfilesProps {
  profiles: Profile[];
  configuredProviders: Provider[];
  onRefresh?: () => void;
}

const ROUTING_STRATEGIES = [
  { value: "priority_failover", label: "Priority Failover" },
  { value: "weighted_distribution", label: "Weighted Distribution" },
  { value: "health_aware", label: "Health-Aware Routing" },
  { value: "rule_based", label: "Rule-Based Routing" },
  { value: "fixed", label: "Fixed Provider" },
];

export function Profiles({
  profiles,
  configuredProviders,
  onRefresh,
}: ProfilesProps) {
  const { toast } = useToast();
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(
    profiles[0]?.id || null,
  );
  const [overrides, setOverrides] = useState<ProfileProvider[]>([]);
  const [loadingOverrides, setLoadingOverrides] = useState(false);
  const [showAddOverride, setShowAddOverride] = useState(false);
  const [newOverride, setNewOverride] = useState({
    providerId: "",
    senderId: "",
  });
  const [routingOverrides, setRoutingOverrides] = useState<
    Record<string, unknown>
  >({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAddProfileModal, setShowAddProfileModal] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId);
  const effectiveProviders =
    overrides.length > 0
      ? configuredProviders.filter((p) =>
          overrides.some((o) => o.providerId === p.id),
        )
      : configuredProviders;

  useEffect(() => {
    if (selectedProfile) {
      try {
        const config = JSON.parse(selectedProfile.routingConfig || "{}");

        // If weighted distribution is selected but weights are empty or all 0, initialize them evenly
        if (selectedProfile.routingStrategy === "weighted_distribution") {
          const weights = config.weighted_distribution?.weights || {};
          const providerIds = effectiveProviders.map((p) => p.id);

          const hasZeroOrMissingWeights = providerIds.some(
            (id) => !weights[id] || weights[id] === 0,
          );
          const hasEmptyWeights = Object.keys(weights).length === 0;
          const hasHiddenWeights = Object.keys(weights).some(
            (id) => !providerIds.includes(id),
          );

          if (hasEmptyWeights || hasZeroOrMissingWeights || hasHiddenWeights) {
            const evenWeight = Math.floor(100 / effectiveProviders.length);
            const newWeights: Record<string, number> = {};
            effectiveProviders.forEach((p) => {
              newWeights[p.id] = evenWeight;
            });

            // Adjust for rounding
            const currentTotal = evenWeight * effectiveProviders.length;
            if (currentTotal < 100) {
              newWeights[
                effectiveProviders[effectiveProviders.length - 1].id
              ] += 100 - currentTotal;
            }

            config.weighted_distribution = {
              ...config.weighted_distribution,
              weights: newWeights,
            };
          }
        }

        setRoutingOverrides(config);
      } catch (_e) {
        setRoutingOverrides({});
      }
    }
  }, [
    selectedProfile?.id,
    selectedProfile?.routingStrategy,
    selectedProfile?.routingConfig,
    effectiveProviders.length,
    effectiveProviders.forEach,
    effectiveProviders,
    selectedProfile,
  ]);

  const handleSaveConfig = async (overrides = routingOverrides) => {
    if (!selectedProfileId) return;
    setIsSavingConfig(true);
    try {
      await API.updateProfile(selectedProfileId, {
        routingConfig: JSON.stringify(overrides),
      });
      // Artificial delay to make feedback visible
      await new Promise((resolve) => setTimeout(resolve, 800));
      toast({
        title: "Configuration Saved",
        description: "Strategy parameters have been updated.",
        variant: "success",
      });
      if (onRefresh) onRefresh();
    } catch (_err) {
      toast({
        title: "Error",
        description: "Failed to save configuration.",
        variant: "destructive",
      });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleCopyKey = () => {
    if (!selectedProfile?.apiKey) return;
    navigator.clipboard.writeText(selectedProfile.apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied",
      description: "API Key copied to clipboard.",
      variant: "success",
    });
  };

  const handleRegenerateKey = async () => {
    if (!selectedProfileId) return;
    const newKey = `sb_${crypto.randomUUID().replace(/-/g, "")}`;
    try {
      await API.updateProfile(selectedProfileId, { apiKey: newKey });
      toast({
        title: "API Key Regenerated",
        description: "The API key has been successfully updated.",
        variant: "success",
      });
      if (onRefresh) onRefresh();
    } catch (_err) {
      toast({
        title: "Error",
        description: "Failed to regenerate API key.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteProfile = async () => {
    if (!selectedProfileId) return;
    setIsDeleting(true);
    try {
      await API.deleteProfile(selectedProfileId);
      toast({
        title: "Profile Deleted",
        description: "The profile has been removed successfully.",
        variant: "success",
      });
      setShowDeleteConfirm(false);
      setSelectedProfileId(null);
      if (onRefresh) onRefresh();
    } catch (_err) {
      toast({
        title: "Error",
        description: "Failed to delete profile.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCreateProfile = async () => {
    if (!newProfileName.trim()) return;
    setIsCreating(true);
    try {
      const result = await API.createProfile({
        name: newProfileName,
        routingStrategy: "priority_failover",
      });
      // Artificial delay to make feedback visible
      await new Promise((resolve) => setTimeout(resolve, 800));
      toast({
        title: "Profile Created",
        description: `Profile "${newProfileName}" has been created successfully.`,
        variant: "success",
      });
      setNewProfileName("");
      setShowAddProfileModal(false);
      if (onRefresh) onRefresh();
      // Select the new profile
      if (result?.id) {
        setSelectedProfileId(result.id);
      }
    } catch (_err) {
      toast({
        title: "Error",
        description: "Failed to create profile.",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const updateStrategyOverride = (
    strategy: string,
    key: string,
    value: unknown,
  ) => {
    const newOverrides = {
      ...routingOverrides,
      [strategy]: {
        ...((routingOverrides[strategy] as Record<string, unknown>) || {}),
        [key]: value,
      },
    };
    setRoutingOverrides(newOverrides);
  };

  const updateWeight = (providerId: string, weight: number) => {
    const currentWeights =
      (
        routingOverrides.weighted_distribution as {
          weights?: Record<string, number>;
        }
      )?.weights || {};
    updateStrategyOverride("weighted_distribution", "weights", {
      ...currentWeights,
      [providerId]: weight,
    });
  };

  const fetchOverrides = useCallback(async () => {
    if (!selectedProfileId) return;
    setLoadingOverrides(true);
    try {
      const data = await API.getProfileProviders(selectedProfileId);
      setOverrides(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOverrides(false);
    }
  }, [selectedProfileId]);

  useEffect(() => {
    fetchOverrides();
    setShowAddOverride(false);
  }, [fetchOverrides]);

  const handleAddOverride = async () => {
    if (!selectedProfileId || !newOverride.providerId) return;
    try {
      await API.addProfileProvider({
        profileId: selectedProfileId,
        providerId: newOverride.providerId,
        senderId: newOverride.senderId || undefined,
      });
      toast({
        title: "Override added",
        description: "Provider override has been successfully saved.",
        variant: "success",
      });
      fetchOverrides();
      setShowAddOverride(false);
      setNewOverride({ providerId: "", senderId: "" });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to add override.",
        variant: "destructive",
      });
      console.error(err);
    }
  };

  const handleRemoveOverride = async (id: string) => {
    try {
      await API.removeProfileProvider(id);
      toast({
        title: "Override removed",
        description: "Provider override has been removed.",
        variant: "success",
      });
      fetchOverrides();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to remove override.",
        variant: "destructive",
      });
      console.error(err);
    }
  };

  const handleStrategyChange = async (strategy: string) => {
    if (!selectedProfileId) return;
    try {
      await API.updateProfile(selectedProfileId, {
        routingStrategy: strategy as
          | "priority"
          | "priority_failover"
          | "weighted_distribution"
          | "health_aware"
          | "rule_based"
          | "fixed",
      });
      toast({
        title: "Strategy updated",
        description: `Routing strategy changed to ${strategy.replace("_", " ")}.`,
        variant: "success",
      });
      if (onRefresh) onRefresh();
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to update strategy.",
        variant: "destructive",
      });
      console.error(err);
    }
  };

  const renderStrategyEditor = () => {
    if (!selectedProfile) return null;

    if (effectiveProviders.length === 0) {
      return (
        <div className="p-8 text-center bg-muted/5 rounded-lg border border-dashed border-border">
          <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-20" />
          <p className="text-xs text-muted-foreground">
            No active providers available.
          </p>
        </div>
      );
    }

    const strategy = selectedProfile?.routingStrategy;
    if (!strategy) return null;

    switch (strategy) {
      case "weighted_distribution": {
        const weights =
          (
            routingOverrides.weighted_distribution as {
              weights?: Record<string, number>;
            }
          )?.weights || {};
        return (
          <div className="space-y-2">
            <h5 className="text-[9px] font-bold uppercase text-muted-foreground mb-1">
              Provider Weights (%)
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {effectiveProviders.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 bg-muted/10 p-1.5 rounded border border-border/50"
                >
                  <span className="text-[10px] font-medium truncate flex-1">
                    {p.displayName}
                  </span>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={weights[p.id] || 0}
                    onChange={(e) =>
                      updateWeight(p.id, parseInt(e.target.value, 10) || 0)
                    }
                    className="w-16 h-7 bg-background border border-border rounded px-2 py-0.5 text-[10px] font-mono"
                  />
                </div>
              ))}
            </div>
            <div
              className={cn(
                "text-[9px] mt-2 border-t border-border pt-1 font-bold",
                effectiveProviders.reduce(
                  (acc, p) => acc + (weights[p.id] || 0),
                  0,
                ) > 100
                  ? "text-destructive"
                  : "text-muted-foreground",
              )}
            >
              Total Allocation:{" "}
              {effectiveProviders.reduce(
                (acc, p) => acc + (weights[p.id] || 0),
                0,
              )}
              %
              {effectiveProviders.reduce(
                (acc, p) => acc + (weights[p.id] || 0),
                0,
              ) > 100 && " (Warning: Exceeds 100%)"}
            </div>
          </div>
        );
      }
      case "health_aware": {
        const config =
          (routingOverrides.health_aware as {
            window_size?: number;
            fail_threshold?: number;
          }) || {};
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label
                htmlFor="health-window-size"
                className="text-[10px] font-bold uppercase text-muted-foreground"
              >
                Window Size
              </label>
              <Input
                id="health-window-size"
                type="number"
                value={config.window_size || 50}
                onChange={(e) =>
                  updateStrategyOverride(
                    "health_aware",
                    "window_size",
                    parseInt(e.target.value, 10),
                  )
                }
                className="w-full h-8 bg-background border border-border rounded px-2 py-1 text-[10px] font-mono"
              />
              <p className="text-[9px] text-muted-foreground italic">
                Messages to track.
              </p>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="health-threshold"
                className="text-[10px] font-bold uppercase text-muted-foreground"
              >
                Threshold
              </label>
              <Input
                id="health-threshold"
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={config.fail_threshold || 0.85}
                onChange={(e) =>
                  updateStrategyOverride(
                    "health_aware",
                    "fail_threshold",
                    parseFloat(e.target.value),
                  )
                }
                className="w-full h-8 bg-background border border-border rounded px-2 py-1 text-[10px] font-mono"
              />
              <p className="text-[9px] text-muted-foreground italic">
                Min success rate.
              </p>
            </div>
          </div>
        );
      }
      case "rule_based": {
        const rules =
          (
            routingOverrides.rule_based as {
              rules?: { prefix: string; provider: string }[];
            }
          )?.rules || [];
        const addRule = () => {
          const newRules = [
            ...rules,
            { prefix: "", provider: effectiveProviders[0]?.id || "" },
          ];
          updateStrategyOverride("rule_based", "rules", newRules);
        };
        const updateRule = (idx: number, field: string, val: string) => {
          const newRules = [...rules];
          newRules[idx] = { ...newRules[idx], [field]: val };
          updateStrategyOverride("rule_based", "rules", newRules);
        };
        const removeRule = (idx: number) => {
          const newRules = rules.filter((_: unknown, i: number) => i !== idx);
          updateStrategyOverride("rule_based", "rules", newRules);
        };

        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-1">
              <h5 className="text-[9px] font-bold uppercase text-muted-foreground">
                Prefix Rules
              </h5>
              <Button
                variant="link"
                size="sm"
                onClick={addRule}
                className="h-auto p-0 text-[9px] font-bold uppercase"
              >
                + Add Rule
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[150px] overflow-y-auto pr-1">
              {rules.map(
                (rule: { prefix: string; provider: string }, idx: number) => (
                  <div
                    key={`${rule.prefix}-${rule.provider}`}
                    className="flex gap-2 items-center bg-muted/5 p-2 rounded border border-border"
                  >
                    <div className="flex-1">
                      <Input
                        placeholder="Prefix"
                        value={rule.prefix}
                        onChange={(e) =>
                          updateRule(idx, "prefix", e.target.value)
                        }
                        className="w-full h-7 bg-transparent text-[10px] font-mono focus-visible:ring-0 border-none px-0"
                      />
                    </div>
                    <ChevronRight className="w-3 h-3 text-muted-foreground opacity-30" />
                    <div className="flex-1">
                      <select
                        value={rule.provider}
                        onChange={(e) =>
                          updateRule(idx, "provider", e.target.value)
                        }
                        className="w-full bg-transparent text-[10px] focus:outline-none"
                      >
                        <option value="">Select Provider</option>
                        {effectiveProviders.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.displayName || p.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRule(idx)}
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ),
              )}
            </div>
          </div>
        );
      }
      default:
        return (
          <div className="p-4 border border-dashed border-border rounded text-center bg-muted/5">
            <span className="text-[10px] text-muted-foreground">
              No parameters required.
            </span>
          </div>
        );
    }
  };

  const selectedProvider = configuredProviders.find(
    (p) => p.id === newOverride.providerId,
  );
  const availableSenderIds: string[] = selectedProvider?.senderIds || [];

  return (
    <div className="flex h-full overflow-hidden">
      <div className="w-64 border-r border-border bg-muted/5 flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
            Profiles
          </h3>
          <button
            type="button"
            onClick={() => setShowAddProfileModal(true)}
            className="p-1 hover:bg-secondary rounded text-muted-foreground hover:text-foreground transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {profiles.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => setSelectedProfileId(p.id)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-md text-xs transition-colors flex items-center justify-between group",
                selectedProfileId === p.id
                  ? "bg-secondary text-foreground font-medium"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5" />
                <span>{p.name}</span>
              </div>
              <ChevronRight
                className={cn(
                  "w-3 h-3 opacity-0 group-hover:opacity-100",
                  selectedProfileId === p.id && "opacity-100",
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-8">
        {selectedProfile ? (
          <>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <h2 className="text-lg font-bold">{selectedProfile.name}</h2>
                <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                  <Shield className="w-3 h-3" />
                  <span>ID: {selectedProfile.id}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleRegenerateKey}
                  className="text-[10px] font-bold uppercase flex items-center gap-2"
                >
                  <RotateCcw className="w-3 h-3" />
                  Regenerate Key
                </Button>
                <Button
                  variant="destructive"
                  size="icon"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="h-8 w-8 bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <Card className="shadow-sm">
                <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center gap-2 space-y-0">
                  <Key className="w-4 h-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-bold">
                    API Configuration
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="api-key"
                        className="text-[10px] font-bold text-muted-foreground uppercase"
                      >
                        API Key
                      </label>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="h-auto p-0 text-[9px] font-bold uppercase flex items-center gap-1"
                      >
                        {showApiKey ? (
                          <EyeOff className="w-3 h-3" />
                        ) : (
                          <Eye className="w-3 h-3" />
                        )}
                        {showApiKey ? "Hide" : "Reveal"}
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        id="api-key"
                        type={showApiKey ? "text" : "password"}
                        readOnly
                        value={selectedProfile.apiKey}
                        className="h-8 text-xs font-mono"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleCopyKey}
                        className={cn(
                          "h-8 text-xs gap-2",
                          copied &&
                            "bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500/20",
                        )}
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center gap-2 space-y-0">
                  <Settings className="w-4 h-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-bold">
                    Routing Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="routing-mode"
                      className="text-[10px] font-bold text-muted-foreground uppercase"
                    >
                      Mode
                    </label>
                    <Select
                      value={selectedProfile.routingStrategy}
                      onValueChange={(val) => handleStrategyChange(val)}
                    >
                      <SelectTrigger id="routing-mode" className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROUTING_STRATEGIES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-[9px] text-muted-foreground italic mt-1">
                    Select the core logic used to choose providers.
                  </p>
                </CardContent>
              </Card>

              {selectedProfile.routingStrategy !== "priority_failover" &&
                selectedProfile.routingStrategy !== "fixed" && (
                  <Card className="col-span-2 shadow-sm">
                    <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-muted-foreground" />
                        <CardTitle className="text-sm font-bold">
                          Strategy Configuration
                        </CardTitle>
                      </div>
                    </CardHeader>

                    <CardContent className="p-4 space-y-4">
                      {renderStrategyEditor()}

                      <div className="pt-2 border-t border-border/50 flex items-center justify-between gap-4">
                        <p className="text-[9px] text-muted-foreground italic flex-1">
                          Configure parameters for the{" "}
                          {selectedProfile.routingStrategy.replace("_", " ")}{" "}
                          logic.
                        </p>
                        <Button
                          size="sm"
                          onClick={() => handleSaveConfig()}
                          disabled={isSavingConfig}
                          className="h-8 bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 text-[10px] font-bold uppercase gap-2"
                        >
                          {isSavingConfig ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Settings className="w-3.5 h-3.5" />
                          )}
                          {isSavingConfig ? "Saving..." : "Save Configuration"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
            </div>

            <Card className="shadow-sm">
              <CardHeader className="px-4 py-3 border-b border-border bg-muted/30 flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-bold">
                    Provider Overrides
                  </CardTitle>
                </div>
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => setShowAddOverride(!showAddOverride)}
                  className="h-auto p-0 text-[10px] font-bold uppercase"
                >
                  <Plus className="w-3 h-3" /> Add Override
                </Button>
              </CardHeader>

              {showAddOverride && (
                <div className="p-4 border-b border-border bg-muted/10 animate-in slide-in-from-top-2 duration-200">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="new-override-provider"
                        className="text-[9px] font-bold uppercase text-muted-foreground"
                      >
                        Provider
                      </label>
                      <Select
                        value={newOverride.providerId}
                        onValueChange={(pId) => {
                          const provider = configuredProviders.find(
                            (p) => p.id === pId,
                          );
                          setNewOverride({
                            providerId: pId,
                            senderId: provider?.senderIds?.[0] || "",
                          });
                        }}
                      >
                        <SelectTrigger
                          id="new-override-provider"
                          className="h-8 text-xs"
                        >
                          <SelectValue placeholder="Select..." />
                        </SelectTrigger>
                        <SelectContent>
                          {configuredProviders
                            .filter(
                              (p) =>
                                !overrides.find((o) => o.providerId === p.id),
                            )
                            .map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.displayName}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="new-override-sender"
                        className="text-[9px] font-bold uppercase text-muted-foreground"
                      >
                        Sender ID
                      </label>
                      {availableSenderIds.length > 0 ? (
                        <Select
                          value={newOverride.senderId}
                          onValueChange={(val) =>
                            setNewOverride({ ...newOverride, senderId: val })
                          }
                        >
                          <SelectTrigger
                            id="new-override-sender"
                            className="h-8 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {availableSenderIds.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          placeholder="e.g. INFOSMS"
                          value={newOverride.senderId}
                          onChange={(e) =>
                            setNewOverride({
                              ...newOverride,
                              senderId: e.target.value,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      )}
                    </div>
                    <div className="flex items-end gap-2">
                      <Button
                        size="sm"
                        onClick={handleAddOverride}
                        disabled={!newOverride.providerId}
                        className="flex-1 h-8 text-[10px] font-bold uppercase"
                      >
                        Add
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowAddOverride(false)}
                        className="h-8 text-[10px] font-bold uppercase"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <CardContent className="p-0">
                {loadingOverrides ? (
                  <div className="p-12 flex justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                  </div>
                ) : overrides.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Provider</TableHead>
                        <TableHead>Sender ID</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overrides.map((override) => {
                        const provider = configuredProviders.find(
                          (p) => p.id === override.providerId,
                        );
                        return (
                          <TableRow key={override.id} className="group">
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Server className="w-3.5 h-3.5 text-muted-foreground" />
                                <span className="font-medium">
                                  {provider?.displayName || override.providerId}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-[10px]">
                              {override.senderId || (
                                <span className="italic opacity-50">
                                  Default
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  handleRemoveOverride(override.id)
                                }
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 flex flex-col items-center justify-center text-muted-foreground">
                    <Server className="w-8 h-8 opacity-20 mb-2" />
                    <p className="text-xs italic">
                      No specific provider overrides configured for this
                      profile.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
            <Users className="w-12 h-12 opacity-10 mb-4" />
            <p className="text-sm font-medium">
              Select a profile to view details
            </p>
          </div>
        )}
      </div>

      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive mb-2">
              <AlertTriangle className="w-5 h-5" />
              <DialogTitle>Confirm Deletion</DialogTitle>
            </div>
            <DialogDescription>
              Are you sure you want to delete the profile{" "}
              <span className="font-bold text-foreground">
                "{selectedProfile?.name}"
              </span>
              ? This action is permanent and will immediately revoke its API
              access.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowDeleteConfirm(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProfile}
              disabled={isDeleting}
              className="flex-1"
            >
              {isDeleting ? "Deleting..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddProfileModal} onOpenChange={setShowAddProfileModal}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary mb-2">
              <Plus className="w-5 h-5" />
              <DialogTitle>Create New Profile</DialogTitle>
            </div>
            <DialogDescription>
              Enter a name for your new API profile. You can configure routing
              and overrides later.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <label
              htmlFor="new-profile-name"
              className="text-[10px] font-bold text-muted-foreground uppercase mb-1 block"
            >
              Profile Name
            </label>
            <Input
              id="new-profile-name"
              autoFocus
              placeholder="e.g. Production API"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateProfile()}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowAddProfileModal(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateProfile}
              disabled={isCreating || !newProfileName.trim()}
              className="flex-1"
            >
              {isCreating ? (
                <RefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              {isCreating ? "Creating..." : "Create Profile"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
