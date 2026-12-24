// vendored from obsidian-kit@0.167.0, src/apps/slide-deck/obsidian/adapter.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { resolveLinkTarget } from "../../../kit-obsidian/resolve-link";
import { restoreFor } from "../../../kit-obsidian/pseudonymizer-call";
import { readPseudonymizerApi } from "../../../kit-obsidian/capability-apis";
import { getLang } from "../strings";
import { getFrontMatterInfo, parseYaml, type App, TFile } from "obsidian";
import { parseDeck, type DeckDirectives, type SlideDeck } from "../../../deck-core/pure/slide-model";
import { resolveTheme, type ThemeRegistry } from "../../../deck-core/pure/presets";
import { embedPaths } from "../../../deck-core/pure/render/md2html";
import { statedTheme } from "./theme-registry";
import { binaryToDataUrl, mimeForExtension } from "../../../kit/data-url";

/** The modifier names a theme declares for itself (`/* sd-modifiers: … *\/`), for handing to
 *  `parseDeck` as `knownModifiers`. Without them a theme with its own variants reports one
 *  `modifier-unknown` per slide for a state that is exactly as intended.
 *
 *  Pulled out of `loadDeck` on purpose: in there a test would need an App mock, here a
 *  registry suffices. `resolveTheme` is total and falls back to kami, so an unknown key
 *  yields the fallback's declarations — not the last theme's. */
export function knownModifiersFor(registry: ThemeRegistry, themeKey: string | undefined): readonly string[] | undefined {
  if (!themeKey) return undefined;
  return resolveTheme(registry, themeKey).modifiers;
}

export interface LoadedDeck {
  deck: SlideDeck;
  resolveEmbed: (ref: string) => string | null;
  frontmatterTheme?: string; // the note's OWN theme: key (undefined if it has none) — drives the preview source label
  placeholderNotice?: string; // the Pseudonymizer's message when „Klartext zeigen“ is on but the placeholders could not be restored
}

/** Der Quelltext, wie die Vorschau und die Exporte ihn zeigen sollen (Design-Spec pseudonymizer 8.6: „was eingeblendet ist, wird exportiert“; slide-deck rendert selbst und ruft deshalb `restore`).
 *  Klartext nur, wenn das Plugin „Klartext zeigen“ ausdrücklich meldet: fehlt es, ist der Schalter aus oder meldet eine ältere Version das Feld nicht, bleiben die Platzhalter.
 *  Platzhalter in Link-Zielen, Bild-URLs und Code bleiben stehen. Lässt sich nicht alles zurücksetzen, bleibt der ganze Text wie er ist und `notice` sagt warum. Nichts davon wird in die Notiz geschrieben. */
function shownSource(app: App, source: string): { source: string; notice?: string } {
  let show = false;
  try { show = readPseudonymizerApi(app)?.status().showPlaintext === true; } catch { show = false; }
  if (!show) return { source };
  const outcome = restoreFor(app, "if-available", source, "slide-deck", { skipAddressesAndCode: true, strings: { lang: getLang() === "de" ? "de" : "en" } });
  return outcome.kind === "release" ? { source: outcome.text } : { source, notice: outcome.message };
}

/** Das Theme, das die Notiz selbst nennt: `deck-theme` vor `theme:` (E6). Mit `text` aus dessen Frontmatter: der metadataCache zieht erst nach dem Speichern nach. Halb getipptes YAML heißt „keins“. */
function noteTheme(app: App, file: TFile, text?: string): string | undefined {
  let fm: Record<string, unknown> | null | undefined;
  if (text === undefined) fm = app.metadataCache.getFileCache(file)?.frontmatter;
  else try { fm = parseYaml(getFrontMatterInfo(text).frontmatter) as Record<string, unknown> | null; } catch { /* halb getippt */ }
  return statedTheme(fm)?.key;
}

/** Load a specific Markdown file as a deck. Returns null for a missing or non-Markdown file. */
export async function loadDeck(
  app: App, file: TFile | null, defaults?: Partial<DeckDirectives>,
  /** `plaintext`: Platzhalter des Pseudonymizers zurücksetzen (nur Anzeige und Export; die CLI gibt nichts davon hinaus).
   *  `text`: der Text der Notiz, wenn der Aufrufer ihn schon hat (siehe `noteText`); ohne ihn gilt die Platte. */
  opts?: { registry?: ThemeRegistry; themeKey?: string; plaintext?: boolean; text?: string },
): Promise<LoadedDeck | null> {
  if (!file || file.extension !== "md") return null; // only Markdown notes become decks (skip PDFs etc.)
  const read = opts?.text ?? await app.vault.read(file);
  const { source, notice } = opts?.plaintext ? shownSource(app, read) : { source: read, notice: undefined };
  // Which theme's modifiers count has to be known BEFORE parsing — and it is: `theme:` is
  // readable without touching the deck. An explicit `themeKey` (preview dropdown, export
  // override) outranks it, because that is the theme the slides will actually be rendered with.
  const frontmatterTheme = noteTheme(app, file, opts?.text);
  const themeKey = opts?.themeKey ?? frontmatterTheme ?? defaults?.theme;
  const knownModifiers = opts?.registry ? knownModifiersFor(opts.registry, themeKey) : undefined;
  const parsed = parseDeck(source, defaults, knownModifiers ? { knownModifiers } : undefined);
  // deck-core kennt nur `theme:`; ein `deck-theme` setzt sich hier durch.
  const deck = frontmatterTheme === undefined ? parsed : { ...parsed, directives: { ...parsed.directives, theme: frontmatterTheme } };
  // Embeds vorab zu Data-URLs (synchroner resolveEmbed-Vertrag fürs Core)
  const cache = new Map<string, string>();
  const refs = new Set<string>();
  // Cache und Suche arbeiten am Pfad, den deck-core an `resolveEmbed` gibt (`![[a.svg#x|48]]` -> "a.svg"); Code bleibt aussen vor.
  // Je Region, so wie gerendert wird: über die ganze Folie gelesen verrutschten Code-Grenzen über die Spalte hinweg.
  for (const s of deck.slides) for (const region of s.regions) for (const ref of embedPaths(region)) refs.add(ref);
  for (const ref of refs) {
    const hit = resolveLinkTarget(app, ref, file.path);
    if (hit.ok && mimeForExtension(hit.file.extension) !== null) {
      try { cache.set(ref, binaryToDataUrl(await app.vault.readBinary(hit.file), hit.file.extension)); } catch { /* missing -> warning later */ }
    }
  }
  return { deck, resolveEmbed: (ref) => cache.get(ref) ?? null, frontmatterTheme, ...(notice === undefined ? {} : { placeholderNotice: notice }) };
}

/** Convenience: load the currently active note as a deck. */
export function loadActiveDeck(app: App, defaults?: Partial<DeckDirectives>): Promise<LoadedDeck | null> {
  return loadDeck(app, app.workspace.getActiveFile(), defaults);
}
