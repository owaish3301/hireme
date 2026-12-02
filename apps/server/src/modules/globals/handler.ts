import { errors } from "../../error/constants.js";
import AppError from "../../error/error.js";
import type { Response, Request, NextFunction } from "express";
import { sendError } from "../../utils/response.js";

type ClientHttpError = Error & { status: number; expose: true; type?: string };

// http-errors (used by body-parser) mark errors safe to show the client with
// `expose: true`; those are always 4xx
function isClientHttpError(err: unknown): err is ClientHttpError {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { status?: unknown; expose?: unknown };
  return (
    typeof e.status === "number" &&
    e.status >= 400 &&
    e.status < 500 &&
    e.expose === true
  );
}

export function NotFoundHandler(req: Request, res: Response) {
  return sendError(res, `route ${req.method} ${req.path} not found`, 404, {
    code: errors.NOT_FOUND,
  });
}

export function GlobalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  // our own 4xx errors: the message was written for the client
  if (err instanceof AppError && err.statusCode && err.statusCode < 500) {
    req.log.warn({ err }, "client error");
    return sendError(res, err.message, err.statusCode, {
      code: err.code ?? errors.BAD_REQUEST,
      ...(err.details !== undefined && { details: err.details }),
    });
  }

  // body-parser errors, e.g. malformed JSON (400) or body too large (413)
  if (isClientHttpError(err)) {
    req.log.warn({ err }, "bad request");
    const message =
      err.type === "entity.parse.failed" ? "malformed JSON body" : err.message;
    return sendError(res, message, err.status, { code: errors.BAD_REQUEST });
  }

  // everything else is a server error: log the real cause, never send it
  req.log.error({ err }, "server error");
  const status = err instanceof AppError ? (err.statusCode ?? 500) : 500;
  return sendError(res, "Internal server error.", status, {
    code: errors.INTERNAL_SERVER_ERROR,
  });
}
