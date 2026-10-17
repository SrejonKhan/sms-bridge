import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import type {
  Message,
  Profile,
  ProviderConfig,
  QueueStatus,
  Stats,
} from "./api";
import * as API from "./api";
import { Messages } from "./components/dashboard/Messages";
import { Overview } from "./components/dashboard/Overview";
import { Profiles } from "./components/dashboard/Profiles";
import { Providers } from "./components/dashboard/Providers";
import { Queue } from "./components/dashboard/Queue";
import { Sandbox } from "./components/dashboard/Sandbox";
import { Testing } from "./components/dashboard/Testing";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { Toaster } from "./components/ui/Toaster";

const App: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [configuredProviders, setConfiguredProviders] = useState<
    ProviderConfig[]
  >([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        API.getStats(),
        API.getMessages(500),
        API.getConfiguredProviders(),
        API.getProfiles(),
        API.getQueueStatus(),
      ]);

      if (results[0].status === "fulfilled") setStats(results[0].value);
      if (results[1].status === "fulfilled") setMessages(results[1].value);
      if (results[2].status === "fulfilled")
        setConfiguredProviders(results[2].value);
      if (results[3].status === "fulfilled") setProfiles(results[3].value);
      if (results[4].status === "fulfilled") setQueueStatus(results[4].value);

      setConnected(results.some((res) => res.status === "fulfilled"));

      results.forEach((res, i) => {
        if (res.status === "rejected") {
          console.error(`API ${i} failed:`, res.reason);
        }
      });
    } catch (err) {
      console.error("Fetch data error:", err);
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
          <span className="text-sm text-muted-foreground">
            Loading dashboard…
          </span>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout connected={connected}>
      <Routes>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route
          path="/overview"
          element={
            <Overview
              stats={stats}
              queueStatus={queueStatus}
              messages={messages}
            />
          }
        />
        <Route
          path="/providers"
          element={
            <Providers providers={configuredProviders} onRefresh={fetchData} />
          }
        />
        <Route path="/messages" element={<Messages messages={messages} />} />
        <Route path="/queue" element={<Queue queueStatus={queueStatus} />} />
        <Route
          path="/profiles"
          element={
            <Profiles
              profiles={profiles}
              configuredProviders={configuredProviders}
              onRefresh={fetchData}
            />
          }
        />
        <Route
          path="/testing"
          element={<Testing profiles={profiles} onRefresh={fetchData} />}
        />
        <Route path="/sandbox" element={<Sandbox />} />
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Routes>
      <Toaster />
    </DashboardLayout>
  );
};

export default App;
