import type {
  IProviderGateway,
  IProviderGatewayFactory,
} from "../../core/ports/services.js";
import { BulkSMSBdGateway } from "./bulk-sms-bd.gateway.js";
import { GreenWebGateway } from "./greenweb.gateway.js";

export class ProviderGatewayFactory implements IProviderGatewayFactory {
  create(
    type: string,
    baseUrl: string,
    apiKey: string,
    apiSecret?: string,
  ): IProviderGateway {
    switch (type) {
      case "bulksmsbd":
        return new BulkSMSBdGateway(baseUrl, apiKey, apiSecret || "");
      case "greenweb":
        return new GreenWebGateway(baseUrl, apiKey);
      default:
        throw new Error(`Unknown provider type: ${type}`);
    }
  }
}
