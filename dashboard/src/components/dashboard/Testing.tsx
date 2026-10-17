import { Check, Copy, Loader2, Send, Terminal } from "lucide-react";
import { useState } from "react";
import type { Profile } from "@/api";
import * as API from "@/api";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/layout/PageHeader";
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
  const [copied, setCopied] = useState(false);

  const apiKey =
    profiles.find((p) => p.id === profileId)?.apiKey || "YOUR_API_KEY";

  const curlSnippet = [
    `curl -X POST ${window.location.origin}/v1/sms/send \\`,
    `  -H "X-API-Key: ${apiKey}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{`,
    `    "recipient": "${recipient || "+8801700000000"}",`,
    `    "body": "${body || "Hello world"}",`,
    `    "priority": "${priority}"`,
    `  }'`,
  ].join("\n");

  const handleCopy = () => {
    navigator.clipboard.writeText(curlSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSend = async () => {
    if (!recipient || !body || !profileId) return;
    setSending(true);
    try {
      await API.testSend({ recipient, body, profileId, priority });
      toast({
        title: "Message queued",
        description: "Test SMS has been submitted to the gateway.",
        variant: "success",
      });
      setRecipient("");
      setBody("");
      onRefresh();
    } catch (_err) {
      toast({
        title: "Send failed",
        description: "Failed to submit test message. Check the server logs.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <PageHeader
        title="Testing"
        description="Send a test message and inspect the equivalent API call."
      />

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        <Card className="xl:col-span-3">
          <CardHeader className="px-5 py-4 border-b border-border">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Send className="w-4 h-4 text-primary" />
              Compose test message
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-select"
                className="text-xs font-medium text-muted-foreground"
              >
                API profile
              </label>
              <Select value={profileId} onValueChange={setProfileId}>
                <SelectTrigger id="profile-select" className="w-full h-10">
                  <SelectValue placeholder="Select a profile…" />
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}{" "}
                      <span className="text-xs text-muted-foreground ml-2">
                        ({p.id.slice(0, 8)})
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="recipient-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Recipient
                </label>
                <Input
                  id="recipient-input"
                  placeholder="+8801700000000"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="font-mono h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="priority-select"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Priority
                </label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger id="priority-select" className="h-10">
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

            <div className="space-y-1.5">
              <label
                htmlFor="message-body"
                className="text-xs font-medium text-muted-foreground"
              >
                Message body
              </label>
              <textarea
                id="message-body"
                placeholder="Type your test message here…"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="flex min-h-[110px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>Standard SMS (GSM-7)</span>
                <span className="tabular-nums">{body.length} / 160</span>
              </div>
            </div>

            <Button
              onClick={handleSend}
              disabled={sending || !recipient || !body || !profileId}
              className="w-full h-10"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              {sending ? "Sending…" : "Send test message"}
            </Button>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="px-5 py-4 border-b border-border flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Terminal className="w-4 h-4 text-muted-foreground" />
              Equivalent API call
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-7 gap-1.5 text-xs"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-success" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </CardHeader>
          <CardContent className="p-5 space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Endpoint</span>
                <span className="font-mono text-success">POST</span>
              </div>
              <div className="p-2.5 bg-muted rounded-md font-mono text-xs">
                /v1/sms/send
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                cURL
              </span>
              <pre className="p-3 bg-muted rounded-md font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre">
                {curlSnippet}
              </pre>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">
                Responses
              </span>
              <div className="p-3 bg-muted rounded-md space-y-1">
                <p className="text-xs font-medium text-success">202 Accepted</p>
                <pre className="font-mono text-xs text-muted-foreground">
                  {`{ "messageId": "msg_8f3d…", "status": "queued" }`}
                </pre>
              </div>
              <div className="p-3 bg-muted rounded-md space-y-1">
                <p className="text-xs font-medium text-destructive">
                  401 Unauthorized
                </p>
                <pre className="font-mono text-xs text-muted-foreground">
                  {`{ "error": "Invalid API Key", "code": "AUTH_ERROR" }`}
                </pre>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
