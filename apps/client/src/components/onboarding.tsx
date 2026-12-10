import { useState } from "react";
import { ArrowRight, Info, Mail, Plus, X } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";
import { useAuth } from "@/context/authContext";

export function Onboarding({ onComplete }: { onComplete?: () => void }) {
  const { user } = useAuth();
  const [showInfo, setShowInfo] = useState(false);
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
        <div className="w-full max-w-105 animate-rise">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-serif text-[34px] leading-tight tracking-[-0.02em] sm:text-[40px]">
              Connect your email
            </h1>

            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowInfo((v) => !v)}
                onBlur={() => setShowInfo(false)}
                aria-label="How email connection works"
                aria-expanded={showInfo}
                className="size-8 rounded-full text-ink-3 hover:bg-ink/6 hover:text-ink"
              >
                <Info className="size-4" strokeWidth={1.75} />
              </Button>

              {showInfo ? (
                <div
                  role="tooltip"
                  className="absolute top-full right-0 z-10 mt-2 w-64 rounded-xl border border-ink/10 bg-paper-raised p-3.5 text-xs leading-relaxed text-ink-2 shadow-[0_12px_32px_-8px_rgba(31,27,22,0.18)]"
                >
                  hireme reads job application emails to track your pipeline.
                  Nothing is ever stored, sent, or deleted.
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            {emails.map((email, index) => (
              <div
                key={email}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-ink/10 bg-paper-raised px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Mail className="size-4 shrink-0 text-ink-3" strokeWidth={1.5} />
                  <span className="truncate text-sm font-medium text-ink">
                    {email}
                  </span>
                </div>

                {index === 0 && user?.email === email ? (
                  <span className="shrink-0 text-xs text-ink-3">Primary</span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveEmail(email)}
                    aria-label={`Remove ${email}`}
                    className="-mr-1.5 size-7 shrink-0 text-ink-3 hover:bg-ink/6 hover:text-ink"
                  >
                    <X className="size-4" strokeWidth={1.5} />
                  </Button>
                )}
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleConnectEmail}
              className="h-11 w-full justify-center gap-2 rounded-[10px] border-dashed border-ink/20 bg-transparent text-sm font-medium text-ink transition-colors hover:border-ink/35 hover:bg-ink/4"
            >
              <Plus className="size-4" strokeWidth={1.5} />
              {emails.length > 0 ? "Add another email" : "Connect Gmail"}
            </Button>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={onComplete}
            disabled={emails.length === 0}
            className="mt-8 h-11 w-full gap-2 rounded-[10px] bg-ink text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98] disabled:opacity-40"
          >
            Continue
            <ArrowRight className="size-4" strokeWidth={1.5} />
          </Button>
        </div>
      </div>
    </main>
  );
}
