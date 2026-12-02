import ServerError from "../../error/server.error.js";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import type { HealthRepository } from "./health.repository.js";

export const makeHealthHandler = (repository: HealthRepository) => {
  return {
    healthHandler: async (_req: Request, res: Response) => {
      const result = await repository.healthCheck();
      if (!result.ok) {
        throw new ServerError("health check, database unreachable", {
          cause: result.error,
        });
      }
      return sendSuccess(
        res,
        { status: "ok" },
        "All systems are operational",
        200,
      );
    },
  };
};

export type HealthHandler = ReturnType<typeof makeHealthHandler>;
