import { json, isHttpError } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import type { HandleServerError } from "@sveltejs/kit/hooks";
import { randomUUID } from "node:crypto";

const DEFAULT_SERVICE = "announcements";

export interface AppErrorOptions {
  status?: number;
  details?: unknown;
  cause?: unknown;
  expose?: boolean;
}

/**
 * Application error carrying an HTTP status, machine-readable error code,
 * optional safe details, and exposure policy.
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(code: string, message: string, options: AppErrorOptions = {}) {
    super(
      message,
      options.cause !== undefined ? { cause: options.cause } : undefined,
    );
    this.name = "AppError";
    this.code = code;
    this.status = options.status ?? 500;
    this.details = options.details;
    this.expose = options.expose ?? this.status < 500;
  }
}

/**
 * Generates a unique request correlation ID prefixed with `req_`.
 */
export function generateRequestId(): string {
  return `req_${randomUUID()}`;
}

export interface LogErrorContext {
  service?: string;
  level?: "error" | "warn";
  requestId?: string;
  code?: string;
  status?: number;
  method?: string;
  path?: string;
  cause?: unknown;
  details?: unknown;
  event?: Pick<RequestEvent, "locals" | "request" | "url">;
}

function serializeCause(
  cause: unknown,
): Record<string, unknown> | string | undefined {
  if (cause === undefined || cause === null) return undefined;
  if (cause instanceof Error) {
    const errRecord = cause as Error & { status?: unknown; code?: unknown };
    return {
      name: cause.name,
      message: cause.message,
      ...(errRecord.status !== undefined ? { status: errRecord.status } : {}),
      ...(errRecord.code !== undefined ? { code: errRecord.code } : {}),
      ...(cause.stack ? { stack: cause.stack } : {}),
      ...(cause.cause !== undefined
        ? { cause: serializeCause(cause.cause) }
        : {}),
    };
  }
  if (typeof cause === "object") {
    try {
      return JSON.parse(JSON.stringify(cause)) as Record<string, unknown>;
    } catch {
      return String(cause);
    }
  }
  return String(cause);
}

/**
 * Emits a structured JSON log record for server-side errors and warnings.
 */
export function logError(
  message: string,
  context: LogErrorContext = {},
): void {
  const {
    service = DEFAULT_SERVICE,
    level = "error",
    event,
    cause,
    details,
  } = context;

  const requestId = context.requestId ?? event?.locals?.requestId;
  const method = context.method ?? event?.request?.method;
  const path = context.path ?? event?.url?.pathname;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service,
    ...(requestId ? { requestId } : {}),
    ...(context.code ? { code: context.code } : {}),
    ...(context.status !== undefined ? { status: context.status } : {}),
    ...(method ? { method } : {}),
    ...(path ? { path } : {}),
    message,
    ...(details !== undefined ? { details } : {}),
    ...(cause !== undefined ? { cause: serializeCause(cause) } : {}),
  };

  if (level === "warn") {
    console.warn(JSON.stringify(entry));
  } else {
    console.error(JSON.stringify(entry));
  }
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 429:
      return "RATE_LIMITED";
    case 502:
      return "BAD_GATEWAY";
    case 503:
      return "SERVICE_UNAVAILABLE";
    default:
      return status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR";
  }
}

export interface JsonErrorResponseOptions {
  status?: number;
  code?: string;
  message?: string;
  requestId?: string;
  details?: unknown;
  cause?: unknown;
  headers?: HeadersInit;
  event?: Pick<RequestEvent, "locals" | "request" | "url">;
  service?: string;
  log?: boolean;
}

/**
 * Builds a standardized JSON error response:
 * `{ error: { code, message, requestId, ...(details ? { details } : {}) } }`
 * and attaches the `x-request-id` response header.
 */
export function jsonErrorResponse(options: JsonErrorResponseOptions): Response {
  const cause = options.cause;
  const appError = cause instanceof AppError ? cause : undefined;

  const status = options.status ?? appError?.status ?? 500;
  const code = options.code ?? appError?.code ?? defaultCodeForStatus(status);
  const requestId =
    options.requestId ?? options.event?.locals?.requestId ?? generateRequestId();
  const details = options.details ?? appError?.details;
  const message =
    options.message ??
    (appError && appError.expose
      ? appError.message
      : status >= 500
        ? "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง"
        : "คำขอไม่ถูกต้อง");

  const shouldLog = options.log ?? (status >= 500 || cause !== undefined);
  if (shouldLog) {
    logError(message, {
      service: options.service ?? DEFAULT_SERVICE,
      level: status >= 500 ? "error" : "warn",
      requestId,
      code,
      status,
      cause,
      details,
      event: options.event,
    });
  }

  const headers = new Headers(options.headers);
  headers.set("x-request-id", requestId);

  return json(
    {
      error: {
        code,
        message,
        requestId,
        ...(details ? { details } : {}),
      },
    },
    { status, headers },
  );
}

/**
 * Creates a SvelteKit `handleError` hook that logs structured errors and returns
 * a user-safe `App.Error` object containing `message`, `code`, and `requestId`.
 */
export function createHandleError(
  service: string = DEFAULT_SERVICE,
): HandleServerError {
  return ({ error, event, kind }) => {
    const requestId = event.locals.requestId ?? generateRequestId();
    event.locals.requestId = requestId;

    const status =
      error instanceof AppError
        ? error.status
        : isHttpError(error)
          ? error.status
          : kind === "framework" || kind === "validation"
            ? error.status
            : typeof (error as { status?: unknown })?.status === "number"
              ? Number((error as { status: number }).status)
              : 500;
    const message =
      kind === "framework" || kind === "validation" || kind === "app"
        ? error.message
        : error instanceof Error
          ? error.message
          : "";

    let code = defaultCodeForStatus(status);
    let userMessage =
      status >= 500
        ? "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง"
        : message || "คำขอไม่ถูกต้อง";

    if (error instanceof AppError) {
      code = error.code;
      userMessage = error.expose
        ? error.message
        : "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง";
    } else if (isHttpError(error)) {
      const body = error.body as
        | { code?: unknown; message?: unknown }
        | undefined;
      if (body && typeof body.code === "string" && body.code) {
        code = body.code;
      }
      if (body && typeof body.message === "string" && body.message) {
        userMessage = body.message;
      }
    } else if (status === 404) {
      code = "NOT_FOUND";
      userMessage = "ไม่พบหน้าที่ต้องการ";
    } else if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "string"
    ) {
      code = (error as { code: string }).code;
    }

    logError(userMessage, {
      service,
      level: status >= 500 ? "error" : "warn",
      requestId,
      code,
      status,
      cause: error,
      event,
    });

    return {
      message: userMessage,
      code,
      requestId,
    };
  };
}
