# PRD — The First Ten

**Feature:** A ten-session path for new Stride athletes
**Status:** Draft 1 for review · 22 July 2026
**Deliverable this PRD governs:** a high-fidelity clickable prototype for moderated testing with five lapsed new athletes. **Not** a production build.

> **Evidence health warning.** Every figure below comes from the Phase 1 discovery summary, which ran on a demonstration dataset. Magnitudes are illustrative; relative patterns are usable. No real user research has been conducted — the four interview composites in discovery are written fiction and are not cited as evidence anywhere in this document.

---

## 1. The problem

New athletes log their first few sessions, receive nothing in return, and leave before Stride becomes a habit. The product records what they did; it never responds to it.

What discovery established:

| Finding | Evidence | Status |
|---|---|---|
| A sub-10-session cliff exists | ~43% 28-day retention below ten sessions, above 90% above it | **Survived** |
| The cliff is sport-independent | Identical threshold across Run, Ride, Swim, Walk, Hike | **Survived** |
| Walk/hike athletes disengage faster | Identical at 28 days (89.5% vs 89.4%) — a weekly-ruler artefact | Falsified |
| A casual dog-walker segment exists | Walking is the *second* sport of the training crowd | Falsified |
| Photo-sharing drives retention | Effect disappears under volume stratification | Falsified |

The mechanism we are designing against is opportunity **O2 — "I logged it, and nothing happened."** Sessions one through nine are currently indistinguishable from each other, so nothing pulls an athlete up the curve.

O1 ("I couldn't get in") carries stronger evidence but is an engineering defect already sitting Urgent as STR-98. We do not design around a bug.

**Secondary effect.** Building this means building Stride's first functioning onboarding, which addresses O3 by default (`onboarding_completed` has fired four times against 134 registrations).

---

## 2. What we are actually testing

The prototype exists to kill or confirm one assumption:

> **Riskiest assumption:** New athletes want a structured path at all, rather than experiencing it as patronising.

Everything in the spec below is subordinate to making that assumption falsifiable in a 30-minute moderated session. Three sub-questions carry it:

1. **Does the response feel earned or awarded?** A pace band drawn from your own three sessions is an observation. A badge for showing up three times is a gold star. The same data can read either way depending entirely on framing — that is the design problem.
2. **Does knowing the path exists motivate or condescend?** Showing "10" up front creates a goal; it also announces that the app has a plan for you.
3. **Does an ordinary session still feel like something happened?** Six of the ten sessions unlock nothing. If those six feel like today's Stride, we have built a feature that works one session in three.

**What would falsify the assumption:** athletes describing the path as a game, a chore, a target set by someone else, or something they would ignore; athletes asking to turn it off; athletes who cannot articulate what the app told them about *themselves* after seeing an unlock.

---

## 3. Non-goals

- Production implementation, backend, or real data pipelines.
- Anything competitive before session ten — no segments, leaderboards, or comparison against other athletes. That mechanic is precisely what failed this audience.
- Streaks, weekly targets, or any time-bound framing. 12.4% of lower-cadence athletes' gaps between sessions exceed seven days against a 1.9% baseline; a weekly goal would mark ordinary athletes as failing.
- Social mechanics of any kind. Kudos, comment and follow telemetry has been dark since 22 April 2026, so no social outcome is currently measurable and no social feature can be evaluated.
- Anything past session ten. The baseline card hands over to ordinary Stride. There is no second path.
- Recording/GPS. Sessions arrive pre-recorded in the prototype.

---

## 4. Who this is for

**Primary:** an athlete in their first ten recorded sessions, any sport, who has the data and no idea whether it is good.

**Research participants:** five lapsed new athletes — signed up, recorded between two and nine sessions, no session in the last 21 days. Recruit across at least two sports.

**Explicitly not the design target:** the competitive athlete chasing segment times. They are already past the cliff and are covered by the guardrail, not the feature.

---

## 5. Design direction — and where I'd depart from the Lovable prototype

The Lovable prototype (`first-ten-path.lovable.app`) established the right skeleton: ten dots, four unlocks, own-history comparisons. Seven changes I'd make for a testable hi-fi build. Each is a decision I'd like you to accept or reject.

### D1 — Mobile app, not a landing page ✅ recommend
The current prototype is a desktop-width scrolling showcase. Stride is a phone app, and an athlete's judgement of "is this patronising" is inseparable from the density and context of a phone screen. Build inside a phone frame, with real app chrome (feed, log, path tabs).

### D2 — The unlock arrives *after the session*, not in a grid ✅ recommend
Today all four unlock cards sit in one scrollable grid — you meet them as a menu. That frames them as rewards on a list. Instead, an unlock should arrive as the **immediate response to finishing a session**: you record session three, and the app comes back with something it now knows. The path screen is then the place these observations *live*, not the place you meet them. This is the single change most likely to move the answer from "gold star" to "the app noticed".

### D3 — Don't pre-announce the specific unlocks ⚠️ test both
The current prototype labels locked cards ("Fortnight in shape · arrives at session 7"). This is the fork in the riskiest assumption: pre-announcement creates anticipation *and* is the most gamified thing on the screen — six greyed cards can read as six things you have not done yet. **Build both and put a moderator toggle in the prototype**, so the researcher can flip framing mid-session and ask directly. Locked-state variants:
- **A (named):** "Fortnight in shape — arrives at session 7"
- **B (unnamed):** "Session 7" and nothing more

### D4 — Every session gets a response, not just the four ✅ recommend
Sessions 1, 2, 4, 6, 8, 9 currently unlock nothing, which reproduces the filing-cabinet problem for 60% of the path. Each ordinary session should return one plain, honest observation drawn from that athlete's own data — *"Your steadiest pace so far."* / *"Furthest you've gone."* / *"Second time on Canal Path."* Never invented, never inflated; if there is genuinely nothing to say, say something small and true (*"Logged. That's four."*) rather than something enthusiastic.

### D5 — Drop the gamification vocabulary ✅ recommend
"Unlock", "milestone", "4 of 10 milestones", "level" are game words and violate the athlete-vocabulary constraint carried from discovery. Athlete-facing copy should use "your first ten", "what Stride noticed", "session 3". *Unlock* stays as internal spec vocabulary only.

### D6 — Make it sport-neutral in the fixtures ✅ recommend
The current prototype is run-only: "runs", "/km", route names. The cliff is identical across five sports, and testing a walker on a running prototype tests the wrong thing. Ship at least two fixture athletes — a runner and a walker or swimmer — with vocabulary and units that follow the sport. Athlete-facing noun is **session**.

### D7 — Build the zero state ✅ recommend
Discovery specifies the path is "shown from first launch". The current prototype has no session-0 view, which is the most important screen we have: it is what a lapsed new athlete would actually have seen. An empty path with ten unfilled markers and one honest line of copy is the first thing five testers should look at.

### Visual direction
Carry the press release's palette and restraint — deep route green, warm signal amber, paper ground, serif for the human statements and monospace for figures. Data-dense and quiet, closer to a training log than a fitness game. No confetti, no progress-bar fills that pulse, no celebratory animation on unlock. The tone target is *a coach making an observation*, not *an app congratulating you*.

---

## 6. Screens and flows

### 6.1 Path (home)
The spine of the prototype.

- **Ten markers**, 1–10, filled to current position. Not a percentage bar — a path.
- **Position line:** "Session 6 of 10." No time pressure, no pace-of-progress framing.
- **Latest observation** in full, at the top — the most recent thing Stride noticed.
- **Earlier observations** below, in reverse-chronological order, collapsed to one line each and expandable.
- **Ahead:** remaining markers in the locked variant chosen for that session (D3).
- **Recent sessions:** last four, with date, route, distance, pace, duration.

### 6.2 Post-session response ⭐ the critical screen
Reached by finishing a session. This is where the assumption lives.

- Session summary first — what you actually did.
- Then the response, in a distinct card: an observation about *this athlete*.
- On unlock sessions (3, 5, 7, 10) the response is the substantive card.
- On ordinary sessions (D4) it is one honest line.
- One action: "Back to your first ten." No share prompt, no rating, no next-goal upsell.

### 6.3 The four unlocks

| Session | Card | Content | Why it earns its place |
|---|---|---|---|
| 3 | **Your pace band** | Typical pace + range across the first three sessions | First time the numbers have a comparison — answers "good compared to what?" with the athlete's own answer |
| 5 | **A route, run again** | Same route, two dates, the delta | Proves the app is watching, not just filing |
| 7 | **This fortnight** | Last fortnight against the first week — distance, sessions, pace | Fortnight, deliberately, not week — the weekly ruler is what falsified the original theory |
| 10 | **Your baseline** | A shareable summary: typical pace, usual distance, most-run route, range | Hands the athlete an identity as an athlete, then gets out of the way |

Each card must state the sessions it drew from. An observation the athlete cannot trace back to their own log is indistinguishable from flattery.

### 6.4 Session 10 hand-off
After the baseline card, the path is complete and retires from home. One line acknowledges it and points at ordinary Stride. No path two, no "next ten", no new goal.

### 6.5 Moderator controls (prototype-only, hidden from the flow)
A drawer, off-screen by default, that lets the researcher:
- jump to any session state 0–10,
- switch fixture athlete (runner / second sport),
- toggle locked-state variant A vs B (D3),
- reset to zero state between participants.

---

## 7. Content rules

Carried directly from the discovery and press release constraints. These are hard.

1. **Own history only.** Every comparison is against this athlete's earlier sessions. Never another athlete, never an average, never a percentile.
2. **No streaks, no weekly framing, no "on track".** Fortnight is the shortest comparison window used.
3. **Athlete vocabulary.** "Record a session", "your first ten". Never "user", "engagement", "activation", "unlock", "milestone", "level up", "streak".
4. **No social proof.** No kudos count, no follower count, no "3 people liked this."
5. **Banned language.** AI-powered, next generation, leading, innovative, disruptive, thrilled to announce, game-changing, revolutionise. Also: any exclamation mark, "amazing", "crushing it", "you're on fire".
6. **Traceable claims.** Every observation names the sessions behind it.
7. **Honest when there's nothing to say.** Silence beats invented enthusiasm.

---

## 8. Prototype data

Two fixture athletes, ten sessions each, hand-authored so every unlock has real material.

- **Fixture A — runner.** Mixed routes with one repeat (Meadow Loop at sessions 3 and 5), gentle pace improvement, one slower session so the pace *band* is a band and not a straight line.
- **Fixture B — walker or swimmer.** Deliberately irregular cadence with at least one nine-day gap, to prove the design does not punish it. Sport-appropriate units and route/venue names.

Session record: `id, date, sport, route, distance, duration, pace, notes`. Derived values (pace band, deltas, fortnight comparison, baseline) computed from the fixture, not hard-coded — so a moderator changing state produces a coherent story rather than a mismatched screen.

---

## 9. Research plan

**Method:** five moderated remote sessions, ~30 minutes, lapsed new athletes across at least two sports.

**Structure:**
1. Warm-up: what happened when you stopped using Stride? *(Ask before showing anything.)*
2. Show the **zero state** cold. What do you think this is? What does it want from you?
3. Walk them to session 3 and let them hit the pace band. *"Say what that just told you."*
4. Continue to 5 and 7. Watch for the moment interest drops.
5. Show session 10 and the baseline card.
6. Flip the locked-state variant (D3) and ask directly which framing they prefer, and why.
7. Close: would you have kept going? What would you have wanted instead?

**Signals we are listening for:**

| Confirms | Falsifies |
|---|---|
| Restates an observation as a fact about themselves | Describes it as points, badges, or a game |
| Asks a follow-up question of their own data | Asks how to skip or turn it off |
| Wants to see the next one | Reads locked cards as a to-do list or failure |
| Notices the app noticed | Says "so it's just telling me what I already did" |

**Do not** count enthusiasm about the visual design as confirmation. Five people liking how it looks tells us nothing about the assumption.

---

## 10. Success measures

**Prototype phase (this deliverable):**
- The riskiest assumption is answered clearly by five sessions — accepted, rejected, or reframed — with the deciding quotes recorded.
- A go/no-go recommendation on production work.

**If it goes to production (out of scope here, stated so the prototype is designed toward it):**
- **Primary:** proportion of new athletes reaching ten recorded sessions within 28 days.
- **Guardrail:** no reduction in session frequency among established athletes.
- **Dependency:** `onboarding_completed` and the dead social events must be reinstrumented before any of this is readable.

---

## 11. Open decisions for you

1. **D3 — build both locked-state variants, or pick one?** I recommend both; it doubles the value of five sessions and the toggle is cheap.
2. **Sport coverage.** Two fixtures (runner + one other) is my recommendation. One fixture is faster to build but risks testing a running app on a walker.
3. **Where the prototype lives.** My recommendation: a self-contained React app in this repo, deployable and version-controlled, so it is verifiable for the course submission rather than living only in a Lovable workspace. Alternative is to iterate the existing Lovable app.
4. **Session vs activity.** Discovery says "activity", the press release and Lovable prototype say "session". I have standardised on **session** throughout — confirm that's the athlete-facing word.
5. **Does anything appear before session one?** The zero state assumes an athlete who has signed up and recorded nothing. Confirm that's the entry point we're testing, rather than post-first-session.

---

## 12. Provenance

- Discovery: *Stride — Discovery Summary: Activation*, Phase 1, clean window 2026-04-27 → 2026-07-12 (PostHog, Intercom, Linear).
- Press release: *Stride — The First Ten*, internal working-backwards artifact, Draft 1, 22 July 2026.
- Prior prototype: `first-ten-path.lovable.app`.
- Course context: AI Native Builder, Week 2.
