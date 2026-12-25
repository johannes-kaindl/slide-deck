// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/theme-key.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/theme-key.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { MermaidTheme } from "./presets";
import { readThemeDirectives, readThemePx, themeKeyFromFilename } from "./vendor/code-kit/theme-registry";

/** The `sd` prefix of deck-core bound to the kit's theme-file reader (`vendor/code-kit/theme-registry`). */

/** Theme key = the .css file's name without its extension, verbatim (frontmatter "theme:" value). */
export function keyFromFilename(filename: string): string {
  return themeKeyFromFilename(filename);
}

/** Read the --sd-base legibility-floor token (in px) from a theme's CSS, if it declares one. */
export function parseBaseFontPx(css: string): number | undefined {
  return readThemePx(css, "sd", "base");
}

const MERMAID_VALUES = ["default", "dark", "neutral", "forest"];

/** Read optional `sd-hljs`, `sd-mermaid`, `sd-label`, `sd-mermaid-var` and `sd-modifiers` header
 *  directives from a theme's CSS. hljs is returned raw (validated against the HLJS map by the
 *  adapter); mermaid is validated against the MermaidTheme union here; label is a free-text display
 *  name (spaces + unicode allowed, single line). Each name takes the first value of the shape it
 *  wants; `mermaid-var` may repeat, the later one wins. An empty value is no directive. */
export function parseThemeMeta(
  css: string,
): { hljs?: string; mermaid?: MermaidTheme; label?: string; mermaidVars?: Record<string, string>; modifiers?: string[] } {
  const directives = readThemeDirectives(css, "sd");
  const first = (name: string, shape: RegExp): string | undefined => directives.find((d) => d.name === name && shape.test(d.value))?.value;
  const out: { hljs?: string; mermaid?: MermaidTheme; label?: string; mermaidVars?: Record<string, string>; modifiers?: string[] } = {};
  const hljs = first("hljs", /^[A-Za-z0-9-]+$/);
  if (hljs !== undefined) out.hljs = hljs;
  const mermaid = first("mermaid", /^[A-Za-z]+$/)?.toLowerCase();
  if (mermaid !== undefined && MERMAID_VALUES.includes(mermaid)) out.mermaid = mermaid as MermaidTheme;
  const label = first("label", /^[^\n\r]+$/);
  if (label !== undefined) out.label = label;
  const vars: Record<string, string> = {};
  for (const d of directives) {
    if (d.name !== "mermaid-var" || d.value.includes("*")) continue;
    const m = /^([A-Za-z][A-Za-z0-9_]*)\s+(\S[\s\S]*)$/.exec(d.value);
    const [, name, value] = m ?? [];
    if (name !== undefined && value !== undefined) vars[name] = value.trim();
  }
  // Absent, not empty: the other fields are optional too, and a caller that spreads this object
  // must not gain a `mermaidVars: {}` that reads as "the theme declared none".
  if (Object.keys(vars).length > 0) out.mermaidVars = vars;
  const mods = first("modifiers", /^[^*]+$/);
  if (mods !== undefined) {
    const list = mods.split(/[\s,]+/).map((m) => m.toLowerCase()).filter(Boolean);
    if (list.length > 0) out.modifiers = list;
  }
  return out;
}
