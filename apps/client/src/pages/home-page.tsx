import { Button } from "@repo/ui/components/button";

export function HomePage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-stone-50">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Home</h1>
      <Button variant="outline" type="button">
        Log out
      </Button>
    </main>
  );
}
