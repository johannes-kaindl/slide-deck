// vendored from obsidian-kit@0.168.0, src/apps/slide-deck/obsidian/theme-registry.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { type App } from "obsidian";
import { mergeThemes, listThemes, resolveTheme, type ThemeEntry, type ThemeRegistry } from "../../../deck-core/pure/presets";
import { builtinThemeEntries, userThemeEntry } from "../../../deck-core/pure/deck-css";
import { presetFor, presetTokensCss, THEME_ALIASES } from "../../../deck-core/pure/presets";
import { mapThemeValues, valuesToCss, type ThemeMapping, type ThemeVariant } from "../../../kit/theme-roles";
import { ACTIVE_THEME_KEY, INSTALLED_THEME_PREFIX, ThemeSourceStore } from "../../../kit-obsidian/theme-source-store";
import { EXPORT_THEME_STRINGS_DE, EXPORT_THEME_STRINGS_EN, exportThemeProblemText, readExportTheme, type ExportThemeProblem } from "../../../kit-obsidian/theme-export";
import { checkThemeCss, type ThemeCssFinding } from "../../../kit/theme-css-check";
import { resolveThemeSettingStrings, themeCssFindingText, THEME_SETTING_STRINGS_DE, THEME_SETTING_STRINGS_EN } from "../../../kit-obsidian/theme-settings";
import { getLang, tIn } from "../strings";
import { VENDOR_CSS } from "../core/vendor-css";

/** Befunde der Theme-Dateien, deren CSS fehlt, je Registry und Schluessel: so wandern sie mit der Registry zu jedem Aufrufer von `buildThemedDeck`. */
const leftOut = new WeakMap<ThemeRegistry, ReadonlyMap<string, ThemeCssFinding[]>>();

/** So viele Befunde stehen in einer Meldung. */
const MAX_FINDINGS = 3;

/** Die Meldung, wenn das Theme `key` ohne sein CSS gebaut wird (Datei aus dem Themen-Ordner mit Befund), sonst `null`. */
export function themeFileNotice(registry: ThemeRegistry, key: string, lang: "en" | "de"): string | null {
  const left = leftOut.get(registry);
  if (!left) return null; // ohne `ThemeStore` gibt es keine Befunde
  // Befunde stehen unter dem Namen der Datei: ein Alias (`dark`) meint die Datei, auf die er auflöst.
  const file = resolveTheme(registry, key).key;
  const findings = left.get(file);
  if (!findings) return null;
  const strings = lang === "de" ? THEME_SETTING_STRINGS_DE : THEME_SETTING_STRINGS_EN;
  return tIn(lang, "notice.themeCssLeftOut", file, findings.slice(0, MAX_FINDINGS).map((f) => themeCssFindingText(strings, f)).join("; "));
}

/** Der eigene Frontmatter-Schlüssel des Decks (Entscheidung E9): er geht `theme:` vor (E6). */
export const DECK_THEME_FRONTMATTER = "deck-theme";

/** Die Brücke: Obsidians Variablen auf die Token des Decks. Was eine Variante nicht liefert, fällt auf den nächsten Wert derselben Variante zurück,
 *  sonst bleibt der Token des Standard-Themes. */
const DECK_TOKENS: ThemeMapping = {
  "--sd-bg": "background", "--sd-fg": "text", "--sd-accent": ["accentText", "accent"], "--sd-muted": ["textMuted", "text"],
  "--sd-surface": ["surface", "background"], "--sd-code-bg": ["codeBackground", "surface", "background"], "--sd-callout-fg": "text",
  "--sd-callout-note": "info", "--sd-callout-info": "info", "--sd-callout-tip": "good", "--sd-callout-warning": "warning", "--sd-callout-danger": "error",
  "--sd-font": "fontText", "--sd-heading-font": "fontText", "--sd-mono": "fontMonospace",
};

/** Das Theme, das eine Notiz selbst nennt, und die Eigenschaft, aus der es stammt: die erste mit nicht leerem Text, `deck-theme` vor `theme` (E6). Vorschau, „Setzen“ und CLI lesen hier. */
export function statedTheme(fm: Record<string, unknown> | null | undefined): { key: string; property: string } | null {
  for (const property of [DECK_THEME_FRONTMATTER, "theme"]) {
    const key = fm?.[property];
    if (typeof key === "string" && key.trim() !== "") return { key, property };
  }
  return null;
}

/** Wohin „Theme setzen“ schreibt: dorthin, woher gelesen wird, sonst nach `theme`. Eine Liste, ein Objekt oder eine Zahl in `theme` ist eine eigene Eigenschaft der Notiz und bleibt stehen. */
export function themePropertyToSet(fm: Record<string, unknown> | null | undefined): string {
  const own = fm?.theme;
  return statedTheme(fm)?.property ?? (own === undefined || own === null || typeof own === "string" ? "theme" : DECK_THEME_FRONTMATTER);
}

/** Ein Obsidian-Theme (aktiv oder installiert); seine Werte werden erst beim Bauen gelesen. */
export const isObsidianThemeKey = (key: string): boolean => key === ACTIVE_THEME_KEY || key.startsWith(INSTALLED_THEME_PREFIX);

interface BuildTheme { registry: ThemeRegistry; notice: string | null }

/** Je Registry der Weg, auf dem `themeForBuild` die Werte eines Obsidian-Themes holt (wie `leftOut`: er wandert mit der Registry). */
const lazy = new WeakMap<ThemeRegistry, (key: string, doc: Document, lang: "en" | "de") => Promise<BuildTheme>>();

/** Die Registry, mit der das Theme `key` gebaut wird, und die Meldung dazu. Eingebaute und Ordner-Themes bekommen die Registry unverändert. */
export async function themeForBuild(registry: ThemeRegistry, key: string, doc: Document, lang: "en" | "de"): Promise<BuildTheme> {
  const materialize = lazy.get(registry);
  // Ohne Weg stammt die Registry nicht aus dem `ThemeStore`: dort ist über die Themes nichts zu sagen.
  if (!materialize) return { registry, notice: themeFileNotice(registry, key, lang) };
  // Eine Ordner-Datei `obsidian.css` (source „user“) ist kein Obsidian-Theme: ihr CSS steht schon in der Registry.
  if (isObsidianThemeKey(key) && registry.has(key) && registry.get(key)?.source !== "user") return materialize(key, doc, lang);
  if (!registry.has(key) && !registry.has(THEME_ALIASES[key] ?? "")) {
    const strings = lang === "de" ? EXPORT_THEME_STRINGS_DE : EXPORT_THEME_STRINGS_EN;
    const fallback = resolveTheme(registry, key);
    return { registry, notice: exportThemeProblemText(strings, { kind: "unknown", value: key, fallback: fallback.label ?? fallback.key }) };
  }
  return { registry, notice: themeFileNotice(registry, key, lang) };
}

/** Owns the merged theme registry (builtins + user .css + Obsidian themes) on the kit's theme source. refresh() re-scans. */
export class ThemeStore {
  private map: ThemeRegistry = mergeThemes(builtinThemeEntries(VENDOR_CSS), []).map;
  private listed: ThemeEntry[] = listThemes(this.map);
  readonly source: ThemeSourceStore;

  constructor(app: App, getFolder: () => string, customCss: () => string = () => "") {
    this.source = new ThemeSourceStore({
      app,
      builtins: builtinThemeEntries(VENDOR_CSS).map((e) => ({ key: e.key, label: e.label ?? e.key })),
      defaultKey: "kami", aliases: THEME_ALIASES, labelPrefix: "sd",
      folder: getFolder, customCss, folderMayShadowActive: true,
    });
  }

  getMap(): ThemeRegistry { return this.map; }
  getThemes(): ThemeEntry[] { return [...this.listed]; }
  resolve(key: string): ThemeEntry { return resolveTheme(this.map, key); }

  async refresh(): Promise<void> {
    await this.source.refresh();
    const choices = this.source.list();
    const files = choices.flatMap((c) => (c.kind === "folder" ? [c] : []));
    // Eine Theme-Datei geht durch dieselbe Wache wie das eigene CSS (`checkThemeCss`): mit Befund fehlt ihr CSS als Ganzes (kein Umschreiben), das Theme bleibt waehlbar.
    const findings = new Map(files.map((f) => [f.key, checkThemeCss(f.css)] as const).filter(([, found]) => found.length > 0));
    const users = files.map((f) => userThemeEntry(f.key, findings.has(f.key) ? "" : f.css, VENDOR_CSS));
    const { map, warnings } = mergeThemes(builtinThemeEntries(VENDOR_CSS), users);
    const strings = resolveThemeSettingStrings({ lang: getLang() === "de" ? "de" : "en" });
    const obsidian = choices.flatMap((c): ThemeEntry[] => (c.kind === "active" || c.kind === "installed"
      ? [{ ...userThemeEntry(c.key, "", VENDOR_CSS), source: "builtin", label: c.kind === "active" ? strings.activeLabel : strings.installedLabel.replace("{name}", () => c.name) }]
      : []));
    this.listed = [...listThemes(map), ...obsidian];
    for (const e of obsidian) map.set(e.key, e);
    this.map = map;
    leftOut.set(map, findings);
    lazy.set(map, (key, doc, lang) => this.materialize(map, key, doc, lang));
    for (const w of warnings) console.warn(`[slide-deck] ${w}`);
  }

  /** Liest das Obsidian-Theme frisch und setzt seine Werte als Token über die des Standard-Themes; hell oder dunkel wie das Fenster. Wirft nie. */
  private async materialize(map: ThemeRegistry, key: string, doc: Document, lang: "en" | "de"): Promise<BuildTheme> {
    const read = await readExportTheme(this.source, { ownKey: DECK_THEME_FRONTMATTER, setting: key });
    const { values } = read;
    const mode: ThemeVariant = doc.body.classList.contains("theme-dark") ? "dark" : "light";
    const other: ThemeVariant = mode === "dark" ? "light" : "dark";
    const hasColors = (v: ThemeVariant): boolean => values !== null && mapThemeValues(values, { "--sd-bg": "background", "--sd-fg": "text" }, v).entries.length === 2;
    const variant = !hasColors(mode) && hasColors(other) ? other : mode;
    const problems = read.problems.filter((p: ExportThemeProblem) => p.kind === "failed" || p.kind === "unknown" || (p.kind === "no-colors" && !hasColors(variant)));
    const strings = lang === "de" ? EXPORT_THEME_STRINGS_DE : EXPORT_THEME_STRINGS_EN;
    const notice = problems.length === 0 ? null : problems.map((p) => exportThemeProblemText(strings, p)).join(" ");
    const base = presetFor("kami");
    const tokens = values === null ? "" : valuesToCss(values, DECK_TOKENS, variant);
    const themeCss = `${presetTokensCss(base)}\n.sd-slide{ background-color: var(--sd-bg);\n${tokens}\n}`;
    const placeholder = map.get(key) as ThemeEntry;
    const dark = variant === "dark" && hasColors(variant);
    const entry: ThemeEntry = { ...placeholder, themeCss, hljs: (dark ? VENDOR_CSS.hljs["github-dark"] : VENDOR_CSS.hljs.github) ?? placeholder.hljs };
    return { registry: new Map(map).set(key, entry), notice };
  }
}
