import { AuthError, UnauthenticatedError } from "../../error/auth.error.js";
import { sendSuccess } from "../../utils/response.js";
import type { MailService } from "./mail.service.js";
import type { CookieOptions, Request, Response } from "express";

const GMAIL_OAUTH_COOKIE_MAX_AGE_MS = 5 * 60 * 1000;

export const GMAIL_OAUTH_COOKIES = {
  state: "gmail_oauth_state",
  codeVerifier: "gmail_oauth_code_verifier",
} as const;

const clearGmailOAuthCookies = (
  res: Response,
  oauthCookieOptions: CookieOptions,
) => {
  for (const name of Object.values(GMAIL_OAUTH_COOKIES)) {
    res.clearCookie(name, oauthCookieOptions);
  }
};

export const makeMailHandler = ({
  service,
  FRONTEND_URL,
  oauthCookieOptions,
}: {
  service: MailService;
  FRONTEND_URL: string;
  oauthCookieOptions: CookieOptions;
}) => {
  return {
    connectGoogle: async (req: Request, res: Response) => {
      const userId = req.userId;
      if (!userId) {
        throw new UnauthenticatedError("");
      }

      const { url, stateNonce, codeVerifier } =
        await service.connectGoogle(userId);
      const opts = {
        ...oauthCookieOptions,
        maxAge: GMAIL_OAUTH_COOKIE_MAX_AGE_MS,
      };

      return res
        .cookie(GMAIL_OAUTH_COOKIES.state, stateNonce, opts)
        .cookie(GMAIL_OAUTH_COOKIES.codeVerifier, codeVerifier, opts)
        .json({ url });
    },

    googleCallback: async (req: Request, res: Response) => {
      const stateCookie: unknown = req.cookies?.[GMAIL_OAUTH_COOKIES.state];
      const codeVerifier: unknown =
        req.cookies?.[GMAIL_OAUTH_COOKIES.codeVerifier];
      // one-time use: clear both cookies whatever happens next
      clearGmailOAuthCookies(res, oauthCookieOptions);

      const err = req.query.error;
      if (err) {
        return res.redirect(
          `${FRONTEND_URL}/?onboard&error=something_went_wrong`,
        );
      }

      const { code, state } = req.query;
      if (
        !code ||
        typeof code !== "string" ||
        !state ||
        typeof state !== "string"
      ) {
        return res.redirect(`${FRONTEND_URL}/?onboard&error=onboarding_failed`);
      }

      if (
        !stateCookie ||
        typeof stateCookie !== "string" ||
        !codeVerifier ||
        typeof codeVerifier !== "string"
      ) {
        return res.redirect(`${FRONTEND_URL}/?onboard&error=onboarding_failed`);
      }

      try {
        await service.googleCallback({
          code,
          state,
          stateCookie,
          codeVerifier,
        });
      } catch (e) {
        if (e instanceof UnauthenticatedError) {
          return res.redirect(`${FRONTEND_URL}/?onboard&error=require_auth`);
        }
        if (e instanceof AuthError) {
          req.log.error({ err: e }, "google mail oauth error");
          return res.redirect(`${FRONTEND_URL}/?onboard&error=oauth_failed`);
        }
        req.log.error({ err: e }, "google mail callback failed");
        return res.redirect(`${FRONTEND_URL}/?onboard&error=onboarding_failed`);
      }

      return res.redirect(`${FRONTEND_URL}/?onboard`);
    },

    getEmails: async (req: Request, res: Response) => {
      const userId = req.userId;
      if (!userId) {
        throw new UnauthenticatedError();
      }

      const emails = await service.listEmails(userId);
      return sendSuccess(res, { emails });
    },
  };
};

export type MailHandler = ReturnType<typeof makeMailHandler>;
