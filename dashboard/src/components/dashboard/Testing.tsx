import {
  Activity,
  Code,
  Send,
  Smartphone,
  Terminal,
  Type,
  Users,
} from "lucide-react";
import { useState } from "react";
import type { Profile } from "@/api";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { useToast } from "@/hooks/use-toast";

interface TestingProps {
  profiles: Profile[];
  onRefresh: () => void;
}

export function Testing({ profiles, onRefresh }: TestingProps) {
  const { toast } = useToast();
  const [recipient, setRecipient] = useState("");
  const [body, setBody] = useState("");
  const [profileId, setProfileId] = useState(profiles[0]?.id || "");
  const [priority, setPriority] = useState("normal");
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!recipient || !body || !profileId) return;
    setSending(true);
    try {
      await API.testSend({ recipient, body, profileId, priority });
      toast({
        title: "Message queued",
        description: "Test SMS has been successfully sent to the queue.",
        variant: "success",
      });
      setRecipient("");
      setBody("");
      onRefresh();
    } catch (_err) {
      toast({
        title: "Send failed",
        description: "Failed to queue test message. Please check the logs.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight">Testing Lab</h2>
          <p className="text-xs text-muted-foreground italic">
            Validate your integration and test routing strategies in real-time.
          </p>
        </div>
        <div className="hidden md:flex items-center gap-4 text-[10px] font-bold uppercase text-muted-foreground tracking-widest">
          <span>
            Env: <span className="text-foreground">Development</span>
          </span>
          <div className="w-1 h-1 bg-border rounded-full" />
          <span>V1 API</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-8 items-start">
        {/* Left: Sender Controls (3/5 width) */}
        <div className="lg:col-span-3 space-y-6">
          <Card className="shadow-xl border-t-4 border-t-primary overflow-hidden">
            <CardHeader className="px-6 py-5 border-b border-border bg-muted/30 flex flex-row items-center gap-3 space-y-0">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Send className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base font-bold">
                  Sender Controls
                </CardTitle>
                <p className="text-[10px] text-muted-foreground uppercase font-medium">
                  Compose Test Message
                </p>
              </div>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="profile-select"
                    className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-2 tracking-widest"
                  >
                    <Users className="w-3 h-3" />
                    1. Select API Profile
                  </label>
                  <Select
                    value={profileId}
                    onValueChange={(val) => setProfileId(val)}
                  >
                    <SelectTrigger id="profile-select" className="w-full h-11">
                      <SelectValue placeholder="Select a profile..." />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}{" "}
                          <span className="text-[10px] text-muted-foreground ml-2">
                            ({p.id.slice(0, 8)})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label
                      htmlFor="recipient-input"
                      className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-2 tracking-widest"
                    >
                      <Smartphone className="w-3 h-3" />
                      2. Recipient
                    </label>
                    <Input
                      id="recipient-input"
                      placeholder="+8801700000000"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      className="font-mono h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="priority-select"
                      className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-2 tracking-widest"
                    >
                      <Activity className="w-3 h-3" />
                      Priority
                    </label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger id="priority-select" className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="message-body"
                    className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-2 tracking-widest"
                  >
                    <Type className="w-3 h-3" />
                    3. Message Body
                  </label>
                  <textarea
                    id="message-body"
                    placeholder="Type your test message here..."
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none transition-all duration-200 focus:border-primary/50"
                  />
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground px-1">
                    <span>Standard SMS (GSM-7)</span>
                    <span>{body.length} / 160 characters</span>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleSend}
                disabled={sending || !recipient || !body || !profileId}
                className="w-full h-12 text-sm font-bold uppercase tracking-[0.2em] shadow-lg shadow-primary/20 transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                {sending ? (
                  <Activity className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Send className="w-4 h-4 mr-2" />
                )}
                {sending ? "Processing Payload..." : "Dispatch Test Message"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right: API Reference (2/5 width) */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-lg bg-slate-950 text-slate-50 border-slate-800">
            <CardHeader className="px-6 py-4 border-b border-slate-800 flex flex-row items-center gap-3 space-y-0">
              <div className="p-2 bg-emerald-500/10 rounded-lg">
                <Terminal className="w-4 h-4 text-emerald-400" />
              </div>
              <CardTitle className="text-sm font-bold tracking-tight">
                API Implementation
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-500 tracking-widest">
                  <span>Endpoint</span>
                  <span className="text-emerald-500">POST</span>
                </div>
                <div className="p-3 bg-slate-900 rounded border border-slate-800 font-mono text-[11px] text-slate-300">
                  /api/v1/messages
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-500 tracking-widest">
                  <span>cURL Example</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[9px] text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  >
                    COPY
                  </Button>
                </div>
                <div className="relative group">
                  <pre className="p-4 bg-black rounded-lg font-mono text-[11px] text-emerald-400 leading-relaxed overflow-x-auto border border-slate-800">
                    curl -X POST http://smsbridge.local/v1/sms/send \<br />
                    &nbsp;&nbsp;-H "X-API-Key:{" "}
                    {profiles.find((p) => p.id === profileId)?.apiKey ||
                      "YOUR_API_KEY"}
                    " \<br />
                    &nbsp;&nbsp;-H "Content-Type: application/json" \<br />
                    &nbsp;&nbsp;-d '
                    {`{
  "recipient": "${recipient || "+8801..."}",
  "body": "${body || "Hello world"}",
  "priority": "${priority}"
}`}
                    '
                  </pre>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">
                    Response Schema
                  </h4>
                  <span className="text-[9px] font-mono text-emerald-500 opacity-60">
                    application/json
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3 bg-black rounded border border-slate-800">
                    <p className="text-[9px] text-emerald-500 uppercase font-bold mb-2 tracking-tighter">
                      202 Accepted (Success)
                    </p>
                    <pre className="font-mono text-[10px] text-slate-400">
                      {`{
  "messageId": "msg_8f3d...",
  "status": "queued"
}`}
                    </pre>
                  </div>

                  <div className="p-3 bg-black rounded border border-slate-800">
                    <p className="text-[9px] text-rose-500 uppercase font-bold mb-2 tracking-tighter">
                      401 Unauthorized (Error)
                    </p>
                    <pre className="font-mono text-[10px] text-slate-400">
                      {`{
  "error": "Invalid API Key",
  "code": "AUTH_ERROR"
}`}
                    </pre>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="p-5 bg-primary/5 rounded-xl border border-primary/10 flex items-start gap-4">
            <div className="p-2 bg-primary/10 rounded-full mt-1">
              <Code className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-primary mb-1">
                Developer SDKs
              </h5>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Need a specific client? We provide official SDKs for Node.js,
                Go, and Python. Check our{" "}
                <a
                  href="https://docs.example.com"
                  className="text-primary hover:underline"
                >
                  documentation portal
                </a>{" "}
                for more details.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
