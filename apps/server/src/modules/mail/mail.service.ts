import { CodeChallengeMethod, type OAuth2Client } from "google-auth-library";
import type { MailRepository } from "./mail.repository.js";
import { createStateToken } from "../auth/createTokens.js";
import jwt from "jsonwebtoken";
import {
  JWT_ALGORITHM,
  JWT_ISSUER,
} from "../auth/auth.constant.js";
import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";
import AppError from "../../error/error.js";
import { errors } from "../../error/constants.js";
import type { TokenCipher } from "../../lib/crypto.js";

const MAX_CONNECTED_EMAILS = 3;
const GMAIL_OAUTH_JWT_AUDIENCE = "hireme-gmail-oauth";

export const makeMailService = ({
  repository,
  googleMailClient,
  GOOGLE_CLIENT_ID,
  JWT_SECRET,
  tokenCipher,
}: {
  repository: MailRepository;
  googleMailClient: OAuth2Client;
  GOOGLE_CLIENT_ID: string;
  JWT_SECRET: string;
  tokenCipher: TokenCipher;
}) => {
  return {
    connectGoogle: async (userId: string) => {
      const existingEmails = await repository.getEmailByUserId(userId);
      if (existingEmails.length >= MAX_CONNECTED_EMAILS) {
        throw new AppError(
          `Maximum of ${MAX_CONNECTED_EMAILS} connected emails reached`,
          {
            code: errors.INVALID_INPUT,
            isOperational: true,
            statusCode: 400,
          },
        );
      }

      const stateNonce = createStateToken();
      const state = jwt.sign(
        {
          id: userId,
          state: stateNonce,
          purpose: "gmail_oauth_state",
        },
        JWT_SECRET,
        {
          algorithm: JWT_ALGORITHM,
          audience: GMAIL_OAUTH_JWT_AUDIENCE,
          issuer: JWT_ISSUER,
          expiresIn: "300s",
        },
      );

      const { codeVerifier, codeChallenge } =
        await googleMailClient.generateCodeVerifierAsync();

      const url = googleMailClient.generateAuthUrl({
        access_type: "offline",
        prompt: "consent select_account",
        scope: [
          "https://www.googleapis.com/auth/gmail.readonly",
          "openid",
          "email",
        ],
        state,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
      });

      return { url, stateNonce, codeVerifier };
    },

    googleCallback: async ({
      code,
      state,
      stateCookie,
      codeVerifier,
    }: {
      code: string;
      state: string;
      stateCookie: string;
      codeVerifier: string;
    }) => {
      let payload: jwt.JwtPayload | string;
      try {
        payload = jwt.verify(state, JWT_SECRET, {
          algorithms: [JWT_ALGORITHM],
          audience: GMAIL_OAUTH_JWT_AUDIENCE,
          issuer: JWT_ISSUER,
        });
      } catch {
        throw new UnauthenticatedError();
      }

      if (
        typeof payload === "string" ||
        payload.purpose !== "gmail_oauth_state" ||
        typeof payload.id !== "string" ||
        payload.state !== stateCookie
      ) {
        throw new UnauthenticatedError();
      }

      const userId = payload.id;

      const { tokens } = await googleMailClient.getToken({
        code,
        codeVerifier,
      });

      if (!tokens.access_token) {
        throw new AuthError(
          "google mail token response missing access_token",
          {},
        );
      }

      if (!tokens.id_token) {
        throw new AuthError("google mail token response missing id_token", {});
      }

      const grantedScopes = tokens.scope?.split(" ") ?? [];
      if (
        !grantedScopes.includes(
          "https://www.googleapis.com/auth/gmail.readonly",
        )
      ) {
        throw new AuthError("required gmail scope not granted", {});
      }

      const ticket = await googleMailClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: GOOGLE_CLIENT_ID,
      });

      const idPayload = ticket.getPayload();
      if (!idPayload?.email || !idPayload.sub) {
        throw new AuthError("google mail id token missing email or sub", {});
      }

      const tokenExpiresAt = tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : new Date(Date.now() + 60 * 60 * 1000);

      const email = await repository.upsertEmail({
        userId,
        address: idPayload.email,
        googleSub: idPayload.sub,
        accessToken: tokenCipher.encrypt(tokens.access_token),
        refreshToken: tokens.refresh_token
          ? tokenCipher.encrypt(tokens.refresh_token)
          : undefined,
        tokenExpiresAt,
      });

      return email;
    },

    listEmails: async (userId: string) => {
      const emails = await repository.getEmailByUserId(userId);
      return emails;
    },
  };
};

export type MailService = ReturnType<typeof makeMailService>;
