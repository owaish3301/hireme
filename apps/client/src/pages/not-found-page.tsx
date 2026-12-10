import { ArrowLeft, Home } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-svh flex-col bg-paper px-6 py-8 font-sans text-ink sm:px-12">
      <Link
        to="/"
        className="self-start rounded-md focus-visible:ring-3 focus-visible:ring-ink/20 focus-visible:outline-none"
      >
        <Wordmark />
      </Link>

      <div className="flex flex-1 items-center justify-center py-16">
        <div className="w-full max-w-110 animate-rise text-center">
          <p className="font-mono text-xs font-medium tracking-widest text-ink-3 tabular-nums">
            404
          </p>

          <h1 className="mt-5 font-serif text-[40px] leading-[1.06] tracking-[-0.02em] sm:text-[52px]">
            Page not found
          </h1>

          <p className="mx-auto mt-4 max-w-90 text-[16px] leading-7 text-ink-2">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-11 w-full gap-2 rounded-[10px] bg-ink px-5 text-[15px] font-medium text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(31,27,22,0.2)] transition-[background-color,transform] duration-150 ease-out-soft hover:bg-ink/90 active:scale-[0.98] sm:w-auto"
            >
              <Link to="/">
                <Home className="size-4" strokeWidth={1.5} />
                Back to home
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => navigate(-1)}
              className="h-11 w-full gap-2 rounded-[10px] border-ink/12 bg-transparent px-5 text-[15px] font-medium text-ink transition-colors hover:bg-ink/5 sm:w-auto"
            >
              <ArrowLeft className="size-4" strokeWidth={1.5} />
              Go back
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
