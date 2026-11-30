export interface ErrorResponse {
  message: string;
  code: string;
  details?: unknown;
}

export abstract class AppError extends Error {
  public abstract readonly statusCode: number;
  public abstract readonly errorCode: string;
  public readonly isOperational: boolean = true;

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, this.constructor);
  }

  public formatError(): ErrorResponse {
    return {
      message: this.message,
      code: this.errorCode
    };
  }
}

export class NotFoundError extends AppError {
  public readonly statusCode: number = 404;
  public readonly errorCode: string = "NOT_FOUND";
  constructor(message: string = "Resource not found") {
    super(message);
  }
}

export class UnauthorizedError extends AppError {
  public readonly statusCode: number = 401;
  public readonly errorCode: string = "UNAUTHORIZED";
  constructor(message: string = "Unauthorized") {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  public readonly statusCode: number = 403;
  public readonly errorCode: string = "FORBIDDEN";
  constructor(message: string = "Forbidden") {
    super(message);
  }
}

export class BadRequestError extends AppError {
  public readonly statusCode: number = 400;
  public readonly errorCode: string = "BAD_REQUEST";
  constructor(message: string = "Bad request", public readonly details?: unknown) {
    super(message);
  }

  public override formatError(): ErrorResponse {
    return {
      message: this.message,
      code: this.errorCode,
      ...(this.details ? { details: this.details } : {})
    };
  }
}

export class ConflictError extends AppError {
  public readonly statusCode: number = 409;
  public readonly errorCode: string = "CONFLICT";
  constructor(message: string = "Conflict occurred") {
    super(message);
  }
}
