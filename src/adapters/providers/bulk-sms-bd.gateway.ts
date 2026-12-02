import ky, { HTTPError } from "ky";
import type { SendResult } from "../../core/domain/models.js";
import { ProviderError } from "../../core/errors.js";
import type {
  GatewaySendContext,
  IProviderGateway,
} from "../../core/ports/services.js";

const ERROR_CODES: Record<string, string> = {
  "202": "SMS Submitted Successfully",
  "1001": "Invalid Number",
  "1002": "sender id not correct/sender id is disabled",
  "1003": "Please Required all fields/Contact Your System Administrator",
  "1005": "Internal Error",
  "1006": "Balance Validity Not Available",
  "1007": "Balance Insufficient",
  "1011": "User Id not found",
  "1012": "Masking SMS must be sent in Bengali",
  "1013": "Sender Id has not found Gateway by api key",
  "1014": "Sender Type Name not found using this sender by api key",
  "1015": "Sender Id has not found Any Valid Gateway by api key",
  "1016": "Sender Type Name Active Price Info not found by this sender id",
  "1017": "Sender Type Name Price Info not found by this sender id",
  "1018": "The Owner of this (username) Account is disabled",
  "1019": "The (sender type name) Price of this (username) Account is disabled",
  "1020": "The parent of this account is not found.",
  "1021":
    "The parent active (sender type name) price of this account is not found.",
  "1031": "Your Account Not Verified, Please Contact Administrator.",
  "1032": "ip Not whitelisted",
};

export class BulkSMSBdGateway implements IProviderGateway {
  readonly type = "bulksmsbd";

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    _apiSecret?: string,
  ) {}

  async send(ctx: GatewaySendContext): Promise<SendResult> {
    const { recipient, body, senderId } = ctx;
    const url = `${this.baseUrl.replace(/\/$/, "")}/smsapi`;

    const params = new URLSearchParams();
    params.append("api_key", this.apiKey);
    params.append("senderid", senderId);
    params.append("number", recipient);
    params.append("message", body);

    try {
      const response = await ky.post(url, {
        body: params,
        throwHttpErrors: true,
      });

      const text = await response.text();
      const trimmedText = text.trim();

      try {
        const data = JSON.parse(trimmedText);
        if (data.response_code === 202 || data.code === 202) {
          return {
            success: true,
            messageId: data.message_id?.toString() || undefined,
          };
        }
      } catch (_e) {
        // Fallback for non-JSON responses
        if (trimmedText === "202") {
          return {
            success: true,
            messageId: undefined,
          };
        }
      }

      const errorMessage =
        ERROR_CODES[trimmedText] || `Gateway rejected: ${text}`;
      const isRetryable = trimmedText === "1005";

      throw new ProviderError(errorMessage, this.type, isRetryable);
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

  async checkBalance(): Promise<number> {
    const url = `${this.baseUrl.replace(/\/$/, "")}/getBalanceApi`;
    const params = new URLSearchParams();
    params.append("api_key", this.apiKey);

    try {
      const text = await ky
        .post(url, {
          body: params,
        })
        .text();

      const trimmedText = text.trim();

      try {
        const data = JSON.parse(trimmedText);
        if (data.response_code === 202) {
          return Number(data.balance) || 0;
        }
        throw new ProviderError(
          `Balance check failed: ${ERROR_CODES[data.response_code] || text}`,
          this.type,
          false,
        );
      } catch (e) {
        if (e instanceof ProviderError) throw e;
        // Fallback for non-JSON or weird responses
        const match = trimmedText.match(/(\d+(?:\.\d+)?)/);
        return match ? parseFloat(match[1]) : 0;
      }
    } catch (err) {
      if (err instanceof ProviderError) throw err;

      if (err instanceof HTTPError) {
        const text = await err.response.text();
        throw new ProviderError(
          `Balance check failed: ${text}`,
          this.type,
          true,
        );
      }

      throw new ProviderError(
        err instanceof Error ? err.message : "Balance check network error",
        this.type,
        true,
      );
    }
  }
}
