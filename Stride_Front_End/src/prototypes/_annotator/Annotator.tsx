import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { suggestClass } from "./suggest";

/**
 * In-app design annotation tool (dev only).
 *
 * Pick any element on the page, edit its type and box properties in a popup,
 * and the change lands live. Every edit records a from → to pair, so the saved
 * file is a review-ready list of design decisions that can be applied to the
 * source. Drop `<Annotator />` into any prototype to enable it.
 */

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

const STYLE_PROPS = [
  "fontSize",
  "fontFamily",
  "fontWeight",
  "fontStyle",
  "letterSpacing",
  "color",
  "backgroundColor",
  "borderColor",
  "borderWidth",
  "borderRadius",
  "padding",
  "opacity",
] as const;

type StyleProp = (typeof STYLE_PROPS)[number];

type Annotation = {
  id: string;
  selector: string;
  tag: string;
  classes: string;
  sample: string;
  route: string;
  baseline: Partial<Record<StyleProp, string>>;
  changes: Partial<Record<StyleProp, string>>;
  textFrom?: string;
  textTo?: string;
  note?: string;
};

const STORAGE_KEY = "stride-annotations-v1";
const ENDPOINT = "/__annotations";

const PALETTE = [
  "foreground",
  "primary",
  "secondary",
  "muted-foreground",
  "destructive",
  "pr",
  "accent",
  "background",
  "surface",
  "surface-2",
  "border",
];

const FONTS = [
  { label: "Display · Space Grotesk", value: "var(--font-display)" },
  { label: "Body · Inter", value: "var(--font-body)" },
  { label: "Mono · JetBrains Mono", value: "var(--font-mono)" },
];

const WEIGHTS = ["300", "400", "500", "600", "700", "800"];

/* ------------------------------------------------------------------ */
/* DOM helpers                                                         */
/* ------------------------------------------------------------------ */

const kebab = (prop: string) => prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Stable-enough path to re-find an element after a reload. */
function cssPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body && node.parentElement) {
    const parent: Element = node.parentElement;
    const tag = node.tagName.toLowerCase();
    const sameTag = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
    parts.unshift(sameTag.length > 1 ? `${tag}:nth-of-type(${sameTag.indexOf(node) + 1})` : tag);
    node = parent;
  }
  return `body > ${parts.join(" > ")}`;
}

/** Resolves `var(--token)` against the document so colour inputs get a real value. */
function cssValue(value: string): string {
  const token = value.match(/^var\((--[\w-]+)\)$/);
  if (!token) return value;
  return getComputedStyle(document.documentElement).getPropertyValue(token[1]).trim() || value;
}

/** Any CSS colour (incl. oklch) → hex, via the canvas parser. */
function toHex(value: string): string {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return "#000000";
    ctx.fillStyle = "#000000";
    ctx.fillStyle = cssValue(value);
    const out = ctx.fillStyle;
    return typeof out === "string" && out.startsWith("#") ? out : "#000000";
  } catch {
    return "#000000";
  }
}

/** Only offer copy editing when the element is a leaf of pure text. */
const isTextLeaf = (el: Element) =>
  el.childNodes.length > 0 && Array.from(el.childNodes).every((n) => n.nodeType === Node.TEXT_NODE);

function readStored(): Annotation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Annotation[]) : [];
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function familyKey(family: string) {
  if (/space grotesk/i.test(family)) return "var(--font-display)";
  if (/jetbrains/i.test(family)) return "var(--font-mono)";
  return "var(--font-body)";
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function Annotator() {
  const [mode, setMode] = useState<"off" | "pick" | "edit">("off");
  const [hover, setHover] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState<HTMLElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Hydrated in the initializer, not an effect: under StrictMode the save
  // effect fires before a load effect's state lands and wipes the store.
  const [annotations, setAnnotations] = useState<Annotation[]>(readStored);
  const [pos, setPos] = useState({ x: 120, y: 120 });
  const [showList, setShowList] = useState(false);
  const [status, setStatus] = useState("");
  const [tick, setTick] = useState(0); // forces control re-read after live edits

  const nodes = useRef(new Map<string, HTMLElement>());
  const applying = useRef(false);
  const frame = useRef(0);

  const active = annotations.find((a) => a.id === activeId) ?? null;

  /* ---------- persistence ---------- */

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(annotations));
  }, [annotations]);

  /* ---------- applying edits to the live DOM ---------- */

  const resolve = useCallback((a: Annotation): HTMLElement | null => {
    const live = nodes.current.get(a.id);
    if (live?.isConnected) return live;
    try {
      const found = document.querySelector<HTMLElement>(a.selector);
      if (found) nodes.current.set(a.id, found);
      return found;
    } catch {
      return null;
    }
  }, []);

  const reapply = useCallback(() => {
    applying.current = true;
    for (const a of annotations) {
      const el = resolve(a);
      if (!el) continue;
      for (const [prop, value] of Object.entries(a.changes)) {
        el.style.setProperty(kebab(prop), value);
      }
      if (a.textTo !== undefined && isTextLeaf(el) && el.textContent !== a.textTo) {
        el.textContent = a.textTo;
      }
    }
    requestAnimationFrame(() => {
      applying.current = false;
    });
  }, [annotations, resolve]);

  useEffect(() => {
    reapply();
  }, [reapply]);

  // React re-renders wipe imperative styles on any element with a style prop,
  // so watch the tree and put them back.
  useEffect(() => {
    if (annotations.length === 0) return;
    const observer = new MutationObserver(() => {
      if (applying.current || frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        reapply();
      });
    });
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [annotations.length, reapply]);

  /* ---------- picking ---------- */

  const select = useCallback(
    (el: HTMLElement, point: { x: number; y: number }) => {
      const selector = cssPath(el);
      const existing = annotations.find((a) => a.selector === selector);

      if (existing) {
        nodes.current.set(existing.id, el);
        setActiveId(existing.id);
      } else {
        const computed = getComputedStyle(el);
        const baseline: Partial<Record<StyleProp, string>> = {};
        for (const prop of STYLE_PROPS) baseline[prop] = computed[prop as never] as string;

        const id = `a${Math.round(performance.now())}${annotations.length}`;
        const annotation: Annotation = {
          id,
          selector,
          tag: el.tagName.toLowerCase(),
          classes: typeof el.className === "string" ? el.className : "",
          sample: (el.textContent ?? "").trim().slice(0, 120),
          route: window.location.pathname,
          baseline,
          changes: {},
          textFrom: isTextLeaf(el) ? (el.textContent ?? "") : undefined,
        };
        nodes.current.set(id, el);
        setAnnotations((prev) => [...prev, annotation]);
        setActiveId(id);
      }

      setSelected(el);
      setHover(null);
      setMode("edit");
      setPos({
        x: Math.min(Math.max(point.x + 16, 12), window.innerWidth - 372),
        y: Math.min(Math.max(point.y - 40, 12), window.innerHeight - 260),
      });
    },
    [annotations],
  );

  useEffect(() => {
    if (mode !== "pick") return;

    const inTool = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("[data-annotator]");

    const onMove = (e: MouseEvent) => {
      if (inTool(e.target)) return setHover(null);
      setHover(e.target as HTMLElement);
    };
    const onClick = (e: MouseEvent) => {
      if (inTool(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      select(e.target as HTMLElement, { x: e.clientX, y: e.clientY });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMode("off");
        setHover(null);
      }
    };

    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [mode, select]);

  /* ---------- editing ---------- */

  function setProp(prop: StyleProp, value: string) {
    if (!active || !selected) return;
    applying.current = true;
    selected.style.setProperty(kebab(prop), value);
    setAnnotations((prev) =>
      prev.map((a) =>
        a.id === active.id ? { ...a, changes: { ...a.changes, [prop]: value } } : a,
      ),
    );
    setTick((t) => t + 1);
    requestAnimationFrame(() => {
      applying.current = false;
    });
  }

  function setText(value: string) {
    if (!active || !selected) return;
    applying.current = true;
    selected.textContent = value;
    setAnnotations((prev) => prev.map((a) => (a.id === active.id ? { ...a, textTo: value } : a)));
    requestAnimationFrame(() => {
      applying.current = false;
    });
  }

  function setNote(value: string) {
    if (!active) return;
    setAnnotations((prev) => prev.map((a) => (a.id === active.id ? { ...a, note: value } : a)));
  }

  const revert = useCallback(
    (a: Annotation) => {
      const el = resolve(a);
      if (el) {
        applying.current = true;
        for (const prop of Object.keys(a.changes)) el.style.removeProperty(kebab(prop));
        if (a.textTo !== undefined && a.textFrom !== undefined) el.textContent = a.textFrom;
        requestAnimationFrame(() => {
          applying.current = false;
        });
      }
      nodes.current.delete(a.id);
      setAnnotations((prev) => prev.filter((x) => x.id !== a.id));
      if (activeId === a.id) {
        setActiveId(null);
        setSelected(null);
        setMode("off");
      }
    },
    [activeId, resolve],
  );

  /* ---------- current values for the controls ---------- */

  const current = useMemo(() => {
    if (!selected) return null;
    void tick;
    const computed = getComputedStyle(selected);
    const read = (prop: StyleProp) =>
      active?.changes[prop] ?? ((computed[prop as never] as string) || "");
    return {
      fontSize: Math.round(parseFloat(read("fontSize"))) || 16,
      fontFamily: active?.changes.fontFamily ?? familyKey(computed.fontFamily),
      fontWeight: String(parseInt(read("fontWeight"), 10) || 400),
      italic: read("fontStyle") === "italic",
      letterSpacing: read("letterSpacing"),
      color: read("color"),
      backgroundColor: read("backgroundColor"),
      borderColor: read("borderColor"),
      borderWidth: Math.round(parseFloat(read("borderWidth"))) || 0,
      borderRadius: Math.round(parseFloat(read("borderRadius"))) || 0,
      padding: Math.round(parseFloat(read("padding"))) || 0,
      opacity: Math.round((parseFloat(read("opacity")) || 1) * 100),
    };
  }, [selected, active, tick]);

  /* ---------- save ---------- */

  const changed = annotations.filter(
    (a) => Object.keys(a.changes).length > 0 || (a.textTo !== undefined && a.textTo !== a.textFrom),
  );

  async function save() {
    const doc = {
      generatedAt: new Date().toISOString(),
      source: "stride annotator",
      annotations: changed.map((a) => ({
        id: a.id,
        route: a.route,
        element: { tag: a.tag, classes: a.classes, selector: a.selector },
        sample: a.sample,
        note: a.note || undefined,
        text:
          a.textTo !== undefined && a.textTo !== a.textFrom
            ? { from: a.textFrom, to: a.textTo }
            : undefined,
        styles: Object.entries(a.changes).map(([prop, to]) => ({
          property: prop,
          from: a.baseline[prop as StyleProp] ?? "",
          to,
          suggestedClass: suggestClass(prop, to),
        })),
      })),
    };

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doc),
      });
      const body = await res.json();
      setStatus(body.ok ? `Saved ${changed.length} → design-annotations.json` : "Save failed");
    } catch {
      setStatus("Save failed — is the dev server running?");
    }
    setTimeout(() => setStatus(""), 4000);
  }

  function clearAll() {
    for (const a of [...annotations]) revert(a);
    fetch(ENDPOINT, { method: "DELETE" }).catch(() => {});
    setShowList(false);
  }

  /* ---------- drag ---------- */

  function startDrag(e: React.MouseEvent) {
    const offX = e.clientX - pos.x;
    const offY = e.clientY - pos.y;
    const onMove = (ev: MouseEvent) =>
      setPos({
        x: Math.min(Math.max(ev.clientX - offX, 0), window.innerWidth - 360),
        y: Math.min(Math.max(ev.clientY - offY, 0), window.innerHeight - 80),
      });
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  /* ---------- render ---------- */

  const box = hover ? hover.getBoundingClientRect() : null;

  return (
    <div data-annotator="">
      {/* hover highlight */}
      {mode === "pick" && hover && box && (
        <div
          className="pointer-events-none fixed z-[9998] rounded-[3px] outline-2 outline-offset-1 outline-[oklch(0.68_0.21_38)]"
          style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
        >
          <span className="absolute -top-5 left-0 whitespace-nowrap rounded-sm bg-[oklch(0.68_0.21_38)] px-1.5 py-0.5 font-mono text-[10px] text-white">
            {hover.tagName.toLowerCase()}
            {hover.className && typeof hover.className === "string"
              ? `.${hover.className.split(" ").slice(0, 2).join(".")}`
              : ""}
          </span>
        </div>
      )}

      {/* selected outline */}
      {mode === "edit" && selected && <SelectedOutline el={selected} />}

      {/* popup editor */}
      {mode === "edit" && active && current && (
        <div
          className="fixed z-[9999] w-[348px] overflow-hidden rounded-xl border border-white/10 bg-[oklch(0.19_0.01_60)] text-white shadow-2xl"
          style={{ left: pos.x, top: pos.y }}
        >
          <header
            onMouseDown={startDrag}
            className="flex cursor-move items-center gap-2 border-b border-white/10 bg-white/5 px-3 py-2"
          >
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
              {active.tag}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs text-white/80">
              {active.sample || active.classes.split(" ").slice(0, 3).join(" ") || "element"}
            </span>
            <button
              onClick={() => setMode("pick")}
              className="rounded px-1.5 py-0.5 font-mono text-[10px] text-white/50 hover:bg-white/10 hover:text-white"
              title="Pick another element"
            >
              PICK
            </button>
            <button
              onClick={() => {
                setMode("off");
                setSelected(null);
                setActiveId(null);
              }}
              className="rounded px-1.5 py-0.5 text-white/50 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </header>

          <div className="max-h-[62vh] space-y-4 overflow-y-auto p-3">
            {active.textFrom !== undefined && (
              <Section title="Text">
                <div className="mb-1.5 rounded bg-white/5 px-2 py-1 font-mono text-[10px] text-white/40">
                  from: {active.textFrom.slice(0, 90) || "—"}
                </div>
                <textarea
                  value={active.textTo ?? active.textFrom}
                  onChange={(e) => setText(e.target.value)}
                  rows={2}
                  className="w-full resize-y rounded border border-white/15 bg-black/30 px-2 py-1.5 text-xs outline-none focus:border-white/40"
                />
              </Section>
            )}

            <Section title="Type">
              <Row label="Font">
                <select
                  value={current.fontFamily}
                  onChange={(e) => setProp("fontFamily", e.target.value)}
                  className={inputCls}
                >
                  {FONTS.map((f) => (
                    <option key={f.value} value={f.value} className="bg-[oklch(0.19_0.01_60)]">
                      {f.label}
                    </option>
                  ))}
                </select>
              </Row>
              <Row label="Size">
                <Stepper
                  value={current.fontSize}
                  min={8}
                  max={120}
                  onChange={(v) => setProp("fontSize", `${v}px`)}
                  suffix="px"
                />
              </Row>
              <Row label="Weight">
                <div className="flex flex-1 items-center gap-1.5">
                  <select
                    value={current.fontWeight}
                    onChange={(e) => setProp("fontWeight", e.target.value)}
                    className={inputCls}
                  >
                    {WEIGHTS.map((w) => (
                      <option key={w} value={w} className="bg-[oklch(0.19_0.01_60)]">
                        {w}
                      </option>
                    ))}
                  </select>
                  <Toggle
                    on={Number(current.fontWeight) >= 700}
                    onClick={() =>
                      setProp("fontWeight", Number(current.fontWeight) >= 700 ? "400" : "700")
                    }
                    className="font-bold"
                  >
                    B
                  </Toggle>
                  <Toggle
                    on={current.italic}
                    onClick={() => setProp("fontStyle", current.italic ? "normal" : "italic")}
                    className="italic"
                  >
                    I
                  </Toggle>
                </div>
              </Row>
              <Row label="Tracking">
                <input
                  value={current.letterSpacing}
                  onChange={(e) => setProp("letterSpacing", e.target.value)}
                  placeholder="normal / 0.02em"
                  className={inputCls}
                />
              </Row>
              <ColorRow
                label="Colour"
                value={current.color}
                onChange={(v) => setProp("color", v)}
              />
            </Section>

            <Section title="Shape">
              <ColorRow
                label="Fill"
                value={current.backgroundColor}
                onChange={(v) => setProp("backgroundColor", v)}
                allowNone
              />
              <ColorRow
                label="Border"
                value={current.borderColor}
                onChange={(v) => setProp("borderColor", v)}
              />
              <Row label="Border w">
                <Stepper
                  value={current.borderWidth}
                  min={0}
                  max={16}
                  onChange={(v) => setProp("borderWidth", `${v}px`)}
                  suffix="px"
                />
              </Row>
              <Row label="Radius">
                <Stepper
                  value={current.borderRadius}
                  min={0}
                  max={64}
                  onChange={(v) => setProp("borderRadius", `${v}px`)}
                  suffix="px"
                />
              </Row>
              <Row label="Padding">
                <Stepper
                  value={current.padding}
                  min={0}
                  max={64}
                  step={2}
                  onChange={(v) => setProp("padding", `${v}px`)}
                  suffix="px"
                />
              </Row>
              <Row label="Opacity">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={current.opacity}
                  onChange={(e) => setProp("opacity", String(Number(e.target.value) / 100))}
                  className="flex-1 accent-[oklch(0.68_0.21_38)]"
                />
              </Row>
            </Section>

            <Section title="Note">
              <input
                value={active.note ?? ""}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Why this change?"
                className={inputCls}
              />
            </Section>

            {Object.keys(active.changes).length > 0 && (
              <Section title={`Changes (${Object.keys(active.changes).length})`}>
                <ul className="space-y-1">
                  {Object.entries(active.changes).map(([prop, to]) => (
                    <li key={prop} className="flex items-baseline gap-1.5 font-mono text-[10px]">
                      <span className="text-white/40">{prop}</span>
                      <span className="truncate text-white/30 line-through">
                        {active.baseline[prop as StyleProp]}
                      </span>
                      <span className="text-white/30">→</span>
                      <span className="truncate text-[oklch(0.78_0.15_85)]">{to}</span>
                      <span className="ml-auto shrink-0 rounded bg-white/10 px-1 text-white/60">
                        {suggestClass(prop, to) || "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>

          <footer className="flex items-center gap-2 border-t border-white/10 bg-white/5 px-3 py-2">
            <button
              onClick={() => revert(active)}
              className="rounded px-2 py-1 text-[11px] text-white/60 hover:bg-white/10 hover:text-white"
            >
              Revert element
            </button>
            <button
              onClick={save}
              className="ml-auto rounded bg-[oklch(0.68_0.21_38)] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
            >
              Save to file
            </button>
          </footer>
        </div>
      )}

      {/* annotation list */}
      {showList && (
        <div className="fixed bottom-16 left-4 z-[9999] max-h-[60vh] w-[380px] overflow-y-auto rounded-xl border border-white/10 bg-[oklch(0.19_0.01_60)] p-3 text-white shadow-2xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
              Annotations · {changed.length}
            </span>
            <button
              onClick={clearAll}
              className="ml-auto rounded px-2 py-0.5 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
            >
              Clear all
            </button>
          </div>
          {changed.length === 0 && (
            <p className="text-xs text-white/40">
              Nothing yet. Hit Annotate, click an element, and edit it.
            </p>
          )}
          <ul className="space-y-2">
            {changed.map((a) => (
              <li key={a.id} className="rounded-md border border-white/10 p-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-white/40">{a.tag}</span>
                  <span className="min-w-0 flex-1 truncate text-xs">{a.sample || a.classes}</span>
                  <button
                    onClick={() => revert(a)}
                    className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] text-white/40 hover:bg-white/10 hover:text-white"
                  >
                    REVERT
                  </button>
                </div>
                <ul className="mt-1 space-y-0.5">
                  {a.textTo !== undefined && a.textTo !== a.textFrom && (
                    <li className="font-mono text-[10px] text-white/50">
                      text: <span className="line-through">{a.textFrom?.slice(0, 24)}</span> →{" "}
                      <span className="text-[oklch(0.78_0.15_85)]">{a.textTo.slice(0, 24)}</span>
                    </li>
                  )}
                  {Object.entries(a.changes).map(([prop, to]) => (
                    <li key={prop} className="font-mono text-[10px] text-white/50">
                      {prop}: <span className="line-through">{a.baseline[prop as StyleProp]}</span>{" "}
                      → <span className="text-[oklch(0.78_0.15_85)]">{to}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* toolbar */}
      <div className="fixed bottom-4 left-4 z-[9999] flex items-center gap-1 rounded-full border border-white/10 bg-[oklch(0.19_0.01_60)] p-1 text-white shadow-xl">
        <button
          onClick={() => setMode(mode === "pick" ? "off" : "pick")}
          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            mode === "pick"
              ? "bg-[oklch(0.68_0.21_38)] text-white"
              : "text-white/70 hover:bg-white/10 hover:text-white"
          }`}
        >
          {mode === "pick" ? "Picking… Esc" : "◈ Annotate"}
        </button>
        <button
          onClick={() => setShowList((v) => !v)}
          className="rounded-full px-2.5 py-1.5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
        >
          {changed.length} edit{changed.length === 1 ? "" : "s"}
        </button>
        <button
          onClick={save}
          disabled={changed.length === 0}
          className="rounded-full px-3 py-1.5 text-xs text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
        >
          Save
        </button>
        {status && (
          <span className="px-2 font-mono text-[10px] text-[oklch(0.78_0.15_85)]">{status}</span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

const inputCls =
  "min-w-0 flex-1 rounded border border-white/15 bg-black/30 px-2 py-1 text-xs text-white outline-none focus:border-white/40";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
        {title}
      </div>
      <div className="space-y-1.5">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[11px] text-white/50">{label}</span>
      {children}
    </div>
  );
}

function Toggle({
  on,
  onClick,
  children,
  className = "",
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`h-6 w-6 shrink-0 rounded border text-xs transition-colors ${className} ${
        on
          ? "border-[oklch(0.68_0.21_38)] bg-[oklch(0.68_0.21_38)] text-white"
          : "border-white/15 text-white/60 hover:border-white/40"
      }`}
    >
      {children}
    </button>
  );
}

function Stepper({
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  const clamp = (v: number) => Math.min(Math.max(v, min), max);
  return (
    <div className="flex flex-1 items-center gap-1">
      <button
        onClick={() => onChange(clamp(value - step))}
        className="h-6 w-6 shrink-0 rounded border border-white/15 text-white/60 hover:border-white/40"
      >
        −
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="w-14 rounded border border-white/15 bg-black/30 px-1.5 py-1 text-center text-xs outline-none focus:border-white/40"
      />
      <button
        onClick={() => onChange(clamp(value + step))}
        className="h-6 w-6 shrink-0 rounded border border-white/15 text-white/60 hover:border-white/40"
      >
        +
      </button>
      {suffix && <span className="font-mono text-[10px] text-white/30">{suffix}</span>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-[oklch(0.68_0.21_38)]"
      />
    </div>
  );
}

function ColorRow({
  label,
  value,
  onChange,
  allowNone,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  allowNone?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-16 shrink-0 pt-1 text-[11px] text-white/50">{label}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <input
            type="color"
            value={toHex(value)}
            onChange={(e) => onChange(e.target.value)}
            className="h-6 w-8 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
          />
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="min-w-0 flex-1 rounded border border-white/15 bg-black/30 px-2 py-1 font-mono text-[10px] text-white outline-none focus:border-white/40"
          />
          {allowNone && (
            <button
              onClick={() => onChange("transparent")}
              className="shrink-0 rounded border border-white/15 px-1.5 py-1 font-mono text-[10px] text-white/50 hover:border-white/40"
            >
              none
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {PALETTE.map((token) => (
            <button
              key={token}
              title={token}
              onClick={() => onChange(`var(--${token})`)}
              className="h-4 w-4 rounded-sm border border-white/20 transition-transform hover:scale-110"
              style={{ background: `var(--${token})` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function SelectedOutline({ el }: { el: HTMLElement }) {
  const box = el.getBoundingClientRect();
  return (
    <div
      className="pointer-events-none fixed z-[9997] rounded-[3px] outline-2 outline-offset-1 outline-dashed outline-[oklch(0.78_0.15_85)]"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    />
  );
}

export default Annotator;
