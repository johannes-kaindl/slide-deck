// vendored from obsidian-kit@0.144.0, src/apps/slide-deck/obsidian/export.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { Notice, Platform, type App, type TFile } from "obsidian";
import { domToCanvas } from "modern-screenshot";
import { encodeCanvas } from "../../../kit-obsidian/raster-canvas";
import { loadDeck, type LoadedDeck } from "./adapter";
import { buildIsolatedDeck } from "../../../deck-core/dom/render-dom";
import { createIsolatedDeckIframe, isolatedDeckHtml } from "../../../deck-core/dom/iframe-host";
import { PRINT_CSS } from "../../../deck-core/dom/chrome-css";
import { isDesktopPrintAvailable, printHtmlToPdf, PrintToPdfError } from "../../../kit-obsidian/print-to-pdf";
import { geometryFor } from "../../../deck-core/pure/geometry";
import { getLang, t } from "../strings";
import { checkThemeCss } from "../../../kit/theme-css-check";
import { readCssUrls } from "../../../kit/css-rules";
import { bytesToBase64 } from "../../../kit/data-url";
import { CSP_LOOSE_FILE } from "../../../kit/csp";
import { shareExport, SHARE_EXPORT_STRINGS_DE, SHARE_EXPORT_STRINGS_EN } from "../../../kit-obsidian/share-export";
import { themeFileNotice } from "./theme-registry";
import { EXPORT_THEME_STRINGS_DE, EXPORT_THEME_STRINGS_EN, exportThemeProblemText } from "../../../kit-obsidian/theme-export";
import type { DeckDirectives, SlideDeck } from "../../../deck-core/pure/slide-model";
import type { ThemeRegistry } from "../../../deck-core/pure/presets";
import { ensureDir } from "../../../kit/ensure-dir";
import { collectFontFaces } from "../../../kit/font-faces";
import type { StyleSheetSource } from "../../../kit/collect-css";

/** Schriften, die Obsidian im Hauptdokument per `@font-face` laedt und die Themes beim Namen nennen (deck-core-Presets: `"Inter", system-ui, …`). */
export const HOST_FONT_FAMILIES: readonly string[] = ["Inter"];

/** Das eigene CSS des Nutzers mit Obsidians `@font-face`-Regeln fuer `HOST_FONT_FAMILIES` davor, fuer Vorschau, Messung und Export.
 *  Ohne sie faellt der Inter-Stack im isolierten Deck auf `system-ui`, und modern-screenshot setzt `system-ui` im foreignObject-Bild
 *  breiter als die Vorschau (Obsidian 1.15.1: 590,8 gegen 666,5 px); mit ihnen rendern Vorschau, Fit-Messung und PNG dieselbe Inter.
 *  Die Policy der Exportdatei (`font-src data:`) sperrt die `app:`-URL: das Druckmodul am Desktop bekommt die Schrift deshalb eingebettet
 *  ({@link embedAppFonts}). Die mobile HTML-Datei bleibt beim Rueckfall auf die Systemschrift; sie laeuft schmaler als Inter, die
 *  Fit-Messung bleibt also auf der sicheren Seite. */
export function withHostFonts(doc: StyleSheetSource, customCss: string): string {
  const { css } = collectFontFaces(doc, HOST_FONT_FAMILIES);
  return css === "" ? customCss : `${css}\n${customCss}`;
}

/** Ersetzt jedes `url("app://….woff2")` im CSS durch eine `data:`-URL mit den Bytes der Datei, damit die gedruckte Datei Obsidians Schrift
 *  traegt, ohne die Policy zu oeffnen. Nur Schriftdateien unter `app:`; was sich nicht lesen laesst, bleibt stehen (dann die Systemschrift). */
export async function embedAppFonts(css: string, load: (url: string) => Promise<Uint8Array> = loadBytes): Promise<string> {
  const calls = readCssUrls(css).calls.filter((c) => c.closed && /^app:[^?#]*\.woff2(?:[?#].*)?$/i.test(c.value));
  const loaded = new Map<string, string | null>();
  for (const { value } of calls) {
    if (loaded.has(value)) continue;
    try { loaded.set(value, `data:font/woff2;base64,${bytesToBase64(await load(value))}`); } catch { loaded.set(value, null); }
  }
  let out = "";
  let at = 0;
  for (const call of calls) {
    const data = loaded.get(call.value);
    if (!data) continue;
    out += `${css.slice(at, call.start)}url("${data}")`;
    at = call.end;
  }
  return out + css.slice(at);
}

/** Liest eine `app:`-URL aus Obsidians eigenem Paket. `requestUrl` kennt das Schema nicht, deshalb `fetch` des Fensters; es verlaesst den Rechner nicht. */
async function loadBytes(url: string): Promise<Uint8Array> {
  const response = await window.fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return new Uint8Array(await response.arrayBuffer());
}

/** Apply an explicit theme override (the toolbar's ephemeral try-on) onto a loaded deck. */
function withTheme(deck: SlideDeck, themeOverride?: string): SlideDeck {
  return themeOverride ? { ...deck, directives: { ...deck.directives, theme: themeOverride } } : deck;
}

/** Die Notiz als Deck mit dem Theme, mit dem gerendert wird (`themeOverride` schlaegt Frontmatter und Vorgabe, auch fuer die Modifier).
 *  `null` fuer eine fehlende oder keine Markdown-Datei. Beide Exporte und die CLI-Aktion `check` lesen hier. */
export async function loadThemedDeck(app: App, file: TFile | null, defaults: Partial<DeckDirectives> | undefined, registry: ThemeRegistry, themeOverride?: string): Promise<LoadedDeck | null> {
  const loaded = await loadDeck(app, file, defaults, { registry, themeKey: themeOverride });
  return loaded ? { ...loaded, deck: withTheme(loaded.deck, themeOverride) } : null;
}

/** Das eigene CSS nach der Wache des Kits (`checkThemeCss`, dieselbe wie bei epub-exporter und letterhead): Findet sie etwas, das nachladen oder sich verstecken wuerde (`@import`, ein fremdes
 *  `url(`, eine Zeichenketten-URL, ein verdeckender Escape, zu tiefe Schachtelung), fehlt das CSS als Ganzes (`css: ""`, es wird nicht umgeschrieben: ein Umschreiber ueber fremdes CSS ist nicht dicht)
 *  und `notice` nennt Zeile und Ziel in den Worten des Kits. Die Einstellung bleibt, wie getippt. Eine Exportdatei soll beim Oeffnen nichts nachladen; die Vorschau zeigt dasselbe wie der Export. */
export function guardCustomCss(customCss: string, lang: "en" | "de"): { css: string; notice: string | null } {
  const findings = checkThemeCss(customCss);
  if (findings.length === 0) return { css: customCss, notice: null };
  return { css: "", notice: exportThemeProblemText(lang === "de" ? EXPORT_THEME_STRINGS_DE : EXPORT_THEME_STRINGS_EN, { kind: "custom-css", findings }) };
}

/** Folien, CSS und Warnungen eines geladenen Decks, mit Obsidians Schriften vor dem eigenen CSS. Das eigene CSS geht durch {@link guardCustomCss}: `customCssNotice` ist die Meldung, wenn es fehlt.
 *  Alle Wege (Vorschau, PNG, PDF, CLI-Pruefung) bauen hier, deshalb steht die Wache hier und nirgends sonst. */
export async function buildThemedDeck(doc: Document, loaded: Pick<LoadedDeck, "deck" | "resolveEmbed">, registry: ThemeRegistry, customCss: string, lang: "en" | "de" = getLang() === "de" ? "de" : "en"): Promise<Awaited<ReturnType<typeof buildIsolatedDeck>> & { customCssNotice: string | null; themeCssNotice: string | null }> {
  const guarded = guardCustomCss(customCss, lang);
  const built = await buildIsolatedDeck(doc, loaded.deck, loaded.resolveEmbed, registry, withHostFonts(doc, guarded.css));
  return { ...built, customCssNotice: guarded.notice, themeCssNotice: themeFileNotice(registry, loaded.deck.directives.theme, lang) };
}

/** Die Exportdatei (mobil und die Vorlage des Desktop-Drucks): der Assembler des Kerns, der die Policy der losen Datei
 *  (`CSP_LOOSE_FILE` aus code-kit) selbst hinter das charset-meta setzt. Die Datei wird vom Betriebssystem geoeffnet, ohne den
 *  `sandbox`-Rahmen des Desktop-Pfads, und Skripte aus der Notiz (`html: true` im Markdown-Weg, kein Sanitizer) liefen dort:
 *  `default-src 'none'` sperrt Skripte, Rahmen und Verbindungen; Stile, `data:`-Bilder und -Schriften und https-Bilder bleiben. */
export function mobileDeckHtml(opts: { css: string; bodyHtml: string; extraCss?: string }): string {
  return isolatedDeckHtml({ ...opts, contentSecurityPolicy: CSP_LOOSE_FILE });
}

/** Versteckter Ordner der mobilen Exportdatei; `shareExport` leert ihn vor jedem Lauf. */
export const SHARE_DIR = ".slide-deck-export";

/** Mobile PDF path: window.print() is a no-op in the Obsidian mobile WebView, so hand the self-contained deck HTML to the share sheet
 *  (or the default app) from a hidden folder — the user prints/shares it to PDF from there. Nothing lands in the visible export folder. */
async function shareDeckHtml(app: App, file: TFile | null, slidesHtml: string[], css: string, geo: { width: number; height: number }): Promise<void> {
  const html = mobileDeckHtml({ css, bodyHtml: slidesHtml.join(""), extraCss: PRINT_CSS(geo.width, geo.height) });
  const strings = getLang() === "de" ? SHARE_EXPORT_STRINGS_DE : SHARE_EXPORT_STRINGS_EN;
  await shareExport(app, new TextEncoder().encode(html), { dir: SHARE_DIR, fileName: `${file?.basename ?? "deck"}.html`, mime: "text/html", strings: { ...strings, done: t("notice.printHint") } });
}

/** Rueckfall des Desktop-Exports: den isolierten iframe ueber den Druckdialog des Systems drucken.
 *  `allow-modals` braucht `contentWindow.print()` an einem Rahmen mit `sandbox`. */
async function printViaIframe(doc: Document, win: Window, slidesHtml: string[], css: string, geo: { width: number; height: number }): Promise<void> {
  const host = await createIsolatedDeckIframe(doc, { css, extraCss: PRINT_CSS(geo.width, geo.height), bodyHtml: slidesHtml.join(""), width: geo.width, sandbox: "allow-same-origin allow-modals" });
  const frameWin = host.iframe.contentWindow;
  let done = false;
  let safetyTimer: ReturnType<typeof win.setTimeout> | undefined;
  const cleanup = () => {
    if (done) return;
    done = true;
    if (safetyTimer !== undefined) win.clearTimeout(safetyTimer);
    frameWin?.removeEventListener("afterprint", cleanup);
    host.dispose();
  };
  // afterprint fires on the printed window — the iframe's own contentWindow, not the parent.
  frameWin?.addEventListener("afterprint", cleanup);
  win.setTimeout(() => { try { frameWin?.print(); } catch { new Notice(t("notice.printFailed")); cleanup(); } }, 200);
  safetyTimer = win.setTimeout(cleanup, 60000);
}

/** Legt `<Exportordner>/<Notizname>.<ext>` an (Ordner bei Bedarf) und liefert den Pfad. */
async function writeExportFile(app: App, file: TFile | null, exportFolder: string, ext: "pdf", bytes: Uint8Array): Promise<string> {
  const adapter = app.vault.adapter;
  const root = exportFolder.replace(/\/+$/, "") || "Slide-Deck-Export";
  await ensureDir(adapter, root);
  const path = `${root}/${file?.basename ?? "deck"}.${ext}`;
  await adapter.writeBinary(path, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  return path;
}

/** `mobile` waehlt zwischen den Zweigen (lose HTML-Datei oder Desktop-Druck: Kit-Druckmodul, sonst Druck des iframe); `printer` ersetzt das Kit-Modul in Tests und im GUI-Smoke; der
 *  Vorgabewert ist die Plattform, nur der GUI-Smoke (PD1) gibt ihn vor, weil `emulateMobile` `Platform.isDesktopApp` nicht aendert. */
export async function exportPdf(app: App, doc: Document, win: Window, file: TFile | null, registry: ThemeRegistry, defaults?: Partial<DeckDirectives>, customCss = "", themeOverride?: string, exportFolder = "Slide-Deck-Export", mobile = !Platform.isDesktopApp, printer: typeof printHtmlToPdf = printHtmlToPdf): Promise<void> {
 try {
  const loaded = await loadThemedDeck(app, file, defaults, registry, themeOverride);
  if (!loaded || loaded.deck.slides.length === 0) { new Notice(t("notice.noActiveNote")); return; }
  const geo = geometryFor(loaded.deck.directives.aspect);
  new Notice(t("notice.exporting"));
  const { slidesHtml, css, customCssNotice, themeCssNotice } = await buildThemedDeck(doc, loaded, registry, customCss);
  if (customCssNotice !== null) new Notice(customCssNotice);
  if (themeCssNotice !== null) new Notice(themeCssNotice);
  if (mobile) { await shareDeckHtml(app, file, slidesHtml, css, geo); return; }
  // Desktop: das Kit-Druckmodul schreibt das PDF ohne Dialog in den Exportordner. `@page { size: <Canvas>px }` aus PRINT_CSS bestimmt die
  // Seite (das Modul druckt mit `preferCSSPageSize`), die Policy-Datei ist dieselbe wie im mobilen Weg. Scheitert der Druck, bleibt der alte Weg.
  if (isDesktopPrintAvailable()) {
    try {
      const html = mobileDeckHtml({ css: await embedAppFonts(css), bodyHtml: slidesHtml.join(""), extraCss: PRINT_CSS(geo.width, geo.height) });
      const bytes = await printer(doc, html, { pageSize: "A4", printBackground: true });
      const path = await writeExportFile(app, file, exportFolder, "pdf", bytes);
      new Notice(t("notice.pdfSaved", path));
      return;
    } catch (e) {
      if (!(e instanceof PrintToPdfError)) throw e;
      new Notice(t("notice.printModuleFailed", e.kind));
    }
  }
  await printViaIframe(doc, win, slidesHtml, css, geo);
 } catch (e) { new Notice(t("notice.exportFailed", String(e))); }
}

export async function exportImages(app: App, doc: Document, file: TFile | null, registry: ThemeRegistry, defaults?: Partial<DeckDirectives>, scale = 2, customCss = "", exportFolder = "Slide-Deck-Export", themeOverride?: string): Promise<void> {
 try {
  const loaded = await loadThemedDeck(app, file, defaults, registry, themeOverride);
  if (!loaded || loaded.deck.slides.length === 0) { new Notice(t("notice.noActiveNote")); return; }
  const geo = geometryFor(loaded.deck.directives.aspect);
  new Notice(t("notice.exporting"));
  const { slidesHtml, css, customCssNotice, themeCssNotice } = await buildThemedDeck(doc, loaded, registry, customCss);
  if (customCssNotice !== null) new Notice(customCssNotice);
  if (themeCssNotice !== null) new Notice(themeCssNotice);
  const adapter = app.vault.adapter;
  const base = file?.basename ?? "deck";
  const root = exportFolder.replace(/\/+$/, "") || "Slide-Deck-Export";
  const folder = `${root}/${base}`;
  await ensureDir(adapter, folder);   // legt die Wurzel mit an
  const host = await createIsolatedDeckIframe(doc, { css, bodyHtml: slidesHtml.join(""), width: geo.width });
  try {
    const slides = Array.from(host.contentDoc.querySelectorAll<HTMLElement>(".sd-slide"));
    const view = host.contentDoc.defaultView;
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      if (!slide) continue;
      // modern-screenshot's backgroundColor option fills the canvas AND forces
      // `background-color !important` on the cloned root. Passing the slide's own
      // computed --sd-bg keeps the theme background (a hardcoded "#fff" would paint
      // every theme white); fall back to white only if the slide is transparent.
      const slideBg = view ? view.getComputedStyle(slide).backgroundColor : "";
      const backgroundColor = slideBg && slideBg !== "rgba(0, 0, 0, 0)" && slideBg !== "transparent" ? slideBg : "#fff";
      const canvas = await domToCanvas(slide, { width: geo.width, height: geo.height, scale, backgroundColor });
      const png = await encodeCanvas(canvas, { format: "png" });
      if (!png.ok) throw new Error(png.detail);
      const path = `${folder}/${String(i + 1).padStart(2, "0")}-${base}.png`;
      await adapter.writeBinary(path, png.bytes.buffer as ArrayBuffer);
    }
    new Notice(t("export.done", slides.length));
  } finally { host.dispose(); }
 } catch (e) { new Notice(t("notice.exportFailed", String(e))); }
}
