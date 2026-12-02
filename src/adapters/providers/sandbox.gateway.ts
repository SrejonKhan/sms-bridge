import type { SendResult } from "../../core/domain/models.js";
import type {
  GatewaySendContext,
  IProviderGateway,
} from "../../core/ports/services.js";

/**
 * Sandbox Gateway Implementation
 * Mocks the SMS sending process for testing purposes.
 */
export class SandboxGateway implements IProviderGateway {
  readonly type = "sandbox";

  async send(ctx: GatewaySendContext): Promise<SendResult> {
    const { recipient, body, senderId } = ctx;
    // Simulate network latency
    await new Promise((resolve) => setTimeout(resolve, 300));

    console.log(`[Sandbox] Message to ${recipient} via ${senderId}: ${body}`);

    return {
      success: true,
      messageId: `sbx-${Math.random().toString(36).substring(2, 11)}`,
    };
  }

  async checkBalance(): Promise<number> {
    return 100000; // Unlimited balance for sandbox
  }
}
