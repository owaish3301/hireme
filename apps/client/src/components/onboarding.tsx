import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Loader2,
  Mail,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import type { ApiSuccess } from "@repo/api/response";
import type { ConnectedEmailsResponse } from "@repo/api/mail";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";
import { KANBAN_LIST_PARAMS } from "@/components/home-iterations";
import { api } from "@/lib/api";
import { fetchApplications } from "@/lib/applications";
import { queryKeys } from "@/lib/query-keys";

const MAX_CONNECTED_EMAILS = 3;

const ERROR_MESSAGES: Record<string, string> = {
  require_auth: "Your session expired. Please try connecting Gmail again.",
  oauth_failed:
    "We couldn't verify your Gmail permissions. Please make sure read-only access is checked.",
  onboarding_failed:
    "Something went wrong connecting your inbox. Please try again.",
  something_went_wrong:
    "Gmail connection was cancelled or failed. Please try again.",
};

export function Onboarding({ onComplete }: { onComplete?: () => void }) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  useEffect(() => {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.applications.list(KANBAN_LIST_PARAMS),
      queryFn: () => fetchApplications(KANBAN_LIST_PARAMS),
    });
  }, [queryClient]);

  const errorCode = searchParams.get("error");
  const errorMessage =
    connectError ??
    (errorCode
      ? (ERROR_MESSAGES[errorCode] ?? "Could not connect your Gmail inbox.")
      : null);

  const { data: emails = [], isLoading } = useQuery({
    queryKey: queryKeys.mails.list(),
    queryFn: async () => {
      const res = await api.get<ApiSuccess<ConnectedEmailsResponse>>("/mails");
      return res.data.data.emails;
    },
  });

  async function handleConnectEmail() {
    setConnectError(null);
    setIsConnecting(true);
    try {
      const res = await api.get<{ url: string }>("/mails/google/connect");
      window.location.href = res.data.url;
    } catch {
      setIsConnecting(false);
      setConnectError("Could not start Gmail connection. Please try again.");
    }
  }

  function handleDismissError() {
    setConnectError(null);
    if (errorCode) {
      const next = new URLSearchParams(searchParams);
      next.delete("error");
      setSearchParams(next, { replace: true });
    }
  }

  const hasEmails = emails.length > 0;
  const canAddMore = emails.length < MAX_CONNECTED_EMAILS;

  return (
    <main className="flex min-h-svh flex-col bg-paper font-sans text-ink">
      <header className="flex h-15 shrink-0 items-center justify-between border-b border-ink/8 px-6 sm:px-10">
        <Wordmark />
        <span className="text-[11px] font-medium tracking-[0.14em] text-ink-3 uppercase">
          Setup
        </span>
      </header>

      <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md animate-rise">
          <h1 className="font-serif text-[34px] leading-[1.1] tracking-[-0.02em] sm:text-[42px]">
            Connect your inbox
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-2">
            Pick the Gmail inbox where you receive job emails — it doesn&apos;t
            have to be the same one you signed up with.
          </p>

          {errorMessage && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200/80 bg-red-50/80 px-3.5 py-3 text-xs leading-relaxed text-red-800">
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-red-600"
                strokeWidth={1.75}
              />
              <p className="flex-1">{errorMessage}</p>
              <button
                type="button"
                onClick={handleDismissError}
                aria-label="Dismiss error"
                className="-mr-1 -mt-0.5 rounded-md p-1 text-red-500 transition-colors hover:bg-red-100 hover:text-red-800"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="mt-7 space-y-2.5">
              <div className="h-[62px] animate-pulse rounded-xl border border-ink/6 bg-ink/[0.035]" />
            </div>
          ) : (
            hasEmails && (
              <div className="mt-7">
                <div className="mb-2.5 flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-medium tracking-[0.06em] text-ink-3 uppercase">
                    Connected inboxes
                  </span>
                  <span className="text-[11px] font-medium text-ink-3 tabular-nums">
                    {emails.length} of {MAX_CONNECTED_EMAILS}
                  </span>
                </div>

                <div className="space-y-2">
                  {emails.map((email) => (
                    <div
                      key={email.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-paper-raised px-4 py-3 shadow-[0_1px_2px_rgba(31,27,22,0.04)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-moss/10 text-moss">
                          <Mail className="size-4" strokeWidth={1.6} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {email.address}
                          </p>
                          <p className="text-[11px] text-ink-3">
                            {email.lastSyncedOn
                              ? "Synced"
                              : "Ready to sync"}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200/70 ring-inset">
                        <Check className="size-3" strokeWidth={2.2} />
                        Connected
                      </span>
                    </div>
                  ))}
                </div>

                {canAddMore && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={isConnecting}
                    onClick={handleConnectEmail}
                    className="mt-2.5 h-11 w-full justify-center gap-2 rounded-xl border-dashed border-ink/20 bg-transparent text-sm font-medium text-ink transition-colors hover:border-ink/35 hover:bg-ink/[0.035] disabled:opacity-60"
                  >
                    {isConnecting ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Plus className="size-4" strokeWidth={1.5} />
                    )}
                    {isConnecting ? "Redirecting to Google…" : "Add another Gmail"}
                  </Button>
                )}
              </div>
            )
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-ink/6 bg-ink/[0.025] px-3.5 py-3 text-xs leading-relaxed text-ink-2">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-moss"
              strokeWidth={1.75}
            />
            <p>
              Read-only access to job application emails. Nothing is ever sent
              or deleted.
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-2">
            {hasEmails ? (
              <Button
                type="button"
                size="lg"
                onClick={onComplete}
                className="h-11 w-full gap-2 rounded-xl bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98]"
              >
                Continue
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="lg"
                  disabled={isConnecting}
                  onClick={handleConnectEmail}
                  className="h-11 w-full gap-2 rounded-xl bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98] disabled:opacity-70"
                >
                  {isConnecting ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <Mail className="size-4" strokeWidth={1.5} />
                  )}
                  {isConnecting ? "Redirecting to Google…" : "Connect Gmail"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onComplete}
                  className="h-9 w-full rounded-xl text-xs font-medium text-ink-3 hover:bg-ink/[0.04] hover:text-ink"
                >
                  Skip for now
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
