import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { ArrowRight, Check, Mail, Plus, ShieldCheck } from "lucide-react";
import type { ApiSuccess } from "@repo/api/response";
import type { ConnectedEmailsResponse } from "@repo/api/mail";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

const MAX_CONNECTED_EMAILS = 3;

const ERROR_MESSAGES: Record<string, string> = {
  require_auth: "Your session expired. Please try connecting Gmail again.",
  oauth_failed:
    "We couldn't verify your Gmail permissions. Please make sure read-only access is checked.",
  onboarding_failed: "Something went wrong connecting your inbox. Please try again.",
  something_went_wrong: "Gmail connection was cancelled or failed. Please try again.",
};

export function Onboarding({ onComplete }: { onComplete?: () => void }) {
  const [searchParams] = useSearchParams();
  const errorCode = searchParams.get("error");
  const errorMessage = errorCode
    ? (ERROR_MESSAGES[errorCode] ?? "Could not connect your Gmail inbox.")
    : null;

  const { data: emails = [], isLoading } = useQuery({
    queryKey: queryKeys.mails.list(),
    queryFn: async () => {
      const res = await api.get<ApiSuccess<ConnectedEmailsResponse>>("/mails");
      return res.data.data.emails;
    },
  });

  async function handleConnectEmail() {
    const res = await api.get<{ url: string }>("/mails/google/connect");
    window.location.href = res.data.url;
  }

  const hasEmails = emails.length > 0;
  const canAddMore = emails.length < MAX_CONNECTED_EMAILS;

  return (
    <main className="flex min-h-svh flex-col bg-paper px-6 py-8 font-sans text-ink sm:px-12">
      <Wordmark />

      <div className="flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-md animate-rise">
          <h1 className="font-serif text-[34px] leading-tight tracking-[-0.02em] sm:text-[40px]">
            Connect your inbox
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            Pick the Gmail inbox where you receive job emails — it doesn&apos;t
            have to be the same one you signed up with.
          </p>

          {errorMessage && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <div className="mt-7 h-14 animate-pulse rounded-xl bg-ink/[0.04]" />
          ) : (
            hasEmails && (
              <div className="mt-7 space-y-2.5">
                {emails.map((email) => (
                  <div
                    key={email.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-paper-raised px-4 py-3 shadow-[0_1px_2px_rgba(31,27,22,0.04)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/[0.045] text-ink-2">
                        <Mail className="size-4" strokeWidth={1.5} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {email.address}
                        </p>
                        <p className="flex items-center gap-1 text-[11px] text-emerald-700">
                          <Check className="size-3" strokeWidth={2} />
                          <span>Connected</span>
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {canAddMore && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleConnectEmail}
                    className="h-11 w-full justify-center gap-2 rounded-xl border-dashed border-ink/20 bg-transparent text-sm font-medium text-ink transition-colors hover:border-ink/35 hover:bg-ink/[0.035]"
                  >
                    <Plus className="size-4" strokeWidth={1.5} />
                    Add another Gmail
                  </Button>
                )}
              </div>
            )
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-ink/[0.035] px-3.5 py-3 text-xs leading-relaxed text-ink-2">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-moss"
              strokeWidth={1.75}
            />
            <p>
              Read-only access to job application emails. Nothing is ever
              stored, sent, or deleted.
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
                  onClick={handleConnectEmail}
                  className="h-11 w-full gap-2 rounded-xl bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98]"
                >
                  <Mail className="size-4" strokeWidth={1.5} />
                  Connect Gmail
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
