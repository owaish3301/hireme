import { CodeChallengeMethod, type OAuth2Client } from "google-auth-library";
import type { MailRepository } from "./mail.repository.js";
import { createStateToken } from "../auth/createTokens.js";
import jwt from "jsonwebtoken";
import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
} from "../auth/auth.constant.js";
import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";

export const makeMailService = ({
  repository,
  googleMailClient,
  JWT_SECRET,
}: {
  repository: MailRepository;
  googleMailClient: OAuth2Client;
  JWT_SECRET: string;
}) => {
  return {
    connectGoogle: async (userId: string) => {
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
          audience: JWT_AUDIENCE,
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
          audience: JWT_AUDIENCE,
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
        throw new AuthError("google mail token response missing access_token", {});
      }

      const grantedScopes = tokens.scope?.split(" ") ?? [];
      if (!grantedScopes.includes("https://www.googleapis.com/auth/gmail.readonly")) {
        throw new AuthError("required gmail scope not granted", {});
      }

      return { userId, tokens };
    },
  };
};

export type MailService = ReturnType<typeof makeMailService>;
