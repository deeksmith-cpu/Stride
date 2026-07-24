/**
 * Translates a raw CSS value into the Tailwind class the codebase would use,
 * so the saved annotation file is directly actionable rather than a pile of
 * inline styles someone has to hand-convert.
 */

const SIZE_SCALE: [number, string][] = [
  [12, "text-xs"],
  [14, "text-sm"],
  [16, "text-base"],
  [18, "text-lg"],
  [20, "text-xl"],
  [24, "text-2xl"],
  [30, "text-3xl"],
  [36, "text-4xl"],
  [48, "text-5xl"],
  [60, "text-6xl"],
  [72, "text-7xl"],
];

const WEIGHTS: Record<string, string> = {
  "300": "font-light",
  "400": "font-normal",
  "500": "font-medium",
  "600": "font-semibold",
  "700": "font-bold",
  "800": "font-extrabold",
};

const RADII: [number, string][] = [
  [0, "rounded-none"],
  [2, "rounded-sm"],
  [4, "rounded"],
  [6, "rounded-md"],
  [8, "rounded-lg"],
  [12, "rounded-xl"],
  [16, "rounded-2xl"],
  [9999, "rounded-full"],
];

const FONT_CLASS: Record<string, string> = {
  "var(--font-display)": "font-display",
  "var(--font-body)": "font-body",
  "var(--font-mono)": "font-mono",
};

const px = (v: string) => parseFloat(v.replace("px", ""));

const nearest = (value: number, scale: [number, string][]) =>
  scale.reduce((best, entry) =>
    Math.abs(entry[0] - value) < Math.abs(best[0] - value) ? entry : best,
  );

/** `var(--primary)` → `primary`, so colours land on tokens rather than hex. */
const tokenOf = (value: string) => value.match(/^var\(--([\w-]+)\)$/)?.[1] ?? null;

export function suggestClass(prop: string, value: string): string {
  if (!value) return "";

  switch (prop) {
    case "fontSize": {
      const n = px(value);
      if (Number.isNaN(n)) return "";
      const [size, cls] = nearest(n, SIZE_SCALE);
      return size === n ? cls : `text-[${Math.round(n)}px]`;
    }
    case "fontFamily":
      return FONT_CLASS[value] ?? `font-[${value}]`;
    case "fontWeight":
      return WEIGHTS[value] ?? `font-[${value}]`;
    case "fontStyle":
      return value === "italic" ? "italic" : "not-italic";
    case "letterSpacing":
      return value === "normal" ? "tracking-normal" : `tracking-[${value}]`;
    case "color": {
      const token = tokenOf(value);
      return token ? `text-${token}` : `text-[${value}]`;
    }
    case "backgroundColor": {
      if (value === "transparent") return "bg-transparent";
      const token = tokenOf(value);
      return token ? `bg-${token}` : `bg-[${value}]`;
    }
    case "borderColor": {
      const token = tokenOf(value);
      return token ? `border-${token}` : `border-[${value}]`;
    }
    case "borderWidth": {
      const n = px(value);
      if (Number.isNaN(n)) return "";
      return n === 0 ? "border-0" : n === 1 ? "border" : `border-${Math.round(n)}`;
    }
    case "borderRadius": {
      const n = px(value);
      if (Number.isNaN(n)) return "";
      const [radius, cls] = nearest(n, RADII);
      return radius === n ? cls : `rounded-[${Math.round(n)}px]`;
    }
    case "padding": {
      const n = px(value);
      if (Number.isNaN(n)) return "";
      return n % 4 === 0 ? `p-${n / 4}` : `p-[${Math.round(n)}px]`;
    }
    case "opacity": {
      const n = Math.round(parseFloat(value) * 100);
      return Number.isNaN(n) ? "" : `opacity-${n}`;
    }
    default:
      return "";
  }
}
