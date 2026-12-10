import { useNavigate, useSearchParams } from "react-router";
import { Button } from "@repo/ui/components/button";
import { Onboarding } from "@/components/onboarding";
import { useAuth } from "@/context/authContext";

export function HomePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { logout } = useAuth();

  if (searchParams.has("onboard")) {
    return <Onboarding onComplete={() => navigate("/", { replace: true })} />;
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-stone-50">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">Home</h1>
      <Button variant="outline" type="button" onClick={logout}>
        Log out
      </Button>
    </main>
  );
}
