import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Inbox,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Settings,
  User,
} from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Wordmark } from "@/components/brand";
import { useAuth } from "@/context/authContext";

type Stage =
  | "WISHLIST"
  | "APPLIED"
  | "OA"
  | "INTERVIEW"
  | "OFFER"
  | "REJECTED"
  | "GHOSTED";

const STAGE_ORDER: Stage[] = [
  "WISHLIST",
  "APPLIED",
  "OA",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "GHOSTED",
];

const STAGE_LABEL: Record<Stage, string> = {
  WISHLIST: "Wishlist",
  APPLIED: "Applied",
  OA: "OA",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
  GHOSTED: "Ghosted",
};

type WorkMode = "REMOTE" | "ONSITE" | "HYBRID" | "UNKNOWN";

interface Application {
  id: string;
  company: string;
  role: string;
  location: string;
  stage: Stage;
  updatedAt: string;
  sourceEmail: string;
  lastSubject: string;
  workMode?: WorkMode;
  salary?: string;
  deadline?: string;
  source?: "MANUAL" | "EMAIL";
}

const MOCK_APPS: Application[] = [
  {
    id: "1",
    company: "Northwind",
    role: "Product Designer",
    location: "Remote",
    stage: "INTERVIEW",
    updatedAt: "2h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Re: Product Designer — Portfolio review invite",
  },
  {
    id: "2",
    company: "Linear",
    role: "Frontend Engineer",
    location: "San Francisco",
    stage: "OA",
    updatedAt: "1d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Online assessment invite from Linear",
  },
  {
    id: "3",
    company: "Raycast",
    role: "Design Engineer",
    location: "London · Remote",
    stage: "OFFER",
    updatedAt: "2d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Your offer from Raycast",
  },
  {
    id: "4",
    company: "Stripe",
    role: "Software Engineer",
    location: "Seattle",
    stage: "APPLIED",
    updatedAt: "4d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Thanks for applying to Stripe",
  },
  {
    id: "5",
    company: "Figma",
    role: "Product Engineer",
    location: "New York",
    stage: "REJECTED",
    updatedAt: "1w ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Update on your Figma application",
  },
];

const STAGE_STYLE: Record<Stage, string> = {
  WISHLIST: "bg-ink/5 text-ink-2",
  APPLIED: "bg-ink/8 text-ink",
  OA: "bg-amber-500/12 text-amber-800",
  INTERVIEW: "bg-moss-soft text-moss",
  OFFER: "bg-emerald-500/12 text-emerald-800",
  REJECTED: "bg-clay-soft text-clay",
  GHOSTED: "bg-ink/6 text-ink-3",
};

const STAGE_CARD_STYLE: Record<Stage, string> = {
  WISHLIST: "border-ink/12 bg-paper-raised",
  APPLIED: "border-sky-500/25 bg-sky-500/[0.08]",
  OA: "border-amber-500/30 bg-amber-500/[0.10]",
  INTERVIEW: "border-violet-500/25 bg-violet-500/[0.08]",
  OFFER: "border-emerald-500/25 bg-emerald-500/[0.09]",
  REJECTED: "border-rose-500/25 bg-rose-500/[0.08]",
  GHOSTED: "border-slate-500/25 bg-slate-500/[0.08]",
};

function TopNav({
  center,
  children,
}: {
  center?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  return (
    <header className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-ink/8 px-6 py-3.5 sm:grid-cols-[1fr_minmax(0,280px)_1fr] sm:px-10">
      <div className="flex items-center">
        <Wordmark />
      </div>
      <div className="hidden sm:block">{center}</div>
      <div className="flex items-center justify-end gap-2">
        {children}
        <div ref={menuRef} className="relative ml-1">
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Open account menu"
            aria-expanded={menuOpen}
            className={`size-8 shrink-0 overflow-hidden rounded-full border bg-paper-raised p-0 transition-all ${
              menuOpen
                ? "border-ink/30 ring-2 ring-ink/10"
                : "border-ink/10 hover:border-ink/25"
            }`}
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || "User avatar"}
                className="size-full object-cover"
              />
            ) : (
              <User className="size-4 text-ink-2" strokeWidth={1.5} />
            )}
          </Button>

          {menuOpen && (
            <div className="absolute right-0 z-30 mt-2.5 w-56 origin-top-right overflow-hidden rounded-2xl border border-ink/10 bg-paper-raised shadow-[0_12px_32px_-8px_rgba(31,27,22,0.18)]">
              <div className="flex items-center gap-2.5 border-b border-ink/8 px-3.5 py-3">
                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-ink/10 bg-ink/[0.04]">
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name || "User avatar"}
                      className="size-full object-cover"
                    />
                  ) : (
                    <User className="size-3.5 text-ink-2" strokeWidth={1.5} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {user?.name || "Account"}
                  </p>
                  <p className="truncate text-[11px] text-ink-3">
                    {user?.email || "you@gmail.com"}
                  </p>
                </div>
              </div>

              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/profile");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-ink/[0.05]"
                >
                  <User className="size-3.5 text-ink-3" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-ink/[0.05]"
                >
                  <span className="flex items-center gap-2.5">
                    <RefreshCw className="size-3.5 text-ink-3" />
                    <span>Sync inbox</span>
                  </span>
                  <span className="font-mono text-[10px] text-ink-3">
                    2m ago
                  </span>
                </button>
                <div className="my-1 border-t border-ink/8" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/settings");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-ink/[0.05]"
                >
                  <Settings className="size-3.5 text-ink-3" />
                  <span>Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* 1. Clean List (Populated) */
export function HomeIterationList() {
  const [filter, setFilter] = useState<Stage | "All">("All");
  const visible =
    filter === "All" ? MOCK_APPS : MOCK_APPS.filter((a) => a.stage === filter);

  return (
    <div className="flex min-h-svh flex-col bg-paper font-sans text-ink">
      <TopNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10 sm:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-serif text-[34px] leading-tight tracking-[-0.02em]">
              Applications
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              {MOCK_APPS.length} roles tracked from your connected inboxes
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["All", ...STAGE_ORDER] as const).map(
              (tab) => (
                <Button
                  key={tab}
                  type="button"
                  variant={filter === tab ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(tab)}
                  className={
                    filter === tab
                      ? "rounded-full bg-ink text-paper hover:bg-ink/90"
                      : "rounded-full text-ink-2 hover:text-ink"
                  }
                >
                  {tab === "All" ? "All" : STAGE_LABEL[tab]}
                </Button>
              ),
            )}
            <Button
              type="button"
              size="sm"
              className="ml-1 gap-1.5 rounded-full bg-ink text-paper hover:bg-ink/90"
            >
              <Plus className="size-3.5" />
              Add application
            </Button>
          </div>
        </div>

        <ul className="mt-6 divide-y divide-ink/8 rounded-2xl border border-ink/8 bg-paper-raised">
          {visible.map((app) => (
            <li
              key={app.id}
              className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-ink/[0.02] sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <p className="font-medium text-ink">{app.company}</p>
                  <span className="text-xs text-ink-3">·</span>
                  <p className="truncate text-sm text-ink-2">{app.role}</p>
                </div>
                <p className="mt-1 truncate text-xs text-ink-3">
                  {app.lastSubject}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${STAGE_STYLE[app.stage]}`}
                >
                  {STAGE_LABEL[app.stage]}
                </span>
                <span className="w-14 text-right text-xs text-ink-3 tabular-nums">
                  {app.updatedAt}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

const KANBAN_MOCK_APPS: Application[] = [
  // Wishlist (3)
  {
    id: "k0a",
    company: "OpenAI",
    role: "Product Engineer",
    location: "San Francisco",
    workMode: "HYBRID",
    salary: "$220k–$300k",
    deadline: "Dec 28",
    source: "MANUAL",
    stage: "WISHLIST",
    updatedAt: "3h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Saved role — Product Engineer",
  },
  {
    id: "k0b",
    company: "Cloudflare",
    role: "Systems Engineer",
    location: "Austin",
    workMode: "REMOTE",
    salary: "$165k–$195k",
    source: "MANUAL",
    stage: "WISHLIST",
    updatedAt: "1d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Saved role — Systems Engineer",
  },
  {
    id: "k0c",
    company: "Ramp",
    role: "Frontend Engineer",
    location: "New York",
    workMode: "ONSITE",
    deadline: "Jan 5",
    source: "EMAIL",
    stage: "WISHLIST",
    updatedAt: "2d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Saved role — Frontend Engineer",
  },
  // Applied (5)
  {
    id: "k1",
    company: "Stripe",
    role: "Software Engineer",
    location: "Seattle",
    stage: "APPLIED",
    updatedAt: "4h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Thanks for applying to Stripe",
  },
  {
    id: "k2",
    company: "Vercel",
    role: "Frontend Platform Engineer",
    location: "Remote",
    stage: "APPLIED",
    updatedAt: "1d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Application received — Vercel",
  },
  {
    id: "k3",
    company: "Notion",
    role: "Product Engineer, Core Editor",
    location: "San Francisco",
    stage: "APPLIED",
    updatedAt: "2d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "We got your application at Notion",
  },
  {
    id: "k4",
    company: "Supabase",
    role: "Developer Experience Engineer",
    location: "Remote",
    stage: "APPLIED",
    updatedAt: "3d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Supabase application confirmation",
  },
  {
    id: "k5",
    company: "Airbnb",
    role: "Senior UI Engineer",
    location: "New York",
    stage: "APPLIED",
    updatedAt: "4d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Thanks for your interest in Airbnb",
  },
  // OA (3)
  {
    id: "k7",
    company: "Linear",
    role: "Frontend Engineer",
    location: "San Francisco",
    stage: "OA",
    updatedAt: "6h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Online assessment invite from Linear",
  },
  {
    id: "k8",
    company: "Loom",
    role: "Staff Product Designer",
    location: "Remote",
    stage: "OA",
    updatedAt: "1d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Take-home prompt details",
  },
  {
    id: "k9",
    company: "PostHog",
    role: "Product Engineer",
    location: "London · Remote",
    stage: "OA",
    updatedAt: "2d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Re: Technical task with PostHog",
  },
  // Interview (4)
  {
    id: "k11",
    company: "Northwind",
    role: "Product Designer",
    location: "Remote",
    stage: "INTERVIEW",
    updatedAt: "2h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Re: Product Designer — Portfolio review invite",
  },
  {
    id: "k12",
    company: "Anthropic",
    role: "Frontend Engineer, Claude.ai",
    location: "San Francisco",
    stage: "INTERVIEW",
    updatedAt: "5h ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Technical interview confirmation",
  },
  {
    id: "k13",
    company: "PlanetScale",
    role: "Software Engineer, Console",
    location: "Remote",
    stage: "INTERVIEW",
    updatedAt: "1d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Panel interview schedule",
  },
  {
    id: "k14",
    company: "Arc",
    role: "Design Engineer",
    location: "New York · Hybrid",
    stage: "INTERVIEW",
    updatedAt: "2d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Pairing session with the product team",
  },
  // Offer (2)
  {
    id: "k16",
    company: "Raycast",
    role: "Design Engineer",
    location: "London · Remote",
    stage: "OFFER",
    updatedAt: "2d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Your offer from Raycast",
  },
  {
    id: "k17",
    company: "Resend",
    role: "Frontend Engineer",
    location: "Remote",
    stage: "OFFER",
    updatedAt: "3d ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Offer letter & equity breakdown",
  },
  // Rejected (3)
  {
    id: "k18",
    company: "Figma",
    role: "Product Engineer",
    location: "New York",
    stage: "REJECTED",
    updatedAt: "1w ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Update on your Figma application",
  },
  {
    id: "k19",
    company: "Datadog",
    role: "Full-Stack Software Engineer",
    location: "Boston · Hybrid",
    stage: "REJECTED",
    updatedAt: "9d ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Thank you for interviewing with Datadog",
  },
  {
    id: "k20",
    company: "Retool",
    role: "Full-Stack Engineer",
    location: "San Francisco",
    stage: "REJECTED",
    updatedAt: "2w ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Update on your Retool application",
  },
  // Ghosted (2)
  {
    id: "k21",
    company: "Atlassian",
    role: "Frontend Engineer",
    location: "Remote",
    stage: "GHOSTED",
    updatedAt: "3w ago",
    sourceEmail: "you@gmail.com",
    lastSubject: "Following up on my application",
  },
  {
    id: "k22",
    company: "Shopify",
    role: "Senior Web Developer",
    location: "Remote",
    stage: "GHOSTED",
    updatedAt: "1mo ago",
    sourceEmail: "work@gmail.com",
    lastSubject: "Application received — Shopify",
  },
];

/* 2. Kanban Pipeline */
export function HomeIterationKanban() {
  const [apps, setApps] = useState<Application[]>(KANBAN_MOCK_APPS);
  const [query, setQuery] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleColumns = STAGE_ORDER;

  const normalizedQuery = query.trim().toLowerCase();
  const filteredApps = apps.filter((app) => {
    if (!normalizedQuery) return true;
    return (
      app.company.toLowerCase().includes(normalizedQuery) ||
      app.role.toLowerCase().includes(normalizedQuery) ||
      app.location.toLowerCase().includes(normalizedQuery)
    );
  });

  const updateScrollState = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, [apps.length]);

  const scrollBoard = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "left" ? -260 : 260,
      behavior: "smooth",
    });
  };

  const handleDrop = (targetStage: Stage) => {
    if (draggedId) {
      setApps((prev) =>
        prev.map((app) =>
          app.id === draggedId
            ? { ...app, stage: targetStage, updatedAt: "just now" }
            : app,
        ),
      );
    }
    setDraggedId(null);
    setDragOverStage(null);
  };

  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-paper font-sans text-ink">
      <TopNav
        center={
          <div className="relative w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-ink-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="h-8 w-full rounded-full border border-transparent bg-ink/[0.045] pr-3.5 pl-9 text-sm text-ink placeholder:text-ink-3 transition-colors focus:border-ink/15 focus:bg-paper-raised focus:outline-none"
            />
          </div>
        }
      >
        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0 gap-1.5 rounded-full bg-ink px-3.5 text-xs font-medium text-paper hover:bg-ink/90"
        >
          <Plus className="size-3.5" />
          Add
        </Button>
      </TopNav>
      <main className="w-full flex-1 px-6 pt-6 pb-16 sm:px-10">
        <div className="relative mb-4 sm:hidden">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-ink-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="h-9 w-full rounded-full border border-transparent bg-ink/[0.045] pr-3.5 pl-9 text-sm text-ink placeholder:text-ink-3 transition-colors focus:border-ink/15 focus:bg-paper-raised focus:outline-none"
          />
        </div>

        <div className="relative">
          {canScrollLeft && (
            <>
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-paper to-transparent" />
              <button
                type="button"
                onClick={() => scrollBoard("left")}
                aria-label="Scroll columns left"
                className="fixed top-1/2 left-3 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-ink/12 bg-paper-raised/90 text-ink-2 shadow-[0_4px_12px_-2px_rgba(31,27,22,0.12)] backdrop-blur transition-colors hover:border-ink/25 hover:text-ink"
              >
                <ChevronLeft className="size-4" />
              </button>
            </>
          )}
          {canScrollRight && (
            <>
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-paper to-transparent" />
              <button
                type="button"
                onClick={() => scrollBoard("right")}
                aria-label="Scroll columns right"
                className="fixed top-1/2 right-3 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-ink/12 bg-paper-raised/90 text-ink-2 shadow-[0_4px_12px_-2px_rgba(31,27,22,0.12)] backdrop-blur transition-colors hover:border-ink/25 hover:text-ink"
              >
                <ChevronRight className="size-4" />
              </button>
            </>
          )}

          <div
            ref={scrollRef}
            onScroll={updateScrollState}
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleColumns.map((stage) => {
              const items = filteredApps.filter((a) => a.stage === stage);
              const isDropTarget = dragOverStage === stage;
              return (
                <section
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage(null);
                  }}
                  onDrop={() => handleDrop(stage)}
                  className={`flex w-[240px] shrink-0 snap-start flex-col rounded-xl transition-colors ${
                    isDropTarget ? "bg-moss-soft/35" : ""
                  }`}
                >
                  <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2.5">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-2 uppercase">
                      {STAGE_LABEL[stage]}
                    </span>
                    <span className="font-mono text-[11px] text-ink-3 tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {items.map((app) => (
                      <article
                        key={app.id}
                        draggable
                        onDragStart={() => setDraggedId(app.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStage(null);
                        }}
                        className={`group flex min-h-[112px] cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left shadow-[0_1px_2px_rgba(31,27,22,0.05)] transition-all hover:shadow-[0_4px_14px_-4px_rgba(31,27,22,0.12)] active:cursor-grabbing ${STAGE_CARD_STYLE[stage]} ${
                          draggedId === app.id ? "opacity-45" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
                              {app.company}
                            </p>
                            <div className="flex shrink-0 items-center gap-1">
                              {app.source === "EMAIL" && (
                                <span
                                  title="Tracked from email"
                                  aria-label="Tracked from email"
                                  className="text-ink-3"
                                >
                                  <Mail className="size-3" />
                                </span>
                              )}
                              <span
                                aria-hidden="true"
                                className="flex size-4 items-center justify-center text-ink-3 opacity-0 transition-opacity group-hover:opacity-100"
                              >
                                <GripVertical className="size-3.5" />
                              </span>
                            </div>
                          </div>

                          <p className="mt-0.5 truncate text-xs leading-snug text-ink-2">
                            {app.role}
                          </p>
                        </div>

                        <div className="mt-3 space-y-2">
                          <p className="truncate text-[11px] text-ink-3">
                            {app.location}
                            {app.workMode && app.workMode !== "UNKNOWN"
                              ? ` · ${app.workMode.charAt(0) + app.workMode.slice(1).toLowerCase()}`
                              : ""}
                          </p>

                          {(app.salary || app.deadline) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {app.deadline && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 tabular-nums">
                                  <Calendar className="size-2.5" />
                                  {app.deadline}
                                </span>
                              )}
                              {app.salary && (
                                <span className="rounded-md bg-ink/[0.045] px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2 tabular-nums">
                                  {app.salary}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

/* 3. Empty State */
export function HomeIterationEmpty() {
  return (
    <div className="flex min-h-svh flex-col bg-paper font-sans text-ink">
      <TopNav />
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="w-full max-w-96 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-ink/10 bg-paper-raised text-ink-2">
            <Inbox className="size-5" strokeWidth={1.5} />
          </div>
          <h1 className="mt-5 font-serif text-[30px] leading-tight tracking-[-0.02em]">
            No applications yet
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            We haven&apos;t found any job application emails in your connected
            inboxes yet.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              className="gap-2 rounded-[10px] bg-ink text-paper hover:bg-ink/90"
            >
              <Plus className="size-4" />
              Add your first application
            </Button>
            <Button variant="outline" type="button" className="gap-2 rounded-[10px]">
              <RefreshCw className="size-4" />
              Sync with Gmail
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
