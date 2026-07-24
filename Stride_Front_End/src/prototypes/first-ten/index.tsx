import { useEffect, useRef, useState } from "react";
import { AppShell } from "./AppShell";
import { RouteMap } from "@/components/RouteMap";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getPicture, type PictureId } from "./pictures";
import {
  Activity,
  CalendarRange,
  ChartColumn,
  ChartLine,
  Check,
  Flag,
  Gauge,
  Goal,
  History,
  Lock,
  Minimize2,
  Plus,
  Repeat,
  Route,
  Ruler,
  Share2,
  Sparkles,
  Star,
  Target,
  Timer,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * The First Ten — a ten-session activation path with four unlocks.
 *
 * Tests whether framing an athlete's first ten sessions as a path with
 * milestone unlocks at 3 / 5 / 7 / 10 carries them past the activation
 * cliff. Every comparison is drawn against the athlete's own history —
 * never against other athletes.
 *
 * Two surfaces: the web path (progress rail + unlock gallery) and the iOS
 * home screen (dark vertical timeline with a log button).
 */

const TOTAL = 10;

type Session = {
  id: string;
  date: string;
  place: string;
  km: number;
  pace: string;
  min: number;
};

const SESSIONS: Session[] = [
  { id: "S01", date: "Sun 02 Nov", place: "Meadow Loop", km: 3.2, pace: "6:41", min: 21 },
  { id: "S02", date: "Wed 05 Nov", place: "Canal Path", km: 4.1, pace: "6:28", min: 26 },
  { id: "S03", date: "Sun 09 Nov", place: "Meadow Loop", km: 3.6, pace: "6:22", min: 23 },
  { id: "S04", date: "Wed 12 Nov", place: "Canal Path", km: 5.0, pace: "6:19", min: 31 },
  { id: "S05", date: "Sat 15 Nov", place: "Meadow Loop", km: 4.0, pace: "6:11", min: 24 },
  { id: "S06", date: "Mon 17 Nov", place: "River Bridge", km: 5.4, pace: "6:14", min: 33 },
  { id: "S07", date: "Thu 20 Nov", place: "Canal Path", km: 5.2, pace: "6:08", min: 32 },
  { id: "S08", date: "Sat 22 Nov", place: "Meadow Loop", km: 4.3, pace: "6:02", min: 26 },
  { id: "S09", date: "Tue 25 Nov", place: "River Bridge", km: 6.0, pace: "6:05", min: 36 },
  { id: "S10", date: "Fri 28 Nov", place: "Meadow Loop", km: 4.6, pace: "5:58", min: 27 },
];

type MilestoneKey = "pace" | "route" | "fortnight" | "baseline";

/**
 * What crossing a milestone actually turns on in the product. Milestones
 * without a `feature` are progress markers only — they light up in place and
 * do not interrupt. Milestones with one take over the screen once, on the
 * session that earns them.
 */
type MilestoneFeature = {
  /** Announcement headline — the capability, not the milestone. */
  name: string;
  summary: string;
  capabilities: { icon: LucideIcon; label: string; detail: string }[];
};

type Milestone = {
  key: MilestoneKey;
  session: number;
  title: string;
  headline: string;
  unit: string;
  detail: string;
  reward: string;
  feature?: MilestoneFeature;
};

const MILESTONES: Milestone[] = [
  {
    key: "pace",
    session: 3,
    title: "Personal pace band",
    headline: "6:22",
    unit: "typical /km",
    detail: "Band 6:41 – 6:22 across your first three.",
    reward: "Your first pace band, on your wrist.",
    feature: {
      name: "Personal pacing enabled",
      summary:
        "Three sessions is enough to know what your easy effort looks like. Set a target pace for any run from here on, and Stride will hold every effort up against it.",
      capabilities: [
        {
          icon: Target,
          label: "Set target paces",
          detail: "Choose a goal pace before you head out, and see it live on your watch.",
        },
        {
          icon: Repeat,
          label: "Compare similar runs",
          detail: "Line an effort up against your own runs on the same route and distance.",
        },
        {
          icon: TrendingUp,
          label: "Follow your trends",
          detail: "Watch your pace band tighten and shift across the weeks.",
        },
        {
          icon: Users,
          label: "Compare in groups",
          detail: "See where your pace sits inside the clubs and challenges you have joined.",
        },
      ],
    },
  },
  {
    key: "route",
    session: 5,
    title: "A route, run again",
    headline: "−11s",
    unit: "/km on Meadow Loop",
    detail: "Same route, six days apart.",
    reward: "Meadow Loop — six days apart.",
    feature: {
      name: "Route comparison enabled",
      summary:
        "You have covered the same ground twice. Stride now matches your routes on its own and shows you what changed between them — distance, pace and effort, split by split.",
      capabilities: [
        {
          icon: Route,
          label: "Routes matched automatically",
          detail: "Runs over the same ground are grouped without you tagging anything.",
        },
        {
          icon: Timer,
          label: "Split-by-split deltas",
          detail: "See exactly where you gained or lost time against your last time out.",
        },
        {
          icon: History,
          label: "Every attempt in one place",
          detail: "Your full history on a route, first run to latest.",
        },
        {
          icon: Flag,
          label: "Your own route best",
          detail: "A personal best per route, measured against you rather than a leaderboard.",
        },
      ],
    },
  },
  {
    key: "fortnight",
    session: 7,
    title: "Fortnight in shape",
    headline: "+38%",
    unit: "distance vs week one",
    detail: "This fortnight against your first week.",
    reward: "You can see the change now.",
    feature: {
      name: "Training trends enabled",
      summary:
        "Two weeks of running is enough to plot a line. Volume, pace and effort now roll up into trends you can read at a glance, and one block can be held against the last.",
      capabilities: [
        {
          icon: ChartColumn,
          label: "Weekly volume",
          detail: "Distance, time and elevation banked week by week.",
        },
        {
          icon: CalendarRange,
          label: "Fortnight comparisons",
          detail: "This block of training set against the one before it.",
        },
        {
          icon: Gauge,
          label: "Training load",
          detail: "How hard the last two weeks have actually been on you.",
        },
        {
          icon: Activity,
          label: "Consistency, not just mileage",
          detail: "Whether the habit is holding, separate from how far you went.",
        },
      ],
    },
  },
  {
    key: "baseline",
    session: 10,
    title: "Your baseline card",
    headline: "A shape of you",
    unit: "",
    detail: "Ten sessions, summarised.",
    reward: "A personal baseline, yours to keep.",
    feature: {
      name: "Your baseline is set",
      summary:
        "Ten sessions in, Stride knows your shape — the pace you settle into, the distance you reach for, the effort you hold. That baseline drives everything you set from here.",
      capabilities: [
        {
          icon: Goal,
          label: "Goals that fit you",
          detail: "Targets built from your own ten sessions, not a generic table.",
        },
        {
          icon: ChartLine,
          label: "Measured against your shape",
          detail: "Every run from here is read against the ten that made this.",
        },
        {
          icon: Share2,
          label: "A card worth keeping",
          detail: "Share your baseline, or keep it entirely to yourself.",
        },
        {
          icon: Sparkles,
          label: "The path keeps going",
          detail: "New unlocks arrive as your baseline moves.",
        },
      ],
    },
  },
];

const MILESTONE_BY_SESSION = new Map(MILESTONES.map((m) => [m.session, m]));

const pad = (n: number) => String(n).padStart(2, "0");
const paceSeconds = (pace: string) => {
  const [m, s] = pace.split(":").map(Number);
  return m * 60 + s;
};

export default function FirstTenPrototype() {
  const [n, setN] = useState(2);
  const [mode, setMode] = useState<"web" | "app">("web");

  // Announcements queue rather than overwrite: jumping the counter across
  // several milestones at once earns all of them, so each is shown in turn
  // instead of only the last one surviving.
  const [queue, setQueue] = useState<Milestone[]>([]);
  const announced = queue[0] ?? null;
  const previousN = useRef(n);

  // One set of announcement props, shared by whichever surface is showing.
  const announcement: AnnouncementProps = {
    milestone: announced,
    remaining: Math.max(0, queue.length - 1),
    onNext: () => setQueue((q) => q.slice(1)),
    onMinimise: () => setQueue([]),
  };

  // Announce on the session that earns the unlock, not on every render where
  // it happens to be unlocked. Moving the counter backwards re-arms it.
  useEffect(() => {
    const previous = previousN.current;
    previousN.current = n;
    if (n <= previous) return;
    const crossed = MILESTONES.filter((m) => m.feature && m.session > previous && m.session <= n);
    if (crossed.length) setQueue((q) => [...q, ...crossed]);
  }, [n]);

  return (
    <AppShell>
      <MotionKeyframes />
      <div className="flex flex-col gap-8">
        <PathHeader mode={mode} onModeChange={setMode} />
        <PreviewControl n={n} onSelect={setN} />
        {mode === "web" ? (
          <WebPath n={n} onReplay={(m) => setQueue([m])} />
        ) : (
          <AppPath
            n={n}
            onLog={() => setN((v) => Math.min(TOTAL, v + 1))}
            announcement={announcement}
          />
        )}
      </div>
      {/* The web announcement is a viewport dialog; the app announcement lives
          inside the phone frame (rendered by AppPath). Only one surface is
          visible at a time, so only its treatment mounts. */}
      {mode === "web" && <UnlockAnnouncement {...announcement} />}
    </AppShell>
  );
}

/* ===== Header ===== */

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px w-6 bg-muted-foreground/60" />
      <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {children}
      </span>
    </div>
  );
}

function PathHeader({
  mode,
  onModeChange,
}: {
  mode: "web" | "app";
  onModeChange: (m: "web" | "app") => void;
}) {
  return (
    <header className="flex flex-col gap-5 border-b border-border pb-8">
      <div className="flex items-center justify-between gap-4">
        <Kicker>
          {mode === "web" ? "Web prototype · Discovery" : "iOS prototype · Discovery"}
        </Kicker>
        <Tabs value={mode} onValueChange={(v) => onModeChange(v as "web" | "app")}>
          <TabsList>
            <TabsTrigger value="web">Web</TabsTrigger>
            <TabsTrigger value="app">App</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="grid grid-cols-[1fr_340px] items-end gap-8">
        <div>
          <h1 className="font-display text-5xl font-bold leading-[0.95] tracking-[-0.03em] lg:text-6xl">
            <span className="block">Ten sessions.</span>
            <span className="block text-primary">A shape of you.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-sm leading-6 text-muted-foreground">
            A ten-session path with four unlocks along the way. Every comparison drawn against the
            athlete&rsquo;s own history.
          </p>
        </div>
        <img
          src={getPicture("first-ten-hero").src}
          alt={getPicture("first-ten-hero").alt}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="aspect-[16/10] w-full rounded-xl border border-border object-cover"
        />
      </div>
    </header>
  );
}

/* ===== Preview control ===== */

function PreviewControl({ n, onSelect }: { n: number; onSelect: (n: number) => void }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-border bg-surface p-5">
      <div className="flex min-w-[240px] flex-col gap-1.5">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Preview control
        </div>
        <div className="stat-num text-2xl font-bold">
          Session {pad(n)} <span className="text-muted-foreground">of {TOTAL}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          <span className="text-primary">You&rsquo;re building something real</span> — keep going
          and watch your first ten come to life.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: TOTAL }, (_, i) => i + 1).map((num) => {
          const recorded = num <= n;
          const isMilestone = MILESTONE_BY_SESSION.has(num);
          return (
            <button
              key={num}
              onClick={() => onSelect(num)}
              aria-label={`Preview session ${num}`}
              aria-pressed={num === n}
              className={cn(
                "grid h-9 w-9 place-items-center rounded-md border text-sm font-medium transition-colors",
                recorded && isMilestone && "border-transparent bg-primary text-primary-foreground",
                recorded &&
                  !isMilestone &&
                  "border-transparent bg-secondary text-secondary-foreground",
                !recorded && isMilestone && "border-primary/45 text-primary hover:bg-primary/8",
                !recorded && !isMilestone && "border-border text-muted-foreground hover:bg-muted",
                num === n && "ring-1 ring-ring ring-offset-2 ring-offset-surface",
              )}
            >
              {num}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ===== Web surface ===== */

function WebPath({ n, onReplay }: { n: number; onReplay: (m: Milestone) => void }) {
  const recent = SESSIONS.slice(0, n).slice().reverse().slice(0, 4);
  const unlockedCount = MILESTONES.filter((m) => n >= m.session).length;
  const nextLocked = MILESTONES.find((m) => n < m.session);

  return (
    <div className="grid grid-cols-[300px_1fr] items-start gap-8">
      <aside className="flex flex-col gap-5">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Recorded
            </span>
            <span className="stat-num text-lg font-bold">
              {n} <span className="text-muted-foreground">/ {TOTAL}</span>
            </span>
          </div>
          <div className="relative mt-4 flex h-2.5 items-center">
            <Progress value={(n / TOTAL) * 100} className="h-1 bg-surface-2" />
            {MILESTONES.map((m) => (
              <span
                key={m.key}
                style={{ left: `calc(${(m.session / TOTAL) * 100}% - 4px)` }}
                className={cn(
                  "absolute h-2 w-2 rounded-full border",
                  n >= m.session ? "border-primary bg-primary" : "border-primary bg-surface",
                )}
              />
            ))}
          </div>
          <div className="mt-3 text-xs text-primary">
            {nextLocked
              ? `${nextLocked.session - n} more to ${nextLocked.title.toLowerCase()}.`
              : "All ten complete."}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Kicker>Recent</Kicker>
          {recent.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted-foreground">
              No activities yet — your path begins with your first log.
            </div>
          ) : (
            recent.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {s.id}
                  </span>
                  <span className="text-xs text-muted-foreground">{s.date}</span>
                </div>
                <div className="mt-1.5 font-display text-base font-bold leading-tight">
                  {s.place}
                </div>
                <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                  <span>
                    <strong className="num font-semibold text-primary">{s.km.toFixed(1)}</strong> km
                  </span>
                  <span>
                    <strong className="num font-semibold text-primary">{s.pace}</strong>/km
                  </span>
                  <span>
                    <strong className="num font-semibold text-primary">{s.min}</strong> min
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="min-w-0">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-bold">Path unlocks</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {unlockedCount} of {MILESTONES.length} milestones
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4">
          {MILESTONES.map((m) => (
            <UnlockCard key={m.key} milestone={m} n={n} onReplay={onReplay} />
          ))}
        </div>
      </section>
    </div>
  );
}

function UnlockCard({
  milestone,
  n,
  onReplay,
}: {
  milestone: Milestone;
  n: number;
  onReplay: (m: Milestone) => void;
}) {
  const unlocked = n >= milestone.session;
  // An unlocked milestone that turned a feature on can be reopened — the
  // announcement is a thing you earned, not a one-shot interruption.
  const replayable = unlocked && !!milestone.feature;

  if (!unlocked) {
    return (
      <div className="relative flex min-h-[228px] flex-col justify-end overflow-hidden rounded-xl border border-dashed border-border bg-surface-2 p-4">
        <div className="absolute inset-0">
          <MilestoneArt kind={milestone.key} unlocked={false} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-surface/75 to-surface/45" />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Session {pad(milestone.session)}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            <Lock className="h-3 w-3" /> Locked
          </span>
        </div>
        <div className="relative">
          <div className="font-display text-lg font-bold leading-tight text-muted-foreground">
            {milestone.title}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Arrives at session {milestone.session}.
          </div>
        </div>
      </div>
    );
  }

  const Frame = replayable ? "button" : "div";

  return (
    <Frame
      {...(replayable
        ? {
            type: "button" as const,
            onClick: () => onReplay(milestone),
            "aria-label": `Reopen the ${milestone.title} unlock`,
          }
        : {})}
      className={cn(
        "relative flex min-h-[228px] flex-col justify-end overflow-hidden rounded-xl border border-border text-left",
        n === milestone.session && "animate-in fade-in slide-in-from-bottom-2 duration-500",
        replayable &&
          "transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(24,18,12,0.55)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-2",
      )}
    >
      <div className="absolute inset-0">
        <MilestoneArt kind={milestone.key} unlocked />
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(24,18,12,0) 22%, rgba(24,18,12,0.55) 58%, rgba(24,18,12,0.92) 100%)",
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/80">
          Session {pad(milestone.session)}
        </span>
        <Badge className="gap-1 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.18em]">
          <Check className="h-3 w-3" /> Unlocked
        </Badge>
      </div>
      <div className="relative p-4">
        <div className="font-display text-lg font-bold leading-tight text-white">
          {milestone.title}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="stat-num text-3xl font-bold text-white">{milestone.headline}</span>
          {milestone.unit && <span className="text-xs text-white/70">{milestone.unit}</span>}
        </div>
        <div className="mt-1 text-xs text-white/75">{milestone.detail}</div>
        <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
          {milestone.reward}
        </div>
        {replayable && (
          <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
            Tap to reopen
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ===== Unlock announcement =====
   Crossing a milestone that switches a feature on takes the screen: the card
   lifts out of the grid, blooms from greyscale to full colour, and a lit
   banner names the capability. A minimise control drops it back into place. */

type AnnouncementProps = {
  milestone: Milestone | null;
  /** How many further announcements are waiting behind this one. */
  remaining: number;
  onNext: () => void;
  onMinimise: () => void;
};

/**
 * The announcement's visual content, shared by both surfaces. `compact` scales
 * it down for the phone; the layout stays identical so Web and App never drift.
 * When compact the middle scrolls, so a tall unlock never overflows the screen.
 * Deliberately radix-free — the App overlay is not a Dialog — so the minimise
 * and action controls are plain buttons wired to the passed handlers.
 */
function AnnouncementBody({
  milestone,
  feature,
  remaining,
  onNext,
  onMinimise,
  compact = false,
}: {
  milestone: Milestone;
  feature: MilestoneFeature;
  remaining: number;
  onNext: () => void;
  onMinimise: () => void;
  compact?: boolean;
}) {
  return (
    <div className={cn(compact && "flex h-full flex-col")}>
      {/* Banner */}
      <div
        className={cn(
          "ft-banner relative flex shrink-0 items-center gap-3 overflow-hidden",
          compact ? "px-4 py-2.5" : "px-5 py-3",
        )}
      >
        <span className="ft-shine pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
        <span
          className={cn(
            "relative grid shrink-0 place-items-center rounded-full bg-white/20",
            compact ? "h-7 w-7" : "h-8 w-8",
          )}
        >
          <span className="ft-burst absolute inset-0 rounded-full bg-white/60" />
          <Star
            className={cn("relative fill-white text-white", compact ? "h-3.5 w-3.5" : "h-4 w-4")}
          />
        </span>
        <div className="relative min-w-0 flex-1">
          <div
            className={cn(
              "font-mono uppercase tracking-[0.22em] text-white/85",
              compact ? "text-[9px]" : "text-[10px]",
            )}
          >
            Unlocked · Session {pad(milestone.session)}
          </div>
          <div
            className={cn("font-display font-bold text-white", compact ? "text-sm" : "text-base")}
          >
            {feature.name}
          </div>
        </div>
        <button
          type="button"
          onClick={onMinimise}
          aria-label="Minimise"
          className={cn(
            "relative grid shrink-0 place-items-center rounded-md text-white/85 transition-colors hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white",
            compact ? "h-7 w-7" : "h-8 w-8",
          )}
        >
          <Minimize2 className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      </div>

      {/* Scroll region — only the compact (phone) card needs to scroll. */}
      <div className={cn(compact && "flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-thin")}>
        {/* The card itself, blooming from grey to colour */}
        <div
          className={cn("relative shrink-0 overflow-hidden", compact ? "h-[132px]" : "h-[210px]")}
        >
          <div className="ft-reveal absolute inset-0">
            <MilestoneArt kind={milestone.key} unlocked />
          </div>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(24,18,12,0) 30%, rgba(24,18,12,0.55) 62%, rgba(24,18,12,0.92) 100%)",
            }}
          />
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0",
              compact ? "p-4" : "p-5",
            )}
          >
            <div
              className={cn(
                "font-display font-bold leading-tight text-white",
                compact ? "text-lg" : "text-xl",
              )}
            >
              {milestone.title}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={cn("stat-num font-bold text-white", compact ? "text-3xl" : "text-4xl")}
              >
                {milestone.headline}
              </span>
              {milestone.unit && <span className="text-xs text-white/70">{milestone.unit}</span>}
            </div>
          </div>
        </div>

        <div className={compact ? "p-4" : "p-5"}>
          <p
            className={cn(
              "text-foreground/80",
              compact ? "text-xs leading-5" : "text-sm leading-6",
            )}
          >
            {feature.summary}
          </p>

          <ul className={cn("mt-4", compact ? "space-y-2.5" : "space-y-3")}>
            {feature.capabilities.map((c, i) => (
              <li
                key={c.label}
                className="ft-rise-in flex items-start gap-3"
                style={{ animationDelay: `${260 + i * 90}ms` }}
              >
                <span
                  className={cn(
                    "grid shrink-0 place-items-center rounded-md bg-primary/12 text-primary",
                    compact ? "h-7 w-7" : "h-8 w-8",
                  )}
                >
                  <c.icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
                </span>
                <div className="min-w-0">
                  <div
                    className={cn("font-medium leading-tight", compact ? "text-[13px]" : "text-sm")}
                  >
                    {c.label}
                  </div>
                  <div
                    className={cn(
                      "mt-0.5 text-muted-foreground",
                      compact ? "text-[11px] leading-4" : "text-xs leading-5",
                    )}
                  >
                    {c.detail}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <Button
            onClick={remaining > 0 ? onNext : onMinimise}
            className={cn("w-full", compact ? "mt-4" : "mt-5")}
          >
            {remaining > 0 ? (
              <>
                Next unlock
                <span className="font-mono text-[10px] tracking-[0.18em] opacity-75">
                  {remaining} MORE
                </span>
              </>
            ) : (
              "Got it"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Web surface: a viewport-centred dialog. This is the full-size treatment.
 */
function UnlockAnnouncement({ milestone, remaining, onNext, onMinimise }: AnnouncementProps) {
  const feature = milestone?.feature;

  return (
    <Dialog open={!!feature} onOpenChange={(open) => !open && onMinimise()}>
      {milestone && feature && (
        <DialogContent
          aria-describedby={undefined}
          // The shared DialogContent ships an X in the corner; this surface
          // minimises rather than closes, so the default control is hidden and
          // replaced in the banner. Only the built-in button is a direct child,
          // so the selector cannot catch the body's minimise button.
          className="max-w-[560px] gap-0 overflow-hidden rounded-xl border-border bg-surface p-0 shadow-[0_40px_80px_-30px_rgba(24,18,12,0.6)] [&>button]:hidden"
        >
          {/* sr-only title satisfies radix's a11y requirement; the visible name
              lives in the banner. */}
          <DialogTitle className="sr-only">{feature.name}</DialogTitle>
          {/* Keyed on the milestone so advancing the queue remounts the subtree
              and every entrance animation runs again. */}
          <AnnouncementBody
            key={milestone.session}
            milestone={milestone}
            feature={feature}
            remaining={remaining}
            onNext={onNext}
            onMinimise={onMinimise}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

/**
 * App surface: the same announcement, but confined to the phone screen. It is
 * absolutely positioned inside the phone frame (whose screen div is
 * `overflow-hidden`), so it expands to a phone-sized sheet over the timeline
 * rather than taking over the whole browser viewport like the web dialog.
 */
function AppAnnouncement({ milestone, remaining, onNext, onMinimise }: AnnouncementProps) {
  const feature = milestone?.feature;
  if (!milestone || !feature) return null;

  return (
    <div className="absolute inset-0 z-30">
      <button
        type="button"
        aria-label="Minimise"
        onClick={onMinimise}
        className="ft-fade-in absolute inset-0 cursor-default bg-black/55"
        style={{ backdropFilter: "blur(2px)" }}
      />
      <div className="ft-pop absolute inset-x-3 bottom-6 top-6 flex flex-col overflow-hidden rounded-[26px] bg-surface shadow-[0_24px_50px_-12px_rgba(0,0,0,0.6)]">
        <AnnouncementBody
          key={milestone.session}
          milestone={milestone}
          feature={feature}
          remaining={remaining}
          onNext={onNext}
          onMinimise={onMinimise}
          compact
        />
      </div>
    </div>
  );
}

/**
 * Scoped keyframes for the announcement. Prototypes must not touch
 * `src/styles.css`, so the motion this screen owns is declared here and
 * namespaced `ft-`. Every animation resolves to the resting state, so
 * disabling them under reduced motion is safe.
 */
function MotionKeyframes() {
  return (
    <style>{`
      @keyframes ft-shine { from { transform: translateX(-140%) } to { transform: translateX(420%) } }
      @keyframes ft-burst { from { transform: scale(.55); opacity: .6 } to { transform: scale(2.6); opacity: 0 } }
      @keyframes ft-reveal {
        from { filter: grayscale(1) contrast(.94); transform: scale(1.08) }
        to   { filter: grayscale(0) contrast(1);   transform: scale(1) }
      }
      @keyframes ft-rise-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
      @keyframes ft-pop { from { opacity: 0; transform: translateY(10px) scale(.94) } to { opacity: 1; transform: translateY(0) scale(1) } }
      @keyframes ft-fade-in { from { opacity: 0 } to { opacity: 1 } }

      .ft-banner { background: linear-gradient(100deg, oklch(0.72 0.21 45), oklch(0.62 0.22 28)); }
      .ft-shine { animation: ft-shine 2.4s ease-in-out .35s infinite; }
      .ft-burst { animation: ft-burst 1.6s ease-out .2s 2; }
      .ft-reveal { animation: ft-reveal 1s cubic-bezier(.2,.7,.3,1) both; }
      .ft-rise-in { animation: ft-rise-in .45s ease both; }
      .ft-pop { animation: ft-pop .34s cubic-bezier(.2,.7,.3,1) both; }
      .ft-fade-in { animation: ft-fade-in .25s ease both; }

      @media (prefers-reduced-motion: reduce) {
        .ft-shine, .ft-burst, .ft-reveal, .ft-rise-in, .ft-pop, .ft-fade-in { animation: none }
        .ft-shine, .ft-burst { opacity: 0 }
      }
    `}</style>
  );
}

/* ===== Baseline figure =====
   Session 10's artwork. Not a photograph and not a person — an outlined body
   the athlete can read themselves into, ringed with the four things a baseline
   gives them: goals, measurement, tracking and paths.

   Drawn rather than photographed because it has to survive a 40px thumbnail
   and a 560px announcement without a second asset. */

const BASELINE_MARKS: { icon: LucideIcon; label: string }[] = [
  { icon: Target, label: "Goals" },
  { icon: Ruler, label: "Measurement" },
  { icon: Activity, label: "Tracking" },
  { icon: Route, label: "Paths" },
];

/** A lucide glyph placed at a point in the parent SVG's coordinate space. */
function Glyph({
  icon: Icon,
  x,
  y,
  size = 16,
  color = "var(--primary)",
}: {
  icon: LucideIcon;
  x: number;
  y: number;
  size?: number;
  color?: string;
}) {
  return (
    <g transform={`translate(${x - size / 2},${y - size / 2})`} style={{ color }}>
      <Icon width={size} height={size} strokeWidth={2} />
    </g>
  );
}

/** The body itself — stroked segments, deliberately mannequin rather than human. */
function BodyOutline({
  stroke,
  strokeWidth = 6,
  opacity = 1,
}: {
  stroke: string;
  strokeWidth?: number;
  opacity?: number;
}) {
  return (
    <g
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    >
      <circle cx="0" cy="-78" r="13" />
      <path d="M0,-65 L0,-58" />
      <path d="M-22,-56 L22,-56 L17,-8 L-17,-8 Z" />
      <path d="M-22,-54 L-34,-18 L-31,14" />
      <path d="M22,-54 L34,-18 L31,14" />
      <path d="M-13,-8 L-16,44 L-13,88" />
      <path d="M13,-8 L16,44 L13,88" />
    </g>
  );
}

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/* Drawn on a 420×240 canvas with `slice`, so each surface crops it
   differently: the grid card loses ~30px from each side, the announcement ~55px
   top and bottom, and the 40px app thumbnail keeps only the middle square.
   Everything that has to survive therefore lives inside x 95–325, y 58–182, and
   nothing load-bearing goes below y 172 where the card's scrim begins.

   The body is the source; the four things a baseline gives you — goals,
   measurement, tracking, paths — hang off it on their own orbit. */

const SAFE = { cx: 210, cy: 116 };

function BaselineFigure() {
  const marks = [
    { ...BASELINE_MARKS[0], x: 124, y: 76, node: [-14, -34] },
    { ...BASELINE_MARKS[1], x: 296, y: 74, node: [13, -19] },
    { ...BASELINE_MARKS[2], x: 300, y: 150, node: [10, 27] },
    { ...BASELINE_MARKS[3], x: 120, y: 152, node: [-10, 27] },
  ];

  return (
    <svg viewBox="0 0 420 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <defs>
        <radialGradient id="ft-nd-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.34" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        <filter id="ft-nd-blur" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect width="420" height="240" fill={INK} />
      <ellipse cx={SAFE.cx} cy={SAFE.cy} rx="140" ry="104" fill="url(#ft-nd-glow)" />
      <ellipse
        cx={SAFE.cx}
        cy={SAFE.cy}
        rx="108"
        ry="72"
        fill="none"
        stroke="rgba(255,255,255,0.1)"
        strokeDasharray="4 7"
      />

      {marks.map((m) => (
        <path
          key={`link-${m.label}`}
          d={`M${SAFE.cx + m.node[0]},${SAFE.cy + m.node[1]} L${m.x},${m.y}`}
          stroke="rgba(255,255,255,0.24)"
          strokeWidth="1"
        />
      ))}

      <g transform={`translate(${SAFE.cx},${SAFE.cy}) scale(0.62)`}>
        <g filter="url(#ft-nd-blur)" opacity="0.7">
          <BodyOutline stroke="var(--primary)" strokeWidth={9} />
        </g>
        <BodyOutline stroke="var(--primary)" strokeWidth={7} />
      </g>

      {marks.map((m) => (
        <g key={m.label}>
          <circle
            cx={SAFE.cx + m.node[0]}
            cy={SAFE.cy + m.node[1]}
            r="4.5"
            fill="#fff"
            stroke={INK}
            strokeWidth="1.5"
          />
          <circle
            cx={m.x}
            cy={m.y}
            r="18"
            fill={INK}
            stroke="var(--primary)"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <Glyph icon={m.icon} x={m.x} y={m.y} size={16} />
          <text
            x={m.x}
            y={m.y + 31}
            textAnchor="middle"
            fill="rgba(255,255,255,0.62)"
            fontSize="8"
            fontFamily={MONO}
            letterSpacing="0.16em"
          >
            {m.label.toUpperCase()}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ===== Milestone art =====
   Each milestone has a photograph registered in `@/lib/pictures`. Unlocked
   milestones render it in full colour; locked ones render the same frame in
   greyscale, so an athlete can see the reward before it is theirs.

   If the file has not been dropped into `public/images/first-ten/` yet, the
   card falls back to generated Stride-native artwork drawn from the athlete's
   own ten sessions — the pace band, the repeated route, the fortnight
   comparison and the baseline shape. */

const MILESTONE_PICTURE: Record<Exclude<MilestoneKey, "baseline">, PictureId> = {
  pace: "first-ten-pace",
  route: "first-ten-route",
  fortnight: "first-ten-fortnight",
};

function MilestoneArt({ kind, unlocked }: { kind: MilestoneKey; unlocked: boolean }) {
  const [failed, setFailed] = useState(false);

  // The baseline is the athlete, not a photograph of one — it is always drawn.
  if (kind === "baseline") {
    return (
      <div
        className={cn(
          "h-full w-full transition-[filter] duration-500",
          unlocked ? "grayscale-0" : "grayscale",
        )}
      >
        <BaselineFigure />
      </div>
    );
  }

  const picture = getPicture(MILESTONE_PICTURE[kind]);

  if (failed) {
    return (
      <div className={cn("h-full w-full", !unlocked && "grayscale")}>
        <MilestoneVisual kind={kind} />
      </div>
    );
  }

  return (
    <img
      src={picture.src}
      alt={picture.alt}
      onError={() => setFailed(true)}
      style={{ objectPosition: picture.focus }}
      className={cn(
        "h-full w-full object-cover transition-[filter] duration-500",
        unlocked ? "grayscale-0" : "grayscale",
      )}
    />
  );
}

const INK = "#1e1a17";

function MilestoneVisual({ kind }: { kind: MilestoneKey }) {
  if (kind === "route") {
    return (
      <RouteMap
        seed={41}
        width={420}
        height={240}
        variant="dark"
        showScale={false}
        className="h-full w-full"
      />
    );
  }
  if (kind === "pace") return <PaceBandVisual />;
  if (kind === "fortnight") return <FortnightVisual />;
  return <BaselineVisual />;
}

function PaceBandVisual() {
  const secs = SESSIONS.map((s) => paceSeconds(s.pace));
  const max = Math.max(...secs);
  const min = Math.min(...secs);
  const y = (v: number) => 40 + ((v - min) / (max - min)) * 150;
  const bandTop = y(paceSeconds("6:22"));
  const bandBottom = y(paceSeconds("6:41"));

  return (
    <svg viewBox="0 0 420 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="420" height="240" fill={INK} />
      {[60, 100, 140, 180].map((gy) => (
        <line key={gy} x1="0" y1={gy} x2="420" y2={gy} stroke="rgba(255,255,255,0.06)" />
      ))}
      <rect
        x="0"
        y={bandTop}
        width="420"
        height={bandBottom - bandTop}
        fill="var(--primary)"
        fillOpacity="0.16"
      />
      <line
        x1="0"
        y1={bandTop}
        x2="420"
        y2={bandTop}
        stroke="var(--primary)"
        strokeOpacity="0.5"
        strokeDasharray="4 5"
      />
      <line
        x1="0"
        y1={bandBottom}
        x2="420"
        y2={bandBottom}
        stroke="var(--primary)"
        strokeOpacity="0.5"
        strokeDasharray="4 5"
      />
      <polyline
        points={secs.map((v, i) => `${28 + i * 40},${y(v)}`).join(" ")}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {secs.map((v, i) => (
        <circle key={i} cx={28 + i * 40} cy={y(v)} r="3.5" fill="var(--primary)" />
      ))}
    </svg>
  );
}

function FortnightVisual() {
  // Weekly volume: the first week against the fortnight that follows.
  const bars = [8.7, 12.6, 14.4, 15.5, 16.9];
  const max = Math.max(...bars);
  return (
    <svg viewBox="0 0 420 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="420" height="240" fill={INK} />
      {bars.map((v, i) => {
        const h = (v / max) * 150;
        const recent = i >= bars.length - 2;
        return (
          <g key={i}>
            <rect
              x={40 + i * 72}
              y={30}
              width="44"
              height={150}
              rx="4"
              fill="rgba(255,255,255,0.05)"
            />
            <rect
              x={40 + i * 72}
              y={30 + (150 - h)}
              width="44"
              height={h}
              rx="4"
              fill="var(--primary)"
              fillOpacity={recent ? 1 : 0.32}
            />
          </g>
        );
      })}
      <line x1="24" y1="182" x2="396" y2="182" stroke="rgba(255,255,255,0.14)" />
    </svg>
  );
}

function BaselineVisual() {
  // Five-axis shape drawn from the ten sessions: distance, pace,
  // consistency, longest effort, weekly volume.
  const values = [0.72, 0.64, 0.88, 0.58, 0.8];
  const cx = 210;
  const cy = 88;
  const r = 70;
  const point = (v: number, i: number) => {
    const a = (Math.PI * 2 * i) / values.length - Math.PI / 2;
    return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
  };
  const poly = values.map((v, i) => point(v, i).join(",")).join(" ");
  const ring = (scale: number) => values.map((_, i) => point(scale, i).join(",")).join(" ");

  return (
    <svg viewBox="0 0 420 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="420" height="240" fill={INK} />
      {[0.35, 0.7, 1].map((s) => (
        <polygon
          key={s}
          points={ring(s)}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
      ))}
      {values.map((_, i) => {
        const [x, y] = point(1, i);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,0.08)" />;
      })}
      <polygon
        points={poly}
        fill="var(--primary)"
        fillOpacity="0.28"
        stroke="var(--primary)"
        strokeWidth="2"
      />
      {values.map((v, i) => {
        const [x, y] = point(v, i);
        return <circle key={i} cx={x} cy={y} r="3.5" fill="var(--primary)" />;
      })}
    </svg>
  );
}

/* ===== App surface ===== */

function AppPath({
  n,
  onLog,
  announcement,
}: {
  n: number;
  onLog: () => void;
  announcement: AnnouncementProps;
}) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Kicker>iOS · Home screen</Kicker>
        <h2 className="font-display text-3xl font-bold leading-tight">Your path, in the pocket.</h2>
        <p className="max-w-[44ch] text-sm leading-6 text-muted-foreground">
          Dark timeline. Milestones rendered as cards along a vertical thread. Recorded sessions
          carry weight; upcoming ones stay dim.
        </p>
      </div>

      <PhoneFrame overlay={<AppAnnouncement {...announcement} />}>
        <AppTimeline n={n} onLog={onLog} />
      </PhoneFrame>
    </section>
  );
}

function PhoneFrame({
  children,
  overlay,
}: {
  children: React.ReactNode;
  overlay?: React.ReactNode;
}) {
  return (
    <div className="relative mx-auto w-[352px] max-w-full rounded-[46px] bg-[#0f0d0b] p-[11px] shadow-[0_30px_60px_-20px_rgba(20,15,10,0.5)]">
      <div className="absolute left-1/2 top-5 z-10 h-6 w-[104px] -translate-x-1/2 rounded-full bg-black" />
      {/* `relative` so the announcement overlay positions against the screen,
          and `overflow-hidden` clips it to the phone. */}
      <div className="relative h-[720px] overflow-hidden rounded-[38px] bg-[#141310]">
        {children}
        {overlay}
      </div>
    </div>
  );
}

function AppTimeline({ n, onLog }: { n: number; onLog: () => void }) {
  const complete = n >= TOTAL;

  return (
    <div className="flex h-full flex-col text-white">
      <div className="flex shrink-0 items-center justify-between px-6 pb-1.5 pt-3.5 text-sm font-semibold">
        <span className="num">9:41</span>
        <span className="tracking-[0.18em] text-white/50">•••</span>
      </div>

      <div className="shrink-0 px-5 pb-3.5 pt-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
          The First Ten
        </div>
        <div className="stat-num mt-1 text-3xl font-bold leading-tight">
          Session <span className="text-primary">{pad(n)}</span> / {TOTAL}
        </div>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-5 pb-5 pt-1.5">
        <div className="relative">
          <div className="absolute bottom-2.5 left-[18px] top-2.5 w-px bg-white/15" />
          {SESSIONS.map((s, i) => {
            const num = i + 1;
            const recorded = num <= n;
            const milestone = MILESTONE_BY_SESSION.get(num);
            const isUnlock = recorded && !!milestone;
            const isNext = !recorded && num === n + 1;
            const dim = !recorded && num > n + 1;

            return (
              <div key={s.id} className="relative z-[1] flex items-start gap-3.5">
                <div className="flex w-[38px] shrink-0 justify-center">
                  <div
                    className={cn(
                      "grid shrink-0 place-items-center rounded-full",
                      isUnlock &&
                        "mt-2 h-6 w-6 bg-primary shadow-[0_0_0_5px_color-mix(in_srgb,var(--primary)_20%,transparent)]",
                      !isUnlock && recorded && "mt-0.5 h-6 w-6 bg-white",
                      isNext && "mt-0.5 h-6 w-6 border-2 border-primary bg-[#141310]",
                      dim && "mt-1 h-5 w-5 border border-white/25 bg-[#141310]",
                    )}
                  >
                    {isUnlock && <Star className="h-3 w-3 fill-white text-white" />}
                  </div>
                </div>

                <div className="min-w-0 flex-1 pb-4">
                  {isUnlock && milestone ? (
                    <div className="relative h-[118px] overflow-hidden rounded-lg">
                      <MilestoneArt kind={milestone.key} unlocked />
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(15,11,7,0.15) 20%, rgba(15,11,7,0.55) 55%, rgba(15,11,7,0.9) 100%)",
                        }}
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                          Session {pad(num)} · Unlock
                        </div>
                        <div className="font-display text-lg font-bold leading-tight text-white">
                          {milestone.title}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-2.5">
                        <span
                          className={cn(
                            "font-mono text-[11px] tracking-[0.14em]",
                            dim ? "text-white/30" : isNext ? "text-primary" : "text-white/50",
                          )}
                        >
                          {s.id}
                        </span>
                        <span className="num text-xs text-white/55">
                          {recorded ? `${s.km.toFixed(1)}km · ${s.pace}` : ""}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "mt-0.5 font-display text-base leading-snug",
                          recorded ? "text-white" : dim ? "text-white/25" : "text-white/60",
                        )}
                      >
                        {recorded ? s.place : isNext ? "Not yet recorded" : "Upcoming"}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="shrink-0 bg-gradient-to-b from-transparent to-[#141310] px-5 pb-3 pt-3">
        <Button
          onClick={onLog}
          disabled={complete}
          className={cn(
            "h-auto w-full flex-col gap-0.5 rounded-xl py-3 disabled:opacity-70",
            complete && "bg-white/15 text-white hover:bg-white/15",
          )}
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-80">
            {complete ? "Complete" : "Record"}
          </span>
          <span className="font-display text-lg font-bold leading-tight">
            {complete ? (
              "All ten complete"
            ) : (
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" /> Log a session
              </span>
            )}
          </span>
        </Button>
      </div>
    </div>
  );
}
