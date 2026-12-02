# Custom providers

A vendor does not have to look like BulkSMSBd. One account is an account SID and an auth token. Another is a username, a password, and a route. Those fields stay in your class. sms-bridge routes, records the attempt, and calls a small port.

```ts
interface GatewaySendContext {
  recipient: string;
  body: string;
  senderId: string;
  metadata?: Record<string, unknown>;
}

interface IProviderGateway {
  readonly type: string;
  send(ctx: GatewaySendContext): Promise<SendResult>;
  checkBalance(): Promise<number>;
}
```

`SendResult` is `{ success, messageId?, error? }`. Parse the vendor response inside `send` and return that shape. Put per-message vendor fields in `metadata`. The bridge does not read them.

`send` on the library forwards `metadata`. In queued mode the same object rides on the BullMQ job and is delivered when the worker runs. `POST /v1/sms/send` does not accept `metadata`. See [HTTP API](./http-api.md).

## Register an instance

Construct the client with the vendor's own constructor and pass it as `gateway`. `apiKey` and `baseUrl` are not required for this entry.

```ts
import {
  SMSBridge,
  type GatewaySendContext,
  type IProviderGateway,
} from "sms-bridge";

class TwilioGateway implements IProviderGateway {
  readonly type = "twilio";

  constructor(
    private readonly account: {
      accountSid: string;
      authToken: string;
      from: string;
    },
  ) {}

  async send(ctx: GatewaySendContext) {
    // POST /2010-04-01/Accounts/{AccountSid}/Messages.json
    // Use this.account and ctx.metadata. ctx.senderId is the sender id
    // chosen for this provider.
    return { success: true, messageId: "SM123" };
  }

  async checkBalance() {
    return 0;
  }
}

const sms = new SMSBridge({
  providers: {
    twilio: {
      type: "twilio",
      senderIds: ["+15551212"],
      gateway: new TwilioGateway({
        accountSid: process.env.TWILIO_ACCOUNT_SID!,
        authToken: process.env.TWILIO_AUTH_TOKEN!,
        from: "+15551212",
      }),
    },
  },
  database: { type: "memory" },
});

await sms.init();

await sms.send({
  recipient: "01700000000",
  body: "Hello",
  metadata: { campaign: "otp" },
});
```

## Register with a factory

Use `config` when several accounts share one class. `config` is stored and passed through unchanged. The factory is keyed by **type** and called once per provider id, with `{ id, type, senderIds, config }`.

```ts
class OnnoRokomGateway implements IProviderGateway {
  readonly type = "onnorokom";

  constructor(
    private readonly account: { userName: string; userPassword: string },
  ) {}

  async send(ctx: GatewaySendContext) {
    // Build that vendor's query string from this.account and ctx.metadata.
    return { success: true, messageId: "ok-1" };
  }

  async checkBalance() {
    return 0;
  }
}

const sms = new SMSBridge({
  providers: {
    onnorokom: {
      type: "onnorokom",
      senderIds: ["BRAND"],
      config: {
        userName: process.env.OR_USER!,
        userPassword: process.env.OR_PASSWORD!,
      },
    },
  },
  gateways: {
    onnorokom: (entry) =>
      new OnnoRokomGateway(
        entry.config as { userName: string; userPassword: string },
      ),
  },
  database: { type: "memory" },
});
```

Resolution for each provider id:

1. `gateway` is set. That instance is used.
2. `gateways[type]` is set. The factory is called with the raw `config`.
3. The type is `bulksmsbd`, `greenweb`, or `sandbox`. The built-in factory runs. `bulksmsbd` and `greenweb` require `apiKey`. `baseUrl` defaults when omitted.
4. Anything else throws `Unknown provider type` during `init()`.

A factory for a built-in type replaces that built-in.

`routingHint` on `send()` selects a provider by id, name, or type when that provider is in the candidate list. `senderIds` supplies the sender id passed to `send` when the profile does not override it.

## Run your provider as a service

`bun run dev`, `bun run worker`, and the Docker image call `createContainer()` with no library config. They cannot see a class that exists only in your application.

Start the bridge in your process, call `startWorker()` when sends are queued, and expose whatever HTTP route should call `sms.send()`. Mount the dashboard with `createDashboard(sms)` if you want the UI. [Library](./library.md) shows both calls.

To make the vendor available on the stock server from `SMS_CONFIG` or `configs.yaml`, add it in this repository. The steps are in [Contributing](./contributing.md).

## Balance sync

`bun run pulse` asks each active built-in gateway for `checkBalance()` and writes the result to SQLite and Redis. It does not construct gateways registered only on an `SMSBridge` instance. Call `checkBalance()` on the instance you constructed when you need that vendor's balance.
