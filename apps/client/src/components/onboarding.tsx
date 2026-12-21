import { useState } from "react";
import { ArrowRight, Check, Mail, Plus, ShieldCheck, X } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";
import { useAuth } from "@/context/authContext";

export function Onboarding({ onComplete }: { onComplete?: () => void }) {
  const { user } = useAuth();
  const [emails, setEmails] = useState<string[]>(() =>
    user?.email ? [user.email] : [],
  );

  function handleConnectEmail() {
    // Placeholder until Gmail OAuth connect flow is wired
    const nextIndex = emails.length + 1;
    const placeholder = `inbox${nextIndex}@gmail.com`;
    if (!emails.includes(placeholder)) {
      setEmails((prev) => [...prev, placeholder]);
    }
  }

  function handleRemoveEmail(emailToRemove: string) {
    setEmails((prev) => prev.filter((e) => e !== emailToRemove));
  }

  return (
    <main className="flex min-h-svh flex-col bg-paper px-6 py-8 font-sans text-ink sm:px-12">
      <Wordmark />

      <div className="flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-md animate-rise">
          <h1 className="font-serif text-[34px] leading-tight tracking-[-0.02em] sm:text-[40px]">
            Connect your inbox
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            Automatically track applications, assessments, interviews, and
            offers straight from your email.
          </p>

          <div className="mt-7 space-y-2.5">
            {emails.map((email, index) => {
              const isPrimary = index === 0 && user?.email === email;
              return (
                <div
                  key={email}
                  className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-paper-raised px-4 py-3 shadow-[0_1px_2px_rgba(31,27,22,0.04)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/[0.045] text-ink-2">
                      <Mail className="size-4" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {email}
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-emerald-700">
                        <Check className="size-3" strokeWidth={2} />
                        <span>
                          {isPrimary ? "Primary · Connected" : "Connected"}
                        </span>
                      </p>
                    </div>
                  </div>

                  {!isPrimary && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveEmail(email)}
                      aria-label={`Remove ${email}`}
                      className="-mr-1.5 size-7 shrink-0 rounded-full text-ink-3 hover:bg-ink/6 hover:text-ink"
                    >
                      <X className="size-3.5" strokeWidth={1.5} />
                    </Button>
                  )}
                </div>
              );
            })}

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleConnectEmail}
              className="h-11 w-full justify-center gap-2 rounded-xl border-dashed border-ink/20 bg-transparent text-sm font-medium text-ink transition-colors hover:border-ink/35 hover:bg-ink/[0.035]"
            >
              <Plus className="size-4" strokeWidth={1.5} />
              {emails.length > 0 ? "Add another email" : "Connect Gmail"}
            </Button>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-ink/[0.035] px-3.5 py-3 text-xs leading-relaxed text-ink-2">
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
            <Button
              type="button"
              size="lg"
              onClick={onComplete}
              disabled={emails.length === 0}
              className="h-11 w-full gap-2 rounded-xl bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98] disabled:opacity-40"
            >
              Continue
              <ArrowRight className="size-4" strokeWidth={1.5} />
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
          </div>
        </div>
      </div>
    </main>
  );
}
