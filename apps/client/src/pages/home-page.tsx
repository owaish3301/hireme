import { useNavigate, useSearchParams } from "react-router";
import { HomeIterationKanban } from "@/components/home-iterations";
import { Onboarding } from "@/components/onboarding";

export function HomePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  if (searchParams.has("onboard")) {
    return <Onboarding onComplete={() => navigate("/", { replace: true })} />;
  }

  return <HomeIterationKanban />;
}
