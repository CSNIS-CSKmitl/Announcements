export interface ErrorInfo {
  message: string;
  code?: string;
  requestId?: string;
  details?: unknown;
}

const DEFAULT_FALLBACK = "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "[object Object]") return undefined;
  return trimmed;
}

/**
 * Extracts structured error details from standardized `{ error: { code, message, requestId, details } }`,
 * legacy `{ error: string }`, `{ message: string }`, string, or `Error` payloads.
 * Never returns `"[object Object]"`.
 */
export function extractErrorInfo(
  payload: unknown,
  fallback: string = DEFAULT_FALLBACK,
): ErrorInfo {
  const safeFallback = nonEmptyString(fallback) ?? DEFAULT_FALLBACK;

  if (payload === null || payload === undefined) {
    return { message: safeFallback };
  }

  if (typeof payload === "string") {
    return { message: nonEmptyString(payload) ?? safeFallback };
  }

  if (payload instanceof Error) {
    const errRecord = payload as Error & {
      code?: unknown;
      requestId?: unknown;
      details?: unknown;
    };
    const code = nonEmptyString(errRecord.code);
    const requestId = nonEmptyString(errRecord.requestId);
    return {
      message: nonEmptyString(payload.message) ?? safeFallback,
      ...(code ? { code } : {}),
      ...(requestId ? { requestId } : {}),
      ...(errRecord.details !== undefined ? { details: errRecord.details } : {}),
    };
  }

  if (typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const nestedError = record.error;

    if (nestedError && typeof nestedError === "object") {
      const errObj = nestedError as Record<string, unknown>;
      const message =
        nonEmptyString(errObj.message) ??
        nonEmptyString(record.message) ??
        safeFallback;
      const code = nonEmptyString(errObj.code) ?? nonEmptyString(record.code);
      const requestId =
        nonEmptyString(errObj.requestId) ?? nonEmptyString(record.requestId);
      const details =
        errObj.details !== undefined ? errObj.details : record.details;

      return {
        message,
        ...(code ? { code } : {}),
        ...(requestId ? { requestId } : {}),
        ...(details !== undefined ? { details } : {}),
      };
    }

    const message =
      nonEmptyString(nestedError) ??
      nonEmptyString(record.message) ??
      nonEmptyString(record.detail) ??
      safeFallback;
    const code = nonEmptyString(record.code);
    const requestId = nonEmptyString(record.requestId);
    const details = record.details;

    return {
      message,
      ...(code ? { code } : {}),
      ...(requestId ? { requestId } : {}),
      ...(details !== undefined ? { details } : {}),
    };
  }

  return { message: safeFallback };
}

/**
 * Extracts a safe, user-displayable error message from any API or action payload.
 */
export function extractErrorMessage(
  payload: unknown,
  fallback: string = DEFAULT_FALLBACK,
): string {
  return extractErrorInfo(payload, fallback).message;
}
