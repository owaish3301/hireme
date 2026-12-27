import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { describe, expect, it, vi } from "vitest";
import { UnauthenticatedError } from "../../error/auth.error.js";
import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
} from "../../modules/auth/auth.constant.js";
import { makeAuthMiddleware } from "../../modules/auth/auth.middleware.js";

const JWT_SECRET = "test-jwt-secret-that-is-at-least-32-bytes-long";
const { requireAuth } = makeAuthMiddleware({ JWT_SECRET });

const makeReq = (authorization?: string): Request =>
  ({ headers: authorization === undefined ? {} : { authorization } }) as Request;

const res = {} as Response;

const signToken = (
  payload: string | object,
  secret: string = JWT_SECRET,
  options: jwt.SignOptions = {},
) => {
  if (typeof payload === "string") {
    return jwt.sign(payload, secret, { algorithm: JWT_ALGORITHM, ...options });
  }
  return jwt.sign(payload, secret, {
    algorithm: JWT_ALGORITHM,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: 60,
    ...options,
  });
};

const makeNext = () => vi.fn();

describe("auth middleware requireAuth", () => {
  it("rejects when Authorization header is missing", () => {
    const next = makeNext();
    expect(() => requireAuth(makeReq(), res, next as NextFunction)).toThrow(
      UnauthenticatedError,
    );
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["Basic some-token"],
    ["bearer valid-format-lowercase"],
    ["Bearer"],
    ["Bearer "],
    ["only-a-token"],
  ])("rejects invalid Authorization header %j", (header) => {
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(header), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a malformed JWT", () => {
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq("Bearer not-a-jwt"), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT signed with the wrong secret", () => {
    const token = signToken(
      { sub: "user-1" },
      "another-secret-that-is-also-at-least-32-bytes",
    );
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an expired JWT", () => {
    const token = signToken({ sub: "user-1" }, JWT_SECRET, { expiresIn: -10 });
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT signed with an unexpected algorithm", () => {
    const token = signToken({ sub: "user-1" }, JWT_SECRET, {
      algorithm: "HS384",
    });
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with the wrong issuer", () => {
    const token = signToken({ sub: "user-1" }, JWT_SECRET, {
      issuer: "other-api",
    });
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with the wrong audience", () => {
    const token = signToken({ sub: "user-1" }, JWT_SECRET, {
      audience: "other-client",
    });
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with a string payload", () => {
    const token = signToken("user-1");
    const next = makeNext();
    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ sub: 123 }], [{ sub: null }]])(
    "rejects a JWT missing a string sub claim: %j",
    (payload) => {
      const token = signToken(payload);
      const next = makeNext();
      expect(() =>
        requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
      ).toThrow(UnauthenticatedError);
      expect(next).not.toHaveBeenCalled();
    },
  );

  it("attaches req.userId and calls next for a valid Bearer JWT", () => {
    const token = signToken({ sub: "user-123" });
    const req = makeReq(`Bearer ${token}`);
    const next = makeNext();

    requireAuth(req, res, next as NextFunction);

    expect(req.userId).toBe("user-123");
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects an unsigned alg:none JWT", () => {
    const header = Buffer.from(
      JSON.stringify({ alg: "none", typ: "JWT" }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        sub: "user-1",
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        exp: Math.floor(Date.now() / 1000) + 60,
      }),
    ).toString("base64url");
    const token = `${header}.${payload}.`;
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an HS512 JWT", () => {
    const token = signToken({ sub: "user-1" }, JWT_SECRET, {
      algorithm: "HS512",
    });
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT whose nbf is in the future", () => {
    const token = signToken(
      { sub: "user-1", nbf: Math.floor(Date.now() / 1000) + 60 },
      JWT_SECRET,
    );
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with a tampered payload", () => {
    const token = signToken({ sub: "user-1" });
    const [header, , signature] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({
        sub: "admin-user",
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        exp: Math.floor(Date.now() / 1000) + 60,
      }),
    ).toString("base64url");
    const next = makeNext();

    expect(() =>
      requireAuth(
        makeReq(`Bearer ${header}.${forgedPayload}.${signature}`),
        res,
        next as NextFunction,
      ),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with a tampered signature", () => {
    const token = signToken({ sub: "user-1" });
    const lastChar = token.at(-1);
    const tampered = `${token.slice(0, -1)}${lastChar === "A" ? "B" : "A"}`;
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${tampered}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects whitespace-malformed Authorization headers", () => {
    const valid = signToken({ sub: "user-1" });
    for (const header of [
      "Bearer   ",
      ` Bearer ${valid}`,
      `Bearer\t${valid}`,
    ]) {
      const next = makeNext();
      expect(() =>
        requireAuth(makeReq(header), res, next as NextFunction),
      ).toThrow(UnauthenticatedError);
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("rejects a Bearer header with extra trailing segments", () => {
    const valid = signToken({ sub: "user-1" });
    const next = makeNext();

    expect(() =>
      requireAuth(
        makeReq(`Bearer ${valid} extra-garbage`),
        res,
        next as NextFunction,
      ),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a JWT with an empty string sub claim", () => {
    const token = signToken({ sub: "" });
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a purpose-scoped JWT even when sub is present", () => {
    const token = signToken({ sub: "user-1", purpose: "gmail_oauth_state" });
    const next = makeNext();

    expect(() =>
      requireAuth(makeReq(`Bearer ${token}`), res, next as NextFunction),
    ).toThrow(UnauthenticatedError);
    expect(next).not.toHaveBeenCalled();
  });
});
