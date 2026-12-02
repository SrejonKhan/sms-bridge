import ky, { HTTPError } from "ky";
import type { SendResult } from "../../core/domain/models.js";
import { ProviderError } from "../../core/errors.js";
import type {
  GatewaySendContext,
  IProviderGateway,
} from "../../core/ports/services.js";

/**
 * GreenWeb SMS Gateway Implementation
 * Supports JSON API for sending, balance checks, and account stats.
 * URL: http://api.greenweb.com.bd/g_api.php
 */
export class GreenWebGateway implements IProviderGateway {
  readonly type = "greenweb";

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  /**
   * Sends an SMS using GreenWeb's JSON POST API.
   */
  async send(ctx: GatewaySendContext): Promise<SendResult> {
    const { recipient, body, senderId } = ctx;
    // The API endpoint for JSON interactions
    const url = `${this.baseUrl.replace(/\/$/, "")}/g_api.php?json`;

    const payload = {
      token: this.apiKey,
      smsdata: [
        {
          to: recipient,
          message: body,
          from: senderId || undefined, // Some masks require the 'from' parameter
        },
      ],
    };

    try {
      const response = await ky.post(url.toString(), {
        json: payload,
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 30000,
        throwHttpErrors: true,
      });

      const data = (await response.json()) as unknown;

      // Response can be an array (for each recipient) or a single object/string
      const result = Array.isArray(data)
        ? (data[0] as Record<string, unknown> | string)
        : (data as Record<string, unknown> | string);

      // Check for success markers: "SENT", "OK", "SUCCESS", or code 202
      // We also check if the response is a string containing success markers
      let isSuccess = false;
      if (typeof result === "object" && result !== null) {
        const resObj = result as Record<string, unknown>;
        isSuccess =
          resObj.status === "SENT" ||
          resObj.status === "OK" ||
          resObj.status === "SUCCESS" ||
          resObj.response_code === "202" ||
          resObj.code === "202";
      } else if (typeof result === "string") {
        isSuccess = result.includes("SMS SEND") || result.includes("OK");
      }

      if (isSuccess) {
        let messageId: string | undefined;
        if (typeof result === "object" && result !== null) {
          const resObj = result as Record<string, unknown>;
          messageId = (resObj.message_id || resObj.msgid)?.toString();
        }
        return {
          success: true,
          messageId:
            messageId || (typeof result === "string" ? result : undefined),
        };
      }

      // Handle specific error messages
      let errorMsg: string | undefined;
      if (typeof result === "object" && result !== null) {
        const resObj = result as Record<string, unknown>;
        errorMsg = (resObj.status || resObj.error || resObj.message) as
          | string
          | undefined;
      }
      if (!errorMsg) {
        errorMsg = typeof result === "string" ? result : JSON.stringify(data);
      }
      throw new ProviderError(
        `Gateway rejected: ${errorMsg}`,
        this.type,
        false,
      );
    } catch (err) {
      if (err instanceof ProviderError) throw err;

      if (err instanceof HTTPError) {
        const text = await err.response.text();
        throw new ProviderError(
          `HTTP ${err.response.status}: ${text}`,
          this.type,
          err.response.status >= 500 || err.response.status === 429,
        );
      }

      throw new ProviderError(
        err instanceof Error ? err.message : "Network error",
        this.type,
        true,
      );
    }
  }

  /**
   * Retrieves account balance in BDT using JSON format.
   */
  async checkBalance(): Promise<number> {
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/g_api.php`);
    url.searchParams.set("token", this.apiKey);
    url.searchParams.set("balance", "");
    url.searchParams.set("json", "");

    try {
      const data = (await ky.get(url.toString()).json()) as unknown;
      const result = Array.isArray(data)
        ? (data[0] as Record<string, unknown> | string)
        : (data as Record<string, unknown> | string);

      if (
        typeof result === "object" &&
        result !== null &&
        "balance" in result &&
        result.balance !== undefined
      ) {
        return parseFloat(String(result.balance));
      }

      // Fallback for different JSON structures
      if (typeof result === "string" && !Number.isNaN(parseFloat(result))) {
        return parseFloat(result);
      }

      throw new Error("Invalid balance response format");
    } catch (err) {
      // Robust fallback to plain text API
      try {
        const textUrl = new URL(`${this.baseUrl.replace(/\/$/, "")}/g_api.php`);
        textUrl.searchParams.set("token", this.apiKey);
        textUrl.searchParams.set("balance", "");

        const text = await ky.get(textUrl.toString()).text();
        const match = text.match(/(\d+(?:\.\d+)?)/);
        return match ? parseFloat(match[1]) : 0;
      } catch (_innerErr) {
        throw new ProviderError(
          err instanceof Error ? err.message : "Balance check failed",
          this.type,
          true,
        );
      }
    }
  }

  /**
   * Fetches comprehensive account statistics.
   * Includes balance, expiry, rate, and usage stats.
   */
  async getFullStats() {
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/g_api.php`);
    url.searchParams.set("token", this.apiKey);
    url.searchParams.set("balance", "");
    url.searchParams.set("expiry", "");
    url.searchParams.set("rate", "");
    url.searchParams.set("tokensms", "");
    url.searchParams.set("totalsms", "");
    url.searchParams.set("monthlysms", "");
    url.searchParams.set("tokenmonthlysms", "");
    url.searchParams.set("json", "");

    try {
      return await ky.get(url.toString()).json();
    } catch (_err) {
      throw new ProviderError("Failed to fetch account stats", this.type, true);
    }
  }

  /**
   * Fetches stats for a specific month (m-Y format, e.g., 05-2026).
   */
  async getMonthlyStats(month: string) {
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/g_api.php`);
    url.searchParams.set("token", this.apiKey);
    url.searchParams.set("monthlysms", month);
    url.searchParams.set("json", "");

    try {
      return await ky.get(url.toString()).json();
    } catch (_err) {
      throw new ProviderError(
        `Failed to fetch stats for ${month}`,
        this.type,
        true,
      );
    }
  }
}
