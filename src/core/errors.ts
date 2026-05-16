export class GatewayError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
  ) {
    super(message);
    this.name = "GatewayError";
  }
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly providerType: string,
    public readonly isRetryable: boolean = false,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export class RoutingError extends GatewayError {
  constructor(message: string, code: string = "ROUTING_ERROR") {
    super(message, code, 400);
    this.name = "RoutingError";
  }
}

export class AuthError extends GatewayError {
  constructor(message: string = "Unauthorized") {
    super(message, "UNAUTHORIZED", 401);
    this.name = "AuthError";
  }
}
