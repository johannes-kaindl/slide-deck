// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/export.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { Notice, Platform, type App, type TFile } from "obsidian";
import { domToCanvas } from "modern-screenshot";
import { PdfWriter } from "../../../kit/pdf/writer";
import { encodeCanvas } from "../../../kit-obsidian/raster-canvas";
import { loadDeck, type LoadedDeck } from "./adapter";
import { deckRemoteGate, remoteAllowance } from "./remote-content";
import { stripRemote } from "../../../kit-obsidian/remote-strip";
import { withTimeout } from "../../../kit/timeout";
import { noteText } from "./note-text";
import { buildIsolatedDeck } from "../../../deck-core/dom/render-dom";
import { createIsolatedDeckIframe, isolatedDeckHtml } from "../../../deck-core/dom/iframe-host";
import { PRINT_CSS } from "../../../deck-core/dom/chrome-css";
import { printViaFrame } from "../../../kit-obsidian/print-frame";
import { isDesktopPrintAvailable, printHtmlToPdf, PrintToPdfError } from "../../../kit-obsidian/print-to-pdf";
import { geometryFor } from "../../../deck-core/pure/geometry";
import { getLang, t } from "../strings";
import { checkThemeCss } from "../../../kit/theme-css-check";
import { CSP_LOOSE_FILE } from "../../../kit/csp";
import { buildScreenDocument } from "../../../kit/screen-document";
import { PRESENT_CSS, PRESENT_SCRIPT, presentationParts } from "../../../deck-core/dom/present";
import { embedAppFonts, withHostFonts } from "../../../kit-obsidian/host-fonts";
import { shareExport, shareExportStrings } from "../../../kit-obsidian/share-export";
import { themeForBuild } from "./theme-registry";
import { EXPORT_THEME_STRINGS_DE, EXPORT_THEME_STRINGS_EN, exportThemeProblemText } from "../../../kit-obsidian/theme-export";
import type { DeckDirectives, SlideDeck } from "../../../deck-core/pure/slide-model";
import type { ThemeRegistry } from "../../../deck-core/pure/presets";
import { writeExportOutput } from "../../../kit-obsidian/export-output";
import { normalizeVaultDir } from "../../../kit/vault-path";
import { sanitizeBase } from "../../../kit/filename-template";

/** Apply an explicit theme override (the toolbar's ephemeral try-on) onto a loaded deck. */
function withTheme(deck: SlideDeck, themeOverride?: string): SlideDeck {
  return themeOverride ? { ...deck, directives: { ...deck.directives, theme: themeOverride } } : deck;
}

/** Die Notiz als Deck mit dem Theme, mit dem gerendert wird (`themeOverride` schlaegt Frontmatter und Vorgabe, auch fuer die Modifier).
 *  `null` fuer eine fehlende oder keine Markdown-Datei. Beide Exporte und die CLI-Aktion `check` lesen hier; nur die Exporte mit `plaintext`:
 *  Klartext des Pseudonymizers (siehe `loadDeck`) und der Text, wie er im Editor steht. Was die Vorschau zeigt, wird exportiert, auch wenn Obsidian es noch nicht gespeichert hat. */
export async function loadThemedDeck(app: App, file: TFile | null, defaults: Partial<DeckDirectives> | undefined, registry: ThemeRegistry, themeOverride?: string, plaintext = false): Promise<LoadedDeck | null> {
  const text = plaintext && file ? await noteText(app, file) : undefined;
  const loaded = await loadDeck(app, file, defaults, { registry, themeKey: themeOverride, plaintext, text });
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
 *  Alle Wege (Vorschau, PNG, PDF, CLI-Pruefung) bauen hier, deshalb steht die Wache hier und nirgends sonst. Ebenso die Sperre der Netzinhalte (`remote-content`): ohne
 *  `remoteAllowed` laedt nichts aus dem Netz, und `contentSecurityPolicy` gehoert an jeden Rahmen, in dem die Folien danach stehen. */
export async function buildThemedDeck(doc: Document, loaded: Pick<LoadedDeck, "deck" | "resolveEmbed">, registry: ThemeRegistry, customCss: string, lang: "en" | "de" = getLang() === "de" ? "de" : "en", remoteAllowed = false): Promise<Awaited<ReturnType<typeof buildIsolatedDeck>> & { customCssNotice: string | null; themeCssNotice: string | null; wantsRemote: boolean; contentSecurityPolicy?: string }> {
  const guarded = guardCustomCss(customCss, lang);
  const themed = await themeForBuild(registry, loaded.deck.directives.theme, doc, lang);
  const gate = deckRemoteGate(doc, remoteAllowed, t("remote.diagram"));
  const built = await buildIsolatedDeck(doc, loaded.deck, loaded.resolveEmbed, themed.registry, withHostFonts(doc, guarded.css), gate.guards);
  const slidesHtml = gate.slides(built.slidesHtml);
  const { contentSecurityPolicy } = gate.guards;
  return { ...built, slidesHtml, customCssNotice: guarded.notice, themeCssNotice: themed.notice, wantsRemote: gate.wantsRemote(), ...(contentSecurityPolicy === undefined ? {} : { contentSecurityPolicy }) };
}

/** Die Druckvorlage des Desktop-PDF: der Assembler des Kerns, der die Policy der losen Datei
 *  (`CSP_LOOSE_FILE` aus code-kit) selbst hinter das charset-meta setzt. Das Druckfenster des Moduls ist kein
 *  `sandbox`-Rahmen, und Skripte aus der Notiz (`html: true` im Markdown-Weg, kein Sanitizer) liefen dort:
 *  `default-src 'none'` sperrt Skripte, Rahmen und Verbindungen; Stile, `data:`-Bilder und -Schriften und https-Bilder bleiben. */
export function mobileDeckHtml(opts: { css: string; bodyHtml: string; extraCss?: string; contentSecurityPolicy?: string }): string {
  return isolatedDeckHtml({ ...opts, contentSecurityPolicy: opts.contentSecurityPolicy ?? CSP_LOOSE_FILE });
}

/** Versteckter Ordner der mobilen Exportdatei; `shareExport` leert ihn vor jedem Lauf. */
export const SHARE_DIR = ".slide-deck-export";

/** Bis 0.30.0 lag die mobile Datei als HTML in `SHARE_DIR`; `shareExport` hielte sie jetzt für fremd und fragte bei jedem Export nach. */
async function removeLegacyHtml(app: App): Promise<void> {
  const adapter = app.vault.adapter;
  if (!(await adapter.exists(SHARE_DIR))) return;
  for (const f of (await adapter.list(SHARE_DIR)).files) if (f.toLowerCase().endsWith(".html")) await adapter.remove(f);
}

/** Was die Ausgabewege vom Bau brauchen; `contentSecurityPolicy` steht nur bei gesperrten Netzinhalten. */
type DeckPages = { slidesHtml: string[]; css: string; contentSecurityPolicy?: string };
const policyOf = ({ contentSecurityPolicy }: DeckPages): { contentSecurityPolicy?: string } => (contentSecurityPolicy === undefined ? {} : { contentSecurityPolicy });

/** So lange darf eine Folie zum Rastern brauchen: Eine Quelle, die nie fertig lädt, hielte den Export sonst für immer an.
 *  Länger als die 30 s, nach denen `modern-screenshot` eine erlaubte, langsame Quelle selbst aufgibt und weiterzeichnet. */
export const RASTER_TIMEOUT_MS = 60_000;

/** Die Folien für den Druck. Das Druckfenster ist kein `sandbox`-Rahmen, und keine Policy sperrt dort eine Weiterleitung: `meta`, `base` und `link` gehen, und was erst erneutes
 *  Parsen zu einem solchen Element machte, bleibt Text (wie `presentationParts`). */
export function printableSlides(doc: Document, slidesHtml: readonly string[]): string {
  const joined = slidesHtml.join("");
  if (!/<(?:meta|base|link)\b/i.test(joined)) return joined;
  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const { body } = new Parser().parseFromString(joined, "text/html");
  for (const el of Array.from(body.querySelectorAll("meta, base, link"))) el.remove();
  return body.innerHTML.replace(/<(?=\/?(?:meta|base|link)\b)/gi, "&lt;");
}

/** Rastert jede Folie im isolierten Rahmen (PNG-Export und mobiles PDF) und reicht die Bytes der Reihe nach an `each`; liefert die Zahl der Folien. */
async function rasterSlides(
  doc: Document, built: DeckPages, geo: { width: number; height: number },
  image: { format: "png" | "jpeg"; quality?: number; scale: number },
  each: (bytes: Uint8Array, index: number, size: { width: number; height: number }) => Promise<void> | void,
): Promise<number> {
  const host = await createIsolatedDeckIframe(doc, { css: built.css, bodyHtml: built.slidesHtml.join(""), width: geo.width, ...policyOf(built) });
  try {
    // Gesperrt: der fertige Baum des Rahmens noch einmal, denn `domToCanvas` holt selbst, was darin steht.
    if (built.contentSecurityPolicy !== undefined) stripRemote(host.contentDoc.body);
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
      const drawn = await withTimeout(domToCanvas(slide, { width: geo.width, height: geo.height, scale: image.scale, backgroundColor }), RASTER_TIMEOUT_MS, window);
      if (drawn.timedOut) throw new Error(t("notice.rasterTimeout", i + 1));
      const canvas = drawn.value;
      const encoded = await encodeCanvas(canvas, { format: image.format, quality: image.quality });
      if (!encoded.ok) throw new Error(encoded.detail);
      await each(encoded.bytes, i, { width: canvas.width, height: canvas.height });
    }
    return slides.length;
  } finally { host.dispose(); }
}

/** Mobile PDF path: window.print() is a no-op in the Obsidian mobile WebView, so every slide is rasterised and becomes one page of a PDF
 *  (kit `pure/pdf/writer`), handed to the share sheet (or the default app) from a hidden folder; nothing lands in the visible export folder.
 *  Page size: the slide canvas in CSS pixels as points (x 0.75), the same size the desktop print takes from `@page`. */
async function shareDeckPdf(app: App, doc: Document, file: TFile | null, built: DeckPages, geo: { width: number; height: number }): Promise<void> {
  const pdf = new PdfWriter(geo.width * 0.75, geo.height * 0.75);
  await rasterSlides(doc, built, geo, { format: "jpeg", quality: 0.92, scale: 2 }, (bytes, _i, size) => {
    const name = pdf.addJpeg(bytes, size.width, size.height);
    pdf.addPage().image(name, 0, 0, pdf.pageWPt, pdf.pageHPt);
  });
  await removeLegacyHtml(app);
  await shareExport(app, pdf.build(), { dir: SHARE_DIR, fileName: `${sanitizeBase(file?.basename ?? "deck", "deck")}.pdf`, mime: "application/pdf", strings: shareExportStrings(getLang() === "de" ? "de" : "en") });
}

/** Rueckfall des Desktop-Exports: den isolierten iframe ueber den Druckdialog des Systems drucken (Kit `printViaFrame`: Aufraeumen nach `afterprint`, Netz nach 60 s,
 *  ein zweiter Druck beendet den ersten). `allow-modals` braucht `contentWindow.print()` an einem Rahmen mit `sandbox`; der Rahmen wartet schon auf Laden und Schriften. */
async function printViaIframe(doc: Document, built: DeckPages, geo: { width: number; height: number }): Promise<void> {
  const host = await createIsolatedDeckIframe(doc, { css: built.css, extraCss: PRINT_CSS(geo.width, geo.height), bodyHtml: printableSlides(doc, built.slidesHtml), width: geo.width, sandbox: "allow-same-origin allow-modals", ...policyOf(built) });
  printViaFrame(host.iframe, { doc, dispose: () => host.dispose(), onError: () => { new Notice(t("notice.printFailed")); } });
}

/** Der Export-Ordner der Einstellung als Vault-Pfad; leer (auch nur Schrägstriche) heißt Vorgabeordner, nicht Vault-Wurzel. */
const exportRoot = (exportFolder: string): string => normalizeVaultDir(exportFolder) || "Slide-Deck-Export";

/** Schreibt `<folder>/<baseName><extension>` abbruchsicher über den Exportschreiber des Kits (eine vorhandene Datei wird ersetzt, ein Abbruch lässt die alte heil) und liefert den Pfad. */
async function writeExportFile(app: App, bytes: Uint8Array, folder: string, baseName: string, extension: ".pdf" | ".png" | ".html", mime: string): Promise<string> {
  const written = await writeExportOutput(app, bytes, { destination: "customFolder", customFolder: folder, baseName, extension, mime, noteDir: "", attachmentPath: "", ifExists: "replace", fallbackName: "deck" });
  if (!written.ok) throw new Error(written.message);
  if (written.destination === "share") throw new Error("share"); // nur für den Typ: das Ziel oben ist immer ein Ordner
  return written.path;
}

/** Der Bau eines Exports: mit der Erlaubnis der Datei, und jede Meldung des Baus als Notice. `blocked`: der Satz, wenn Netzinhalte fehlen. */
async function buildExportDeck(app: App, doc: Document, file: TFile | null, loaded: LoadedDeck, registry: ThemeRegistry, customCss: string, blocked: "notice.remoteBlocked" | "notice.htmlRemoteBlocked" = "notice.remoteBlocked"): Promise<Awaited<ReturnType<typeof buildThemedDeck>>> {
  const allowed = remoteAllowance.allowed(app, file?.path);
  const built = await buildThemedDeck(doc, loaded, registry, customCss, undefined, allowed);
  if (built.customCssNotice !== null) new Notice(built.customCssNotice);
  if (built.themeCssNotice !== null) new Notice(built.themeCssNotice);
  if (built.wantsRemote && !allowed) new Notice(t(blocked));
  return built;
}

/** `mobile` waehlt zwischen den Zweigen (Raster-PDF ans Teilen-Blatt oder Desktop-Druck: Kit-Druckmodul, sonst Druck des iframe); `printer` ersetzt das Kit-Modul in Tests und im GUI-Smoke; der
 *  Vorgabewert ist die Plattform, nur der GUI-Smoke (PD1) gibt ihn vor, weil `emulateMobile` `Platform.isDesktopApp` nicht aendert. */
export async function exportPdf(app: App, doc: Document, _win: Window, file: TFile | null, registry: ThemeRegistry, defaults?: Partial<DeckDirectives>, customCss = "", themeOverride?: string, exportFolder = "Slide-Deck-Export", mobile = !Platform.isDesktopApp, printer: typeof printHtmlToPdf = printHtmlToPdf): Promise<void> {
 try {
  const loaded = await loadThemedDeck(app, file, defaults, registry, themeOverride, true);
  if (!loaded || loaded.deck.slides.length === 0) { new Notice(t("notice.noActiveNote")); return; }
  if (loaded.placeholderNotice !== undefined) new Notice(loaded.placeholderNotice);
  const geo = geometryFor(loaded.deck.directives.aspect);
  new Notice(t("notice.exporting"));
  const built = await buildExportDeck(app, doc, file, loaded, registry, customCss);
  const { slidesHtml, css } = built;
  if (mobile) { await shareDeckPdf(app, doc, file, built, geo); return; }
  // Desktop: das Kit-Druckmodul schreibt das PDF ohne Dialog in den Exportordner. `@page { size: <Canvas>px }` aus PRINT_CSS bestimmt die
  // Seite (das Modul druckt mit `preferCSSPageSize`), die Policy-Datei ist dieselbe wie im mobilen Weg. Scheitert der Druck, bleibt der alte Weg.
  if (isDesktopPrintAvailable()) {
    try {
      const html = mobileDeckHtml({ css: await embedAppFonts(css), bodyHtml: printableSlides(doc, slidesHtml), extraCss: PRINT_CSS(geo.width, geo.height), ...policyOf(built) });
      const bytes = await printer(doc, html, { pageSize: "A4", printBackground: true });
      const path = await writeExportFile(app, bytes, exportRoot(exportFolder), file?.basename ?? "deck", ".pdf", "application/pdf");
      new Notice(t("notice.pdfSaved", path));
      return;
    } catch (e) {
      if (!(e instanceof PrintToPdfError)) throw e;
      new Notice(t("notice.printModuleFailed", e.kind));
    }
  }
  await printViaIframe(doc, built, geo);
 } catch (e) { new Notice(t("notice.exportFailed", String(e))); }
}

export async function exportImages(app: App, doc: Document, file: TFile | null, registry: ThemeRegistry, defaults?: Partial<DeckDirectives>, scale = 2, customCss = "", exportFolder = "Slide-Deck-Export", themeOverride?: string): Promise<void> {
 try {
  const loaded = await loadThemedDeck(app, file, defaults, registry, themeOverride, true);
  if (!loaded || loaded.deck.slides.length === 0) { new Notice(t("notice.noActiveNote")); return; }
  if (loaded.placeholderNotice !== undefined) new Notice(loaded.placeholderNotice);
  const geo = geometryFor(loaded.deck.directives.aspect);
  new Notice(t("notice.exporting"));
  const built = await buildExportDeck(app, doc, file, loaded, registry, customCss);
  // Ordner und Dateien tragen denselben bereinigten Namen; der Schreiber legt den Ordner an.
  const base = sanitizeBase(file?.basename ?? "deck", "deck");
  const folder = `${exportRoot(exportFolder)}/${base}`;
  const count = await rasterSlides(doc, built, geo, { format: "png", scale }, async (bytes, i) => {
    await writeExportFile(app, bytes, folder, `${String(i + 1).padStart(2, "0")}-${base}`, ".png", "image/png");
  });
  new Notice(t("export.done", count));
 } catch (e) { new Notice(t("notice.exportFailed", String(e))); }
}

/** Die Präsentation als EINE eigenständige HTML-Datei (Folien, Aufdecken je Klick, Zähler, Balken) im Exportordner, auf dem Telefon wie am Desktop. Die Richtlinie in der Datei nennt die
 *  Prüfsummen genau des einen Skripts und Stilblocks und lässt nichts nachladen: Bilder aus dem Vault stecken als `data:` darin, Bilder aus dem Netz bleiben leer und werden gemeldet. */
export async function exportHtml(app: App, doc: Document, file: TFile | null, registry: ThemeRegistry, defaults?: Partial<DeckDirectives>, customCss = "", exportFolder = "Slide-Deck-Export", themeOverride?: string): Promise<void> {
 try {
  const loaded = await loadThemedDeck(app, file, defaults, registry, themeOverride, true);
  if (!loaded || loaded.deck.slides.length === 0) { new Notice(t("notice.noActiveNote")); return; }
  if (loaded.placeholderNotice !== undefined) new Notice(loaded.placeholderNotice);
  new Notice(t("notice.exporting"));
  const { slidesHtml, css } = await buildExportDeck(app, doc, file, loaded, registry, customCss, "notice.htmlRemoteBlocked");
  // PRESENT_CSS steht zuerst: eine offene Regel im Deck-, eigenen oder Notiz-CSS verschluckt alles, was nach ihr kommt.
  const parts = presentationParts(doc, slidesHtml, geometryFor(loaded.deck.directives.aspect));
  const base = sanitizeBase(file?.basename ?? "deck", "deck");
  const page = buildScreenDocument({ title: file?.basename ?? "deck", lang: getLang() === "de" ? "de" : "en", css: `${PRESENT_CSS}\n${await embedAppFonts(css)}\n${parts.css}`, script: PRESENT_SCRIPT, bodyHtml: parts.bodyHtml, fonts: "data" });
  if (!page.ok) throw new Error(page.error);
  const path = await writeExportFile(app, new TextEncoder().encode(page.html), exportRoot(exportFolder), base, ".html", "text/html");
  if (/<(?:img|image)\b[^>]*?(?:src|href)="(?:https?:)?\/\//i.test(parts.bodyHtml)) new Notice(t("notice.htmlRemoteImages"));
  new Notice(t("notice.htmlSaved", path));
 } catch (e) { new Notice(t("notice.exportFailed", String(e))); }
}
