import type { CookieOptions, Request, Response } from "express";
import type { AuthService } from "./auth.service.js";
import {
  OAUTH_COOKIES,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_MS,
} from "./auth.constant.js";
import { UnauthenticatedError } from "../../error/auth.error.js";
import { sendSuccess } from "../../utils/response.js";
import { NotFoundError } from "../../error/client.error.js";

const OAUTH_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

const clearOAuthCookies = (
  res: Response,
  oauthCookieOptions: CookieOptions,
) => {
  for (const name of Object.values(OAUTH_COOKIES)) {
    res.clearCookie(name, oauthCookieOptions);
  }
};

export const makeAuthHandler = ({
  service,
  FRONTEND_URL,
  oauthCookieOptions,
  refreshCookieOptions,
}: {
  service: AuthService;
  FRONTEND_URL: string;
  oauthCookieOptions: CookieOptions;
  refreshCookieOptions: CookieOptions;
}) => {
  return {
    handleRedirectToGoogle: async (_req: Request, res: Response) => {
      const { url, state, nonce, codeVerifier } =
        await service.redirectToGoogle();
      const opts = { ...oauthCookieOptions, maxAge: OAUTH_COOKIE_MAX_AGE_MS };
      res
        .cookie(OAUTH_COOKIES.state, state, opts)
        .cookie(OAUTH_COOKIES.nonce, nonce, opts)
        .cookie(OAUTH_COOKIES.codeVerifier, codeVerifier, opts)
        .redirect(url);
    },

    handleGoogleCallback: async (req: Request, res: Response) => {
      const { code, state } = req.query;

      const stateCookie: unknown = req.cookies?.[OAUTH_COOKIES.state];
      const nonce: unknown = req.cookies?.[OAUTH_COOKIES.nonce];
      const codeVerifier: unknown = req.cookies?.[OAUTH_COOKIES.codeVerifier];
      // one-time use: clear all of them whatever happens next, including
      // when google redirects back without a code (e.g. user cancelled)
      clearOAuthCookies(res, oauthCookieOptions);

      if (
        typeof code !== "string" ||
        !code.trim() ||
        typeof state !== "string" ||
        !state.trim()
      ) {
        return res.redirect(`${FRONTEND_URL}/login?error=login_failed`);
      }

      if (
        typeof stateCookie !== "string" ||
        !stateCookie.trim() ||
        stateCookie !== state ||
        typeof nonce !== "string" ||
        !nonce.trim() ||
        typeof codeVerifier !== "string" ||
        !codeVerifier.trim()
      ) {
        return res.redirect(`${FRONTEND_URL}/login?error=login_failed`);
      }

      try {
        const { refreshToken, isOnboarded } = await service.signupOrSignIn({
          code,
          codeVerifier,
          nonce,
        });
        res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
          maxAge: REFRESH_TOKEN_TTL_MS,
          ...refreshCookieOptions,
        });

        if (!isOnboarded) {
          return res.redirect(`${FRONTEND_URL}/?onboard`);
        } else {
          return res.redirect(`${FRONTEND_URL}/`);
        }
      } catch (e) {
        req.log.error({ err: e }, "google signin failed");
        return res.redirect(`${FRONTEND_URL}/login?error=login_failed`);
      }
    },

    // TODO: cap the session family's total lifetime. right now every rotation
    // extends it by 7 days, so a family can live forever if it keeps refreshing.
    // a family should die a fixed number of days after the original login.
    handleRefreshToken: async (req: Request, res: Response) => {
      const refreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
      if (!refreshToken || typeof refreshToken !== "string") {
        throw new UnauthenticatedError();
      }

      const { newRefreshToken, accessToken } =
        await service.refreshToken(refreshToken);
      res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, {
        maxAge: REFRESH_TOKEN_TTL_MS,
        ...refreshCookieOptions,
      });
      return sendSuccess(res, {
        accessToken,
      });
    },

    handleGetMe: async (req: Request, res: Response) => {
      const userId = req.userId;
      if (!userId) {
        throw new UnauthenticatedError();
      }
      const user = await service.getMe(userId);

      if (!user) {
        throw new NotFoundError("user not found");
      }

      sendSuccess(res, {
        user,
      });
    },
    handleLogout: async (req: Request, res: Response) => {
      const refreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
      if (refreshToken && typeof refreshToken === "string") {
        await service.logout(refreshToken);
      }

      res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
      return sendSuccess(res, {});
    },

    handleCompleteOnboarding: async (req: Request, res: Response) => {
      const userId = req.userId;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const user = await service.completeOnboarding(userId);
      if (!user) {
        throw new NotFoundError("user not found");
      }

      return sendSuccess(res, { user }, "onboarding completed", 200);
    },

    handleDeleteAccount: async (req: Request, res: Response) => {
      const userId = req.userId;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const deleted = await service.deleteAccount(userId);
      if (!deleted) {
        throw new NotFoundError("user not found");
      }

      // sessions are gone with the user; drop the now-useless cookie too
      res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
      return sendSuccess(res, {}, "account deleted", 200);
    },
  };
};

export type AuthHandler = ReturnType<typeof makeAuthHandler>;
