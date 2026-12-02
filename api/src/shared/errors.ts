export type ErrorCode =
  | 'MALFORMED_JSON'
  | 'INVALID_CREDENTIALS'
  | 'TOKEN_EXPIRED'
  | 'UNAUTHORIZED'
  | 'ACCOUNT_DISABLED'
  | 'FORBIDDEN_ROLE'
  | 'NOT_TICKET_OWNER'
  | 'RESOURCE_NOT_FOUND'
  | 'USERNAME_ALREADY_EXISTS'
  | 'ACTIVE_TICKET_LIMIT_REACHED'
  | 'TICKET_ALREADY_TAKEN'
  | 'TICKET_NOT_PENDING'
  | 'TICKET_NOT_TAKEN'
  | 'MENTOR_WORKLOAD_LIMIT_REACHED'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_SERVER_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(400, code, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code: ErrorCode = 'UNAUTHORIZED', message = 'Authentication required') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(code: ErrorCode = 'FORBIDDEN_ROLE', message = 'Forbidden') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: Record<string, unknown>) {
    super(404, 'RESOURCE_NOT_FOUND', message, details);
  }
}

export class ConflictError extends AppError {
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(409, code, message, details);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(422, 'VALIDATION_ERROR', message, details);
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number, message = 'Too many login attempts. Please try again later.') {
    super(429, 'RATE_LIMIT_EXCEEDED', message, { retryAfterSeconds });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
