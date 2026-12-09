import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@repo/ui/components/button";
import { StageTrack, Wordmark } from "@/components/brand";

export function NotFoundPage() {
  return (
    <main className="flex min-h-svh flex-col bg-paper px-6 py-8 font-sans text-ink sm:px-12">
      <Link to="/" className="self-start rounded-md focus-visible:ring-3 focus-visible:ring-ink/20 focus-visible:outline-none">
        <Wordmark />
      </Link>

      <div className="flex flex-1 items-center justify-center py-16">
        <div className="w-full max-w-[480px] animate-rise text-center">
          <p className="font-mono text-xs text-ink-3 tabular-nums">Error 404</p>
          <h1 className="mt-4 font-serif text-[44px] leading-[1.04] tracking-[-0.02em] sm:text-[56px]">
            This page never made it to your pipeline
          </h1>
          <p className="mx-auto mt-5 max-w-[380px] text-[17px] leading-7 text-ink-2">
            The link may be old, or the page has moved. Your applications are right where you
            left them.
          </p>

          <div className="mx-auto mt-10 inline-flex rounded-xl border border-ink/8 bg-card-warm px-5 py-4 shadow-[0_1px_2px_rgba(31,27,22,0.05)]">
            <StageTrack reached={2} missing={2} />
          </div>

          <div className="mt-10">
            <Button
              asChild
              size="lg"
              className="h-11 gap-2 rounded-[10px] bg-ink px-5 text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98]"
            >
              <Link to="/">
                <ArrowLeft className="size-4" strokeWidth={1.5} />
                Back to home
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
