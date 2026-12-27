import dotenv from "dotenv";
dotenv.config();

import z from "zod";
import { ConfigError } from "../error/config.error.js";

const required = (name: string) =>
  z.string({ error: `missing ${name}` }).min(1, { error: `missing ${name}` });

const url = (name: string) =>
  required(name).transform((u) => (u.endsWith("/") ? u.slice(0, -1) : u));

const envSchema = z
  .object({
    PORT: required("PORT").pipe(
      z.coerce
        .number<string>()
        .int({ error: "invalid port number" })
        .min(1, { error: "invalid port number" })
        .max(65535, { error: "invalid port number" }),
    ),
    DATABASE_URL: required("DATABASE_URL"),
    NODE_ENV: z
      .string()
      .optional()
      .transform((raw): "production" | "development" | "test" => {
        if (raw === "production" || raw === "test") {
          return raw;
        }
        if (raw !== "development") {
          console.warn(
            `unknown NODE_ENV "${raw ?? "unset"}", falling back to development`,
          );
        }
        console.warn("Development environment");
        return "development";
      }),
    CORS_ORIGIN: z.string().optional(),
    GOOGLE_CLIENT_ID: required("GOOGLE_CLIENT_ID"),
    GOOGLE_CLIENT_SECRET: required("GOOGLE_CLIENT_SECRET"),
    BASE_API_URL: url("BASE_API_URL"),
    FRONTEND_URL: url("FRONTEND_URL"),
    // HS256 needs a key at least as long as its 256-bit output to be safe
    JWT_SECRET: required("JWT_SECRET").refine(
      (s) => Buffer.byteLength(s, "utf8") >= 32,
      { error: "JWT_SECRET must be at least 32 bytes" },
    ),
    TOKEN_ENCRYPTION_KEY: required("TOKEN_ENCRYPTION_KEY").refine(
      (s) => Buffer.from(s, "base64").length === 32,
      { error: "TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key" },
    ),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.CORS_ORIGIN) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message: "CORS_ORIGIN must be explicitly defined in production",
      });
    }
  })
  .transform((env) => ({
    PORT: env.PORT,
    DSN: env.DATABASE_URL,
    NODE_ENV: env.NODE_ENV,
    CORS_ORIGIN: (env.CORS_ORIGIN || "http://localhost:5173")
      .split(",")
      .map((item) => item.trim()),
    GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET,
    BASE_API_URL: env.BASE_API_URL,
    FRONTEND_URL: env.FRONTEND_URL,
    JWT_SECRET: env.JWT_SECRET,
    TOKEN_ENCRYPTION_KEY: env.TOKEN_ENCRYPTION_KEY,
  }));

function loadConfig() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new ConfigError(result.error.issues.map((i) => i.message).join("; "));
  }
  return result.data;
}

function loadConfigOrExit(): ReturnType<typeof loadConfig> {
  try {
    return loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(`[config] ${err.message}. check your .env file`);
      process.exit(1);
    }
    throw err;
  }
}

export const config = loadConfigOrExit();
export type Config = typeof config;
