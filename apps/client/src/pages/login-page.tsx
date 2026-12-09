import { CircleAlert, Lock, Mail, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "@repo/ui/components/button";
import { StageTrack, Wordmark } from "@/components/brand";
import env from "@/config/env";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.9l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.61H1.28a12 12 0 0 0 0 10.78l4.01-3.11Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.11C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  );
}

/** One tracked role: the result of an email hireme followed. */
function TrackedRole() {
  return (
    <figure className="w-full max-w-[440px] rounded-2xl border border-ink/8 bg-white p-5 shadow-[0_24px_64px_-24px_rgba(31,27,22,0.25),0_2px_4px_rgba(31,27,22,0.04)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ink">Northwind</p>
          <p className="text-xs text-ink-3">Product Designer · Remote</p>
        </div>
        <span className="rounded-md bg-moss-soft px-2 py-1 text-xs font-medium text-moss">
          Interview
        </span>
      </div>
      <StageTrack reached={3} className="mt-5" />
    </figure>
  );
}

const legalLink =
  "text-ink-2 underline decoration-ink/20 underline-offset-2 transition-colors hover:text-ink";

const LOGIN_FAILED_ERROR = "login_failed";

function LoginFailedAlert({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-[10px] border border-clay/30 bg-clay-soft px-4 py-3.5 text-left"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-clay" strokeWidth={1.5} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">Couldn&apos;t sign you in</p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-2">
          Something went wrong with Google sign-in. Try again, or use a different account.
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-1 shrink-0 rounded-md p-1 text-ink-3 transition-colors hover:text-ink focus-visible:ring-3 focus-visible:ring-ink/20 focus-visible:outline-none"
        aria-label="Dismiss"
      >
        <X className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const showLoginFailed = searchParams.get("error") === LOGIN_FAILED_ERROR;

  function dismissLoginFailed() {
    navigate("/login", { replace: true });
  }

  function handleGoogleLogin(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    const googleLoginUrl = `${env.apiUrl}/auth/google`;
    window.location.href = googleLoginUrl;
  }

  return (
    <main className="grid min-h-svh grid-cols-[minmax(0,1fr)] bg-paper font-sans text-ink lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* Product */}
      <section className="order-2 flex flex-col border-ink/6 bg-paper-raised px-6 py-12 sm:px-12 lg:order-1 lg:m-3 lg:rounded-[20px] lg:border lg:px-14 lg:py-10">
        <Wordmark className="hidden lg:inline-flex" />

        <div className="flex flex-1 flex-col justify-center gap-12 lg:py-12">
          <div className="max-w-[480px] animate-rise">
            <h2 className="font-serif text-[36px] leading-[1.06] tracking-[-0.02em] sm:text-[48px]">
              Your job emails, already sorted
            </h2>
            <p className="mt-5 text-[17px] leading-7 text-ink-2">
              hireme finds application emails in Gmail and follows each one from there.
            </p>
          </div>

          <div className="animate-rise [animation-delay:80ms]">
            <TrackedRole />
          </div>
        </div>
      </section>

      {/* Sign up / sign in */}
      <section className="order-1 flex flex-col px-6 py-8 sm:px-12 lg:order-2 lg:px-16">
        <Wordmark className="lg:invisible" />

        <div className="flex flex-1 items-center justify-center py-16">
          <div className="w-full max-w-[360px] animate-rise">
            <h1 className="text-[28px] leading-tight font-medium tracking-tight">Get started</h1>
            <p className="mt-2 text-[15px] leading-6 text-ink-2">
              Sign in with Google. If you&apos;re new, your account is created automatically
            </p>

            {showLoginFailed ? (
              <div className="mt-6">
                <LoginFailedAlert onDismiss={dismissLoginFailed} />
              </div>
            ) : null}

            <Button
              type="button"
              size="lg"
              className={`${showLoginFailed ? "mt-6" : "mt-8"} h-12 w-full gap-3 rounded-[10px] bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98]`}
              onClick={handleGoogleLogin}
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-white">
                <GoogleIcon />
              </span>
              Continue with Google
            </Button>

            <ul className="mt-8 space-y-3 border-t border-ink/8 pt-6 text-sm text-ink-2">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.5} />
                Emails are read to find your applications, never stored
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.5} />
                Nothing is ever sent or deleted from your inbox
              </li>
            </ul>
          </div>
        </div>

        <p className="text-center text-xs text-ink-3">
          By continuing you agree to the{" "}
          <Link to="/terms" className={legalLink}>
            Terms
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className={legalLink}>
            Privacy Policy
          </Link>
        </p>
      </section>
    </main>
  );
}
