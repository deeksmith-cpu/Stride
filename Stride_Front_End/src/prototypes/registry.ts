import type { ComponentType } from "react";
import DeviceSyncPrototype from "./device-sync";
import BillingPlanPrototype from "./billing-plan";
import AchievementsPrototype from "./achievements";
import SegmentHrPrototype from "./segment-hr";
import SleepCoachPrototype from "./sleep-coach";
import FirstTenPrototype from "./first-ten";

export type Prototype = {
  slug: string;
  title: string;
  description: string;
  Component: ComponentType;
};

export const prototypes: Prototype[] = [
  {
    slug: "device-sync",
    title: "Device sync visibility",
    description:
      "Tests whether surfacing sync errors directly on /training (the route athletes already check for missing activities) reduces the silent gap between a failed Garmin/Wahoo handshake and the athlete noticing. Extends /training with new chrome that calls out failing devices alongside the existing weekly volume and activity table.",
    Component: DeviceSyncPrototype,
  },
  {
    slug: "billing-plan",
    title: "Plan & billing on profile",
    description:
      "Tests whether athletes can self-serve plan changes (upgrade, downgrade, cancel) without contacting support when current plan, renewal, payment, and invoices live on the profile they already visit. Extends /athlete/me with a new plan & billing surface alongside the existing trophy case and totals rails.",
    Component: BillingPlanPrototype,
  },
  {
    slug: "achievements",
    title: "Unlockable achievements",
    description:
      "Tests whether a tiered achievement system with visible 'next unlock' progress increases activity frequency by giving athletes more granular goals than streaks alone. Extends /athlete/me with a richer achievements surface that lives alongside (or replaces) the current trophy case aside on the profile.",
    Component: AchievementsPrototype,
  },
  {
    slug: "segment-hr",
    title: "Heart rate during segments",
    description:
      "Tests whether showing HR zone distribution during a segment effort — not just average HR — helps athletes diagnose whether a PR attempt was pacing-limited or cardio-limited. Extends /segment/$id by adding HR visualization alongside the existing map, leaderboard, and PR rails.",
    Component: SegmentHrPrototype,
  },
  {
    slug: "sleep-coach",
    title: "Sleep coach chat",
    description:
      "Tests whether a conversational coach that reads sleep against the athlete's own training log drives behaviour change that a passive sleep dashboard doesn't. A new full-page surface: chat thread on the left with inline insight, recommended-window, wind-down and cut-off cards; last-night stages, readiness, tonight's plan and a sleep-vs-load trend on the right rail.",
    Component: SleepCoachPrototype,
  },
  {
    slug: "first-ten",
    title: "The First Ten",
    description:
      "Tests whether framing an athlete's first ten sessions as a path with unlocks at sessions 3, 5, 7 and 10 carries them past the activation cliff. Every comparison is drawn against the athlete's own history, never against other athletes. Two surfaces: a web path (progress rail, recent sessions, unlock gallery) and an iOS home screen (dark vertical timeline with a log button that advances the path).",
    Component: FirstTenPrototype,
  },
];

export const prototypeBySlug = (slug: string) => prototypes.find((p) => p.slug === slug);
