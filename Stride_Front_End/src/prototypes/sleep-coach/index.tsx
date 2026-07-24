import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlarmClock,
  BedDouble,
  Brain,
  Check,
  Clock,
  Coffee,
  Moon,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Thermometer,
  TrendingDown,
  Waves,
  Wine,
  Zap,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ACTIVITIES, ME } from "@/lib/mock-data";
import { AppShell } from "@/components/AppShell";
import { Stat } from "@/components/Stat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Annotator } from "../_annotator/Annotator";

/* ------------------------------------------------------------------ */
/* Sleep data — synthesized deterministically from the athlete's own   */
/* training history so the coach can point at real cause and effect.   */
/* ------------------------------------------------------------------ */

// Mock data is anchored to 23 Apr 2026, so "this morning" is that date.
const MOCK_NOW = Date.parse("2026-04-23T07:30:00.000Z");
const NIGHTS = 14;
const DAY_MS = 86_400_000;

// Bedtimes are stored as minutes after 20:00 so late nights stay monotonic.
const CLOCK_ORIGIN_MIN = 20 * 60;
const LATE_THRESHOLD_MIN = 195; // 23:15
const TARGET_SLEEP_MIN = 480; // 8h
const DEEP_TARGET_MIN = 85;

// Deep burnt orange for the last-night card — same hue as the brand primary,
// dropped in lightness so white text and the stage colours still read on it.
const NIGHT_CARD_BG = "oklch(0.38 0.13 42)";

const STAGES = [
  { key: "deepMin", label: "Deep", color: "oklch(0.42 0.11 264)" },
  { key: "remMin", label: "REM", color: "oklch(0.60 0.12 232)" },
  { key: "lightMin", label: "Light", color: "oklch(0.79 0.06 246)" },
  { key: "awakeMin", label: "Awake", color: "oklch(0.72 0.09 62)" },
] as const;

type Night = {
  idx: number;
  wakeMs: number;
  label: string;
  bedMin: number;
  wakeMin: number;
  totalMin: number;
  deepMin: number;
  remMin: number;
  lightMin: number;
  awakeMin: number;
  score: number;
  loadKm: number;
  eveningSession: boolean;
};

function rnd(seed: number) {
  let current = seed;
  return () => {
    current = (current * 9301 + 49297) % 233280;
    return current / 233280;
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Distance the athlete covered per calendar day, plus whether they trained in the evening. */
function trainingByDay() {
  const map = new Map<string, { km: number; evening: boolean }>();
  for (const a of ACTIVITIES) {
    if (a.athleteId !== ME.id) continue;
    const d = new Date(a.date);
    const key = dayKey(d);
    const entry = map.get(key) ?? { km: 0, evening: false };
    // Rides cover more ground for the same strain — normalize before summing.
    entry.km += a.sport === "Ride" ? a.distanceKm / 2.5 : a.distanceKm;
    if (d.getHours() >= 17) entry.evening = true;
    map.set(key, entry);
  }
  return map;
}

function buildNights(): Night[] {
  const training = trainingByDay();
  const out: Night[] = [];

  for (let i = 0; i < NIGHTS; i++) {
    const r = rnd(i * 37 + 11);
    const wakeMs = MOCK_NOW - (NIGHTS - 1 - i) * DAY_MS;
    // The session that shapes a night happens on the *previous* calendar day.
    const session = training.get(dayKey(new Date(wakeMs - DAY_MS))) ?? { km: 0, evening: false };

    // Bedtime drifts night to night (life, not just training) and slips further
    // after an evening session, so both groups have nights in them.
    let bedMin = 146 + r() * 72;
    if (session.evening) bedMin += 44 + r() * 30;
    if (session.km > 14) bedMin += 12;
    bedMin = Math.round(bedMin);

    const wakeMin = Math.round(626 + r() * 22); // ~06:26–06:48
    const latency = 9 + (session.evening ? 15 : 0) + r() * 9;
    const awakeMin = Math.round(7 + (session.evening ? 17 : 0) + r() * 13);
    const totalMin = Math.max(300, Math.round(wakeMin - bedMin - latency - awakeMin));

    // Deep sleep is front-loaded in the night, so a late bedtime cuts into it first.
    const lateHours = Math.max(0, bedMin - LATE_THRESHOLD_MIN) / 60;
    const deepMin = Math.round(
      totalMin * clamp(0.205 - lateHours * 0.058 - r() * 0.018, 0.07, 0.24),
    );
    const remMin = Math.round(totalMin * (0.205 + r() * 0.035));
    const lightMin = totalMin - deepMin - remMin;

    const score = Math.round(
      clamp((totalMin / TARGET_SLEEP_MIN) * 45, 0, 45) +
        clamp((deepMin / DEEP_TARGET_MIN) * 30, 0, 30) +
        clamp(25 - awakeMin * 0.55, 0, 25),
    );

    out.push({
      idx: i,
      wakeMs,
      label: new Date(wakeMs).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" }),
      bedMin,
      wakeMin,
      totalMin,
      deepMin,
      remMin,
      lightMin,
      awakeMin,
      score,
      loadKm: Math.round(session.km * 10) / 10,
      eveningSession: session.evening,
    });
  }
  return out;
}

const fmtClock = (minAfter8pm: number) => {
  const t = Math.round(CLOCK_ORIGIN_MIN + minAfter8pm) % 1440;
  return `${Math.floor(t / 60)
    .toString()
    .padStart(2, "0")}:${(t % 60).toString().padStart(2, "0")}`;
};
const fmtHm = (min: number) => `${Math.floor(min / 60)}h ${Math.round(min % 60)}m`;

function summarize(nights: Night[]) {
  const last = nights[nights.length - 1];
  const avg = (pick: (n: Night) => number) =>
    nights.reduce((s, n) => s + pick(n), 0) / nights.length;

  const late = nights.filter((n) => n.bedMin > LATE_THRESHOLD_MIN);
  const onTime = nights.filter((n) => n.bedMin <= LATE_THRESHOLD_MIN);
  const deepLate = late.length ? late.reduce((s, n) => s + n.deepMin, 0) / late.length : 0;
  const deepOnTime = onTime.length ? onTime.reduce((s, n) => s + n.deepMin, 0) / onTime.length : 0;

  const beds = nights.map((n) => n.bedMin);
  const debtMin = nights.reduce((s, n) => s + Math.max(0, TARGET_SLEEP_MIN - n.totalMin), 0);

  // Readiness leans on the last three nights, weighted toward last night —
  // that's the one that governs how today's session will actually feel.
  const weights = [0.2, 0.3, 0.5];
  const recent = nights.slice(-3);
  const readiness = Math.round(
    clamp(
      recent.reduce((sum, n, i) => sum + n.score * weights[i], 0),
      0,
      100,
    ),
  );

  return {
    last,
    avgScore: Math.round(avg((n) => n.score)),
    avgTotal: Math.round(avg((n) => n.totalMin)),
    avgDeep: Math.round(avg((n) => n.deepMin)),
    debtMin,
    lateCount: late.length,
    deepLate: Math.round(deepLate),
    deepOnTime: Math.round(deepOnTime),
    deepGap: Math.round(deepOnTime - deepLate),
    bedSpreadMin: Math.round(Math.max(...beds) - Math.min(...beds)),
    medianBed: Math.round([...beds].sort((a, b) => a - b)[Math.floor(beds.length / 2)]),
    readiness,
    eveningCount: nights.filter((n) => n.eveningSession).length,
  };
}

/* ------------------------------------------------------------------ */
/* Conversation model                                                  */
/* ------------------------------------------------------------------ */

type Attachment = "insight" | "window" | "checklist" | "load" | "substances" | "stages";

type Msg = {
  id: string;
  role: "coach" | "athlete";
  text: string;
  attachment?: Attachment;
};

type Reply = { text: string; attachment?: Attachment; chips: string[] };

const ALL_CHIPS = [
  "Why am I still tired?",
  "When should I go to bed?",
  "Build me a wind-down routine",
  "How is training affecting my sleep?",
  "Does alcohol or caffeine matter?",
  "What did last night actually look like?",
];

export default function SleepCoachPrototype() {
  const nights = useMemo(() => buildNights(), []);
  const s = useMemo(() => summarize(nights), [nights]);

  const [messages, setMessages] = useState<Msg[]>(() => [
    {
      id: "m0",
      role: "coach",
      text: `Morning, ${ME.name.split(" ")[0]}. I've read the last ${NIGHTS} nights against your training log. You're getting ${fmtHm(s.avgTotal)} a night, which is workable — but only ${s.avgDeep} min of deep sleep, and it collapses on the nights you get to bed late.`,
      attachment: "insight",
    },
  ]);
  const [chips, setChips] = useState<string[]>(ALL_CHIPS.slice(0, 3));
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [planAdded, setPlanAdded] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const scrollRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const recommendedBed = clamp(s.medianBed - 35, 130, LATE_THRESHOLD_MIN - 20);

  function replyFor(input: string): Reply {
    const q = input.toLowerCase();
    const has = (...terms: string[]) => terms.some((t) => q.includes(t));

    if (has("tired", "fatigue", "exhausted", "flat", "sluggish"))
      return {
        text: `Sleep debt is ${fmtHm(s.debtMin)} across ${NIGHTS} nights, but the sharper signal is depth: you're averaging ${s.avgDeep} min of deep sleep against the ${DEEP_TARGET_MIN}–95 min an endurance block wants. Deep sleep is when growth hormone clears the damage from your sessions — short-changing it is why the legs feel stale even after 7 hours in bed.`,
        attachment: "stages",
        chips: [
          "When should I go to bed?",
          "How is training affecting my sleep?",
          "Build me a wind-down routine",
        ],
      };

    if (has("bed", "bedtime", "when should i", "what time", "window", "schedule"))
      return {
        text: `Your bedtime swings ${fmtHm(s.bedSpreadMin)} across the fortnight — that's the variable I'd fix first. Anchor lights-out at ${fmtClock(recommendedBed)} and keep your ${fmtClock(s.last.wakeMin)} wake time fixed, weekends included. A stable wake time is what actually entrains the rhythm; bedtime follows it.`,
        attachment: "window",
        chips: [
          "Build me a wind-down routine",
          "Does alcohol or caffeine matter?",
          "Why am I still tired?",
        ],
      };

    if (has("routine", "wind-down", "wind down", "ritual", "habit", "before bed", "checklist"))
      return {
        text: `Here's a 45-minute wind-down built around your evenings. It's deliberately short — the goal is a repeatable sequence your body reads as a cue, not a wellness project. Tick what you'll commit to and I'll hold you to it tonight.`,
        attachment: "checklist",
        chips: [
          "When should I go to bed?",
          "How is training affecting my sleep?",
          "Does alcohol or caffeine matter?",
        ],
      };

    if (has("training", "session", "workout", "run", "ride", "load", "hard", "affect"))
      return {
        text: `${s.eveningCount} of your last ${NIGHTS} sessions finished after 17:00, and every one of them pushed bedtime past ${fmtClock(LATE_THRESHOLD_MIN)}. On those nights you averaged ${s.deepLate} min of deep sleep versus ${s.deepOnTime} min on the others — a ${s.deepGap} min swing. The session isn't the problem; the core temperature and adrenaline it leaves behind is. Move the hard efforts to morning where the calendar allows, and cap evening intensity at endurance pace.`,
        attachment: "load",
        chips: [
          "When should I go to bed?",
          "Build me a wind-down routine",
          "Why am I still tired?",
        ],
      };

    if (has("alcohol", "caffeine", "coffee", "beer", "wine", "drink", "nutrition", "eat", "meal"))
      return {
        text: `Both matter, and both are timing problems rather than quantity problems. Work backwards from your ${fmtClock(recommendedBed)} anchor:`,
        attachment: "substances",
        chips: [
          "Build me a wind-down routine",
          "When should I go to bed?",
          "How is training affecting my sleep?",
        ],
      };

    if (has("last night", "stages", "deep", "rem", "breakdown", "score"))
      return {
        text: `Last night scored ${s.last.score}. You were in bed at ${fmtClock(s.last.bedMin)}, up at ${fmtClock(s.last.wakeMin)}, ${fmtHm(s.last.totalMin)} asleep with ${s.last.awakeMin} min awake. Deep came in at ${s.last.deepMin} min${s.last.deepMin < DEEP_TARGET_MIN ? ` — ${DEEP_TARGET_MIN - s.last.deepMin} min short` : " — right where it should be"}.`,
        attachment: "stages",
        chips: [
          "Why am I still tired?",
          "When should I go to bed?",
          "How is training affecting my sleep?",
        ],
      };

    if (has("nap"))
      return {
        text: `A nap is a legitimate tool while you're carrying ${fmtHm(s.debtMin)} of debt — keep it to 20 minutes before 15:00, or go a full 90 to complete a cycle. Anything in between drops you into deep sleep and you'll wake groggy, and a late nap will bleed pressure away from tonight.`,
        chips: [
          "When should I go to bed?",
          "Build me a wind-down routine",
          "Why am I still tired?",
        ],
      };

    if (has("screen", "phone", "blue light", "tv", "laptop"))
      return {
        text: `Screens cost you twice: the light suppresses melatonin, but the content is the bigger thief — it keeps arousal high past the point where sleep pressure should be winning. Phone out of the bedroom from ${fmtClock(recommendedBed - 45)}. If you want the alarm, use a physical one.`,
        attachment: "checklist",
        chips: [
          "Build me a wind-down routine",
          "When should I go to bed?",
          "Does alcohol or caffeine matter?",
        ],
      };

    if (has("temperature", "hot", "cold", "room", "shower"))
      return {
        text: `Aim for 17–19°C in the room. The mechanism is core temperature drop — a warm shower 90 minutes before bed works because of the rebound cooling afterwards, not the warmth itself. That's also why a hard evening session delays sleep onset: you're going to bed still shedding heat.`,
        chips: [
          "Build me a wind-down routine",
          "How is training affecting my sleep?",
          "When should I go to bed?",
        ],
      };

    if (has("travel", "jet lag", "race", "flight", "away"))
      return {
        text: `For a race trip, shift your anchor 30 minutes per day in the destination's direction starting three days out, and get outdoor light within an hour of waking once you land. Don't chase the lost night before the race — two solid nights before it matter more than the one immediately prior.`,
        chips: [
          "When should I go to bed?",
          "Build me a wind-down routine",
          "Why am I still tired?",
        ],
      };

    return {
      text: `I can work with that. What I can see from your data: ${fmtHm(s.debtMin)} of sleep debt, deep sleep averaging ${s.avgDeep} min, and bedtime drifting across a ${fmtHm(s.bedSpreadMin)} range. The bedtime drift is the thread I'd pull first — pick a direction and I'll get specific.`,
      chips: [
        "When should I go to bed?",
        "Why am I still tired?",
        "How is training affecting my sleep?",
      ],
    };
  }

  function send(input: string) {
    const text = input.trim();
    if (!text || thinking) return;
    const stamp = messages.length;
    setMessages((m) => [...m, { id: `u${stamp}`, role: "athlete", text }]);
    setDraft("");
    setChips([]);
    setThinking(true);

    const reply = replyFor(text);
    timers.current.push(
      window.setTimeout(() => {
        setMessages((m) => [
          ...m,
          { id: `c${stamp}`, role: "coach", text: reply.text, attachment: reply.attachment },
        ]);
        setChips(reply.chips);
        setThinking(false);
      }, 750),
    );
  }

  function acceptPlan() {
    setPlanAdded(true);
    setMessages((m) => [
      ...m,
      {
        id: `c-plan-${m.length}`,
        role: "coach",
        text: `Locked in. Lights out ${fmtClock(recommendedBed)}, alarm ${fmtClock(s.last.wakeMin)} — it's on your plan for tonight and I'll check the result against it in the morning.`,
      },
    ]);
    setChips(["Build me a wind-down routine", "Does alcohol or caffeine matter?"]);
  }

  function toggleCheck(i: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function renderAttachment(a: Attachment) {
    switch (a) {
      case "insight":
        return <InsightCard s={s} />;
      case "window":
        return (
          <WindowCard
            bed={recommendedBed}
            wake={s.last.wakeMin}
            current={s.medianBed}
            added={planAdded}
            onAdd={acceptPlan}
          />
        );
      case "checklist":
        return <ChecklistCard bed={recommendedBed} checked={checked} onToggle={toggleCheck} />;
      case "load":
        return <LoadCard nights={nights} s={s} />;
      case "substances":
        return <SubstanceCard bed={recommendedBed} />;
      case "stages":
        return <StagesCard night={s.last} />;
    }
  }

  return (
    <>
      {import.meta.env.DEV && <Annotator />}
      <AppShell>
        {/* Page header */}
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Recovery
              </span>
              <Badge variant="outline" className="font-mono text-[10px] tracking-[0.14em]">
                BETA
              </Badge>
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Sleep coach</h1>
            <p className="mt-1 max-w-2xl text-muted-foreground">
              Your sleep read against your training log, and a coach that tells you what to change
              tonight.
            </p>
          </div>
          <button className="flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm hover:bg-muted">
            <RefreshCw className="h-4 w-4" /> Re-sync
          </button>
        </div>

        <div className="my-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          <Stat label="Last night" value={fmtHm(s.last.totalMin)} />
          <Stat label="Sleep score" value={s.last.score} unit={`/100`} emphasis />
          <Stat label="Sleep debt · 14n" value={fmtHm(s.debtMin)} />
          <Stat label="Avg deep" value={s.avgDeep} unit="min" />
        </div>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_380px]">
          {/* ---------------- Chat ---------------- */}
          <section className="flex h-[640px] flex-col overflow-hidden rounded-xl border border-border bg-surface">
            <header className="flex items-center gap-3 border-b border-border px-5 py-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-secondary text-secondary-foreground">
                <Moon className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <div className="font-display text-sm font-semibold">Sleep coach</div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {NIGHTS} nights analysed · synced 07:12
                </div>
              </div>
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-pr" /> Live
              </span>
            </header>

            <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {messages.map((m) =>
                m.role === "coach" ? (
                  <div key={m.id} className="flex gap-3">
                    <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                      <Moon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="max-w-[92%] rounded-xl rounded-tl-sm border border-border bg-surface-2 px-4 py-3 text-sm leading-relaxed">
                        {m.text}
                      </div>
                      {m.attachment && renderAttachment(m.attachment)}
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="flex justify-end gap-3">
                    <div className="max-w-[80%] rounded-xl rounded-tr-sm bg-secondary px-4 py-3 text-sm leading-relaxed text-secondary-foreground">
                      {m.text}
                    </div>
                    <img
                      src={ME.avatar}
                      alt={ME.name}
                      className="mt-0.5 h-8 w-8 shrink-0 rounded-full object-cover"
                    />
                  </div>
                ),
              )}

              {thinking && (
                <div className="flex gap-3">
                  <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                    <Moon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl rounded-tl-sm border border-border bg-surface-2 px-4 py-4">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground"
                        style={{ animationDelay: `${i * 160}ms` }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <footer className="border-t border-border px-5 py-4">
              {chips.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {chips.map((c) => (
                    <button
                      key={c}
                      onClick={() => send(c)}
                      className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Sparkles className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ask about naps, caffeine, travel, evening sessions…"
                    className="h-10 w-full rounded-md border border-border bg-background pl-10 pr-3 text-sm outline-none focus:border-foreground/30"
                  />
                </div>
                <Button type="submit" size="icon" disabled={!draft.trim() || thinking}>
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            </footer>
          </section>

          {/* ---------------- Rails ---------------- */}
          <aside className="space-y-5">
            <div
              className="rounded-xl p-5 text-secondary-foreground"
              style={{ background: NIGHT_CARD_BG }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-70">
                  Last night
                </span>
                <span className="font-mono text-[10px] opacity-70">
                  {fmtClock(s.last.bedMin)} → {fmtClock(s.last.wakeMin)}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="stat-num text-4xl">{s.last.score}</span>
                <span className="text-xs opacity-70">/ 100 · {fmtHm(s.last.totalMin)} asleep</span>
              </div>
              <StageBar night={s.last} />
              <ul className="mt-4 space-y-1.5">
                {STAGES.map((st) => (
                  <li key={st.key} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-sm" style={{ background: st.color }} />
                      <span className="opacity-80">{st.label}</span>
                    </span>
                    <span className="font-mono">{s.last[st.key]} min</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Readiness today
                </h3>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {s.readiness >= 75 ? "GO" : s.readiness >= 55 ? "MODERATE" : "EASY"}
                </Badge>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="stat-num text-3xl">{s.readiness}</span>
                <span className="text-xs text-muted-foreground">from last 3 nights</span>
              </div>
              <Progress value={s.readiness} className="mt-3 h-1.5" />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {s.readiness >= 75
                  ? "Recovered enough for intensity. Take the session as planned."
                  : s.readiness >= 55
                    ? "Partially recovered. Hold today at endurance pace and protect tonight."
                    : "Under-recovered. Swap intensity for easy volume or rest."}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Tonight's plan
              </h3>
              {planAdded ? (
                <ul className="mt-3 space-y-2.5">
                  <PlanRow icon={BedDouble} label="Lights out" value={fmtClock(recommendedBed)} />
                  <PlanRow icon={AlarmClock} label="Alarm" value={fmtClock(s.last.wakeMin)} />
                  <PlanRow
                    icon={Clock}
                    label="Wind-down starts"
                    value={fmtClock(recommendedBed - 45)}
                  />
                  <PlanRow
                    icon={Check}
                    label="Routine steps"
                    value={`${checked.size}/${WIND_DOWN.length}`}
                  />
                </ul>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Nothing set. Ask the coach when to go to bed and add the recommended window to
                  tonight's plan.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Sleep score vs load
              </h3>
              <div className="mt-3 h-40">
                <TrendChart nights={nights} />
              </div>
              <div className="mt-2 flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-surface-2 ring-1 ring-border" /> Load km
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-primary" /> Score
                </span>
              </div>
            </div>
          </aside>
        </div>
      </AppShell>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Attachments                                                         */
/* ------------------------------------------------------------------ */

function InsightCard({ s }: { s: ReturnType<typeof summarize> }) {
  const max = Math.max(s.deepOnTime, s.deepLate, DEEP_TARGET_MIN);
  const rows = [
    { label: `Bed before ${fmtClock(LATE_THRESHOLD_MIN)}`, value: s.deepOnTime, tone: "var(--pr)" },
    {
      label: `Bed after ${fmtClock(LATE_THRESHOLD_MIN)}`,
      value: s.deepLate,
      tone: "var(--destructive)",
    },
  ];
  return (
    <Card>
      <CardHead
        icon={TrendingDown}
        title="The pattern"
        meta={`${s.lateCount} late nights of ${NIGHTS}`}
      />
      <div className="space-y-3 px-4 pb-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{r.label}</span>
              <span className="font-mono">{r.value} min deep</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full"
                style={{ width: `${(r.value / max) * 100}%`, background: r.tone }}
              />
            </div>
          </div>
        ))}
        <p className="rounded-md bg-surface-2 p-3 text-xs leading-relaxed">
          A late bedtime costs you{" "}
          <span className="font-mono font-medium text-destructive">{s.deepGap} min</span> of deep
          sleep — {s.deepOnTime > 0 ? Math.round((s.deepGap / s.deepOnTime) * 100) : 0}% of the
          night's recovery work, gone before the alarm is even a factor.
        </p>
      </div>
    </Card>
  );
}

function WindowCard({
  bed,
  wake,
  current,
  added,
  onAdd,
}: {
  bed: number;
  wake: number;
  current: number;
  added: boolean;
  onAdd: () => void;
}) {
  return (
    <Card>
      <CardHead icon={BedDouble} title="Recommended window" meta="7 nights, then reassess" />
      <div className="px-4 pb-4">
        <div className="grid grid-cols-3 gap-3">
          <WindowCell icon={Moon} label="Lights out" value={fmtClock(bed)} accent />
          <WindowCell icon={Sun} label="Alarm" value={fmtClock(wake)} />
          <WindowCell icon={Clock} label="In bed" value={fmtHm(wake - bed)} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          That's {Math.round(current - bed)} minutes earlier than your current median of{" "}
          <span className="font-mono">{fmtClock(current)}</span>. Shift in two steps of{" "}
          {Math.round((current - bed) / 2)} minutes rather than all at once.
        </p>
        <Button onClick={onAdd} disabled={added} className="mt-3 w-full" size="sm">
          {added ? (
            <>
              <Check className="h-4 w-4" /> Added to tonight's plan
            </>
          ) : (
            "Add to tonight's plan"
          )}
        </Button>
      </div>
    </Card>
  );
}

const WIND_DOWN = [
  { icon: Smartphone, text: "Phone on the charger outside the bedroom", when: -45 },
  { icon: Thermometer, text: "Room to 18°C, warm shower to trigger the cooldown", when: -40 },
  { icon: Coffee, text: "Last fluids — stop drinking to avoid a 03:00 wake", when: -30 },
  { icon: Brain, text: "Three lines in the log: session, how it felt, tomorrow's plan", when: -20 },
  { icon: Waves, text: "Lights low, read on paper until you're genuinely sleepy", when: -15 },
];

function ChecklistCard({
  bed,
  checked,
  onToggle,
}: {
  bed: number;
  checked: Set<number>;
  onToggle: (i: number) => void;
}) {
  return (
    <Card>
      <CardHead icon={Zap} title="45-minute wind-down" meta={`starts ${fmtClock(bed - 45)}`} />
      <ul className="px-4 pb-4">
        {WIND_DOWN.map((item, i) => {
          const Icon = item.icon;
          const on = checked.has(i);
          return (
            <li key={item.text}>
              <button
                onClick={() => onToggle(i)}
                className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-2"
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-sm border transition-colors ${
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border"
                  }`}
                >
                  {on && <Check className="h-3 w-3" />}
                </span>
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span
                  className={`flex-1 text-xs leading-relaxed ${on ? "text-muted-foreground line-through" : ""}`}
                >
                  {item.text}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {fmtClock(bed + item.when)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function LoadCard({ nights, s }: { nights: Night[]; s: ReturnType<typeof summarize> }) {
  return (
    <Card>
      <CardHead
        icon={TrendingDown}
        title="Evening sessions vs deep sleep"
        meta={`${NIGHTS} nights`}
      />
      <div className="px-4 pb-4">
        <div className="flex items-end gap-1">
          {nights.map((n) => (
            <div key={n.idx} className="group flex-1">
              <div
                className="rounded-sm transition-opacity group-hover:opacity-100"
                style={{
                  height: `${(n.deepMin / DEEP_TARGET_MIN) * 56}px`,
                  background: n.eveningSession ? "var(--destructive)" : "var(--pr)",
                  opacity: 0.85,
                }}
                title={`${n.label} · ${n.deepMin} min deep · bed ${fmtClock(n.bedMin)}`}
              />
              <div className="mt-1 h-1 rounded-sm bg-surface-2" />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-destructive" /> Evening session
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-pr" /> Daytime or rest
          </span>
        </div>
        <p className="mt-3 rounded-md bg-surface-2 p-3 text-xs leading-relaxed">
          Median bedtime after an evening session sits past{" "}
          <span className="font-mono">{fmtClock(LATE_THRESHOLD_MIN)}</span>, and deep sleep drops to{" "}
          <span className="font-mono text-destructive">{s.deepLate} min</span>.
        </p>
      </div>
    </Card>
  );
}

const SUBSTANCES = [
  {
    icon: Coffee,
    name: "Caffeine",
    cutoff: -480,
    note: "Half-life is ~6h — an afternoon espresso is still active at lights out.",
  },
  {
    icon: Wine,
    name: "Alcohol",
    cutoff: -240,
    note: "Sedates you quickly, then fragments the back half and suppresses REM.",
  },
  {
    icon: Zap,
    name: "Large meal",
    cutoff: -150,
    note: "Digestion keeps core temperature up, which delays sleep onset.",
  },
];

function SubstanceCard({ bed }: { bed: number }) {
  return (
    <Card>
      <CardHead icon={Coffee} title="Cut-offs" meta={`anchored to ${fmtClock(bed)}`} />
      <ul className="divide-y divide-border px-4 pb-1">
        {SUBSTANCES.map((sub) => {
          const Icon = sub.icon;
          return (
            <li key={sub.name} className="flex items-start gap-3 py-3">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium">{sub.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-primary">
                    by {fmtClock(bed + sub.cutoff)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{sub.note}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function StagesCard({ night }: { night: Night }) {
  return (
    <Card>
      <CardHead
        icon={Moon}
        title="Last night"
        meta={`${fmtClock(night.bedMin)} → ${fmtClock(night.wakeMin)}`}
      />
      <div className="px-4 pb-4">
        <div className="flex h-3 overflow-hidden rounded-full ring-1 ring-border">
          {STAGES.map((st) => (
            <div
              key={st.key}
              style={{
                width: `${(night[st.key] / (night.totalMin + night.awakeMin)) * 100}%`,
                background: st.color,
              }}
              title={`${st.label} · ${night[st.key]} min`}
            />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {STAGES.map((st) => (
            <div key={st.key}>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {st.label}
              </div>
              <div className="stat-num mt-0.5 text-base">{night[st.key]}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-md bg-surface-2 p-3 text-xs">
          <span className="font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Deep target
          </span>
          <span className="font-mono">{DEEP_TARGET_MIN}–95 min</span>
          <span className="ml-auto font-mono text-destructive">
            {night.deepMin < DEEP_TARGET_MIN
              ? `−${DEEP_TARGET_MIN - night.deepMin} min`
              : "on target"}
          </span>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-[92%] overflow-hidden rounded-xl border border-border bg-surface">
      {children}
    </div>
  );
}

function CardHead({
  icon: Icon,
  title,
  meta,
}: {
  icon: typeof Moon;
  title: string;
  meta?: string;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
      <Icon className="h-3.5 w-3.5 text-primary" />
      <span className="font-mono text-[10px] uppercase tracking-[0.18em]">{title}</span>
      {meta && <span className="ml-auto font-mono text-[10px] text-muted-foreground">{meta}</span>}
    </div>
  );
}

function WindowCell({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Moon;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className={`stat-num mt-1 text-xl ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}

function PlanRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Moon;
  label: string;
  value: string;
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-mono">{value}</span>
    </li>
  );
}

function StageBar({ night }: { night: Night }) {
  const total = night.totalMin + night.awakeMin;
  return (
    <div className="mt-4 flex h-3 overflow-hidden rounded-full ring-1 ring-white/15">
      {STAGES.map((st) => (
        <div
          key={st.key}
          style={{ width: `${(night[st.key] / total) * 100}%`, background: st.color }}
          title={`${st.label} · ${night[st.key]} min`}
        />
      ))}
    </div>
  );
}

function TrendChart({ nights }: { nights: Night[] }) {
  const data = nights.map((n) => ({
    label: n.label,
    load: n.loadKm,
    score: n.score,
    deep: n.deepMin,
  }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -28 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
          axisLine={false}
          tickLine={false}
          interval={3}
        />
        <YAxis
          yAxisId="score"
          domain={[0, 100]}
          tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <YAxis yAxisId="load" orientation="right" hide />
        <RTooltip
          contentStyle={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            fontSize: 11,
          }}
          formatter={(value, name) => {
            if (name === "load") return [`${value} km`, "Load"];
            if (name === "score") return [`${value}/100`, "Score"];
            return [String(value), String(name)];
          }}
        />
        <Bar yAxisId="load" dataKey="load" fill="var(--surface-2)" radius={[2, 2, 0, 0]} />
        <Line
          yAxisId="score"
          type="monotone"
          dataKey="score"
          stroke="var(--primary)"
          strokeWidth={2}
          dot={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
