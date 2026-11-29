import { errors } from "./constants.js";
import AppError from "./error.js";

export default class ServerError extends AppError {
  constructor(msg: string, opts?: { cause?: unknown }) {
    super(msg, {
      code: errors.INTERNAL_SERVER_ERROR,
      statusCode: 500,
      isOperational: false,
    });
    if (opts?.cause !== undefined) this.cause = opts.cause;
  }
}
