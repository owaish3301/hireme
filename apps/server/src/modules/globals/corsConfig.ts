import type { Config } from "../../config/env.js";

export const makeCorsOption = (CORS_ORIGIN: Config["CORS_ORIGIN"]) => {
  return {
    origin: CORS_ORIGIN,
    credentials: true,
  };
};
