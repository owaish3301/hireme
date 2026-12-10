import type { ApiError, ApiSuccess } from "@repo/api/response";
import type { Response } from "express";

export function sendSuccess<T>(
  res: Response,
  data: T,
  message: string = "Success",
  statusCode: number = 200,
  meta?: Record<string, unknown>,
) {
  const response: ApiSuccess<T> = {
    message,
    data,
    success: true,
    meta,
  };
  return res.status(statusCode).json(response);
}

export function sendError(
  res: Response,
  message: string = "Something went wrong",
  statusCode: number = 500,
  error: { code: string; details?: unknown },
) {
  const response: ApiError = {
    message,
    success: false,
    data: null,
    meta: null,
    error,
  };
  return res.status(statusCode).json(response);
}
