# Auth module

How users log in, stay logged in, and log out.

Code lives in `src/modules/auth/`. All routes are mounted under `/api/auth`.

---

## The short version

- Users log in **only with Google**. There are no passwords.
- After login, the user gets two things:
  - a **refresh token**: a long random string kept in a cookie. It lasts **7 days**.
  - an **access token**: a short JWT the frontend sends with each API call. It lasts **10 minutes**.
- When the access token runs out, the frontend calls `/refresh` to get a new one. The refresh token is swapped for a new one each time.
- If an old refresh token is ever used again, we assume it was stolen and log out every device in that login chain.

---

## The two tokens

| | Refresh token | Access token |
|---|---|---|
| What it is | 32 random bytes | A signed JWT (HS256) |
| Where it lives | `refresh_token` cookie (httpOnly) | Frontend memory; sent as `Authorization: Bearer <token>` |
| How long it lasts | 7 days | 10 minutes |
| Stored in the database? | Yes, but only its SHA-256 hash | No |
| Used for | Getting a new access token | Calling protected routes |

**Why hash the refresh token?** If someone reads the database, they get hashes, not working tokens.

**Why is the cookie httpOnly?** JavaScript in the browser can't read it, so an XSS bug can't steal it.

The cookie is only sent to paths under `/api/auth`, and is marked `secure` (HTTPS only) in production.

The access token contains:
- `sub`: the user's id
- `iss`: `hireme-api`
- `aud`: `hireme-client`

---

## Routes

### `GET /api/auth/google`
Starts the login. Sends the browser to Google's sign-in page.

Before redirecting, it sets three short-lived cookies (10 minutes, only sent to `/api/auth/google`):
- `oauth_state`: makes sure the callback came from a login *we* started (stops CSRF).
- `oauth_nonce`: Google puts this inside the ID token, so we know the token belongs to this login attempt.
- `oauth_code_verifier`: the PKCE secret. Google only sees a hash of it. Without it, a stolen login code is useless.

### `GET /api/auth/google/callback`
Google sends the user back here with `code` and `state`.

What happens:
1. Read the three OAuth cookies, then delete them straight away (they are one-time use, so this happens on every path, including when Google redirects back with no `code` because the user cancelled).
2. Check `code` and `state` exist in the query, that all three cookie values were present, and that `state` matches the cookie.
3. Swap the code with Google for tokens (using the code verifier).
4. Verify Google's ID token, check the nonce matches, and check the email is verified.
5. Create the user, or update their name/email/picture if they already exist (matched by Google id).
6. Create a new session and set the `refresh_token` cookie.
7. Redirect:
   - New user (not onboarded) → `FRONTEND_URL/onboard`
   - Existing user → `FRONTEND_URL/home`
   - Anything went wrong → `FRONTEND_URL/login?error=login_failed`

Note: this route never returns JSON errors. It always redirects.

### `POST /api/auth/refresh`
Get a new access token.

- Needs the `refresh_token` cookie.
- Returns `{ accessToken }` and sets a **new** `refresh_token` cookie. The old one stops working.
- Returns `401` if the token is missing, unknown, expired, revoked, or reused.

### `GET /api/auth/me`
Returns the logged-in user.

- Needs `Authorization: Bearer <accessToken>`.
- Returns `{ user: { id, name, email, avatarUrl, isOnboarded } }`.
- `401` if the token is missing or bad. `404` if the user no longer exists.

### `POST /api/auth/logout`
Logs out.

- Revokes every session in the current login chain (see "Session families" below).
- Clears the `refresh_token` cookie.
- Always succeeds, even with no cookie.

---

## Protecting other routes

The module exports `middleware.requireAuth`. Put it in front of any route that needs a logged-in user:

```ts
router.get("/something", auth.middleware.requireAuth, handler);
```

It reads the `Authorization: Bearer ...` header, checks the JWT (secret, algorithm, issuer, audience, expiry), and puts the user id on `req.userId`. If anything is wrong it throws `UnauthenticatedError` (401).

---

## Session families and token rotation

Every login creates a **session family** (a `familyId`). Each time you refresh, we:
1. Make a new session row in the same family with the new token hash.
2. Mark the old row as revoked and point it at the new one (`replacedById`).

So a family is a chain: login → refresh → refresh → ...

When `/refresh` is called with a token, the database row decides what happens:

| Situation | Result |
|---|---|
| Token not found | 401 |
| Token was rotated **less than 10 seconds ago** | 401, but family is left alone. This covers two tabs refreshing at once, or a retry after a network blip. |
| Token was rotated longer ago, or was logged out | **Treated as theft.** Whole family is revoked, 401. |
| Token expired | 401 |
| Token is valid | Rotate it, return a new access token |

If two refreshes race with the same valid token, a database transaction makes sure only one wins. The other gets a 401.

**Why revoke the whole family?** If an attacker steals a refresh token and uses it, then the real user (or the attacker) will later use a token that was already swapped. We can't tell who is who, so we kill the chain and both have to log in again.

---

## Database tables used

**User**: `id`, `googleSub` (Google's user id, unique), `email`, `name`, `avatarUrl`, `isOnboarded`.

**Session**: `id`, `userId`, `refreshTokenHash` (unique), `familyId`, `expiresAt`, `revokedAt`, `replacedById`.

---

## Config it needs

| Variable | Used for |
|---|---|
| `GOOGLE_CLIENT_ID` | Google OAuth app, and checking the ID token's audience |
| `GOOGLE_CLIENT_SECRET` | Google OAuth app |
| `BASE_API_URL` | Builds the callback URL: `BASE_API_URL/api/auth/google/callback` (must match Google console) |
| `JWT_SECRET` | Signing and checking access tokens |
| `FRONTEND_URL` | Where to redirect after login |
| `NODE_ENV` | Turns on `secure` cookies in production |

---

## Files

| File | What it does |
|---|---|
| `auth.module.ts` | Wires everything together. Returns `router` and `middleware`. |
| `auth.route.ts` | Lists the routes. |
| `auth.handler.ts` | Reads the request, sets cookies, sends responses/redirects. |
| `auth.service.ts` | The logic: talking to Google, making tokens, hashing. |
| `auth.repository.ts` | Database reads and writes for users and sessions. |
| `auth.middleware.ts` | `requireAuth` for protected routes. |
| `auth.google.ts` | Creates the Google OAuth client. |
| `auth.constant.ts` | Lifetimes, cookie names, cookie options, JWT settings. |
| `createTokens.ts` | Random token generators. |
| `src/error/auth.error.ts` | `AuthError` and `UnauthenticatedError` (both 401 by default). |

---

## Known gaps

- **Sessions can live forever.** Every refresh pushes the expiry 7 more days out, so a user who keeps refreshing never has to log in again. Plan: cap a family's total life from the original login. (TODO in `auth.handler.ts`.)
- **Access tokens can't be revoked.** After logout, an access token still works until its 10 minutes are up.
