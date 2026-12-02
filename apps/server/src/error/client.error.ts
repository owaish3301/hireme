import { errors } from "./constants.js";
import AppError from "./error.js";
import type z from "zod";

export class NotFoundError extends AppError {
  constructor(msg: string) {
    super(msg, {
      code: errors.NOT_FOUND,
      isOperational: true,
      statusCode: 404,
    });
  }
}

export type FieldError = { field: string; message: string };

export class ValidationError extends AppError {
  declare details: FieldError[];

  constructor(details: FieldError[], msg = "Invalid request body") {
    super(msg, {
      code: errors.INVALID_INPUT,
      isOperational: true,
      statusCode: 400,
      details,
    });
  }

  static fromZod(err: z.ZodError) {
    return new ValidationError(
      err.issues.map((issue) => ({
        field: issue.path.map(String).join(".") || "(root)",
        message: issue.message,
      })),
    );
  }
}
