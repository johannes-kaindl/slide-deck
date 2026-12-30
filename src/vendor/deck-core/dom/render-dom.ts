// vendored from obsidian-kit@0.173.0, src/vendor/deck-core/dom/render-dom.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.21.0, src/dom/render-dom.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import mermaid from "mermaid";
import type { HostDocument } from "./host-document";
import { renderMarkdown, deckHeadingShift, fromBase64Utf8 } from "../pure/render/md2html";
import { computeFit } from "../pure/layout/fit";
import { shouldCenterCompose } from "../pure/layout/compose";
import { collectWarnings, collectDeckWarnings, WARNING_SEVERITY, type Warning, type SlideWarning } from "../pure/constraints/engine";
import { deckCss } from "../pure/deck-css";
import { geometryFor } from "../pure/geometry";
import { resolveTheme, mermaidConfig, type ThemeRegistry } from "../pure/presets";
import { wantsCover, type SlideDeck } from "../pure/slide-model";
import { createIsolatedDeckIframe } from "./iframe-host";
import { mermaidVarsFromDocument } from "./theme-tokens";
import { markSteps, markCounts } from "./step-marks";

let mermaidSeq = 0;

/** What the host forbids a deck while it is drawn. All optional; without them the deck is drawn as written. */
export interface RenderGuards {
  /** Becomes the Content-Security-Policy of the frame `buildIsolatedDeck` draws in (see `isolatedDeckHtml`). A caller of
   *  `renderDeckToContainer` brings its own document and with it its own policy. */
  contentSecurityPolicy?: string;
  /** Gets the parsed Markdown of each region while it is still inert, before a node of it enters the live document:
   *  what it takes out or rewrites there is never loaded. */
  cleanTree?: (root: HTMLElement) => void;
  /** Asked before a diagram goes to mermaid, which draws in the window's own document, out of reach of the frame's policy.
   *  A string means "do not draw" and stands in the diagram's place; `undefined` draws it. */
  refuseDiagram?: (source: string) => string | undefined;
}

/** Slides already reported as nearly full. A live preview redraws after every pause in typing, so
 *  the heads-up is logged when a slide crosses the line, not on each redraw. Keyed by position and
 *  first line: typing in the body keeps the key, another deck gets its own. */
const reportedFull = new Set<string>();

/** Replace an element's children from an HTML/SVG string without using innerHTML:
 *  parse the string, then import the resulting nodes into the element's own
 *  document. Native DOM + realm-safe (the iframe content lives in a different
 *  realm than the plugin, so Obsidian's DOM helpers can't be used here). */
function setHtml(el: HTMLElement, html: string, cleanTree?: RenderGuards["cleanTree"]): void {
  const ownerDoc = el.ownerDocument;
  const parsed = new DOMParser().parseFromString(html, "text/html");
  cleanTree?.(parsed.body);
  el.replaceChildren(...Array.from(parsed.body.childNodes, (n) => ownerDoc.importNode(n, true)));
}

/** Die Nummern der Layouts agenda und threads als echte Spans statt `::before{content:counter()}`.
 *  Grund: der PNG-Export des Abnehmers (modern-screenshot 4.7.0) entfernt in `copyPseudoClass` jedes
 *  `counter(...)` aus `content`, die Nummern fehlten im Bild, während die Vorschau sie zeigte.
 *  Zweistellig und je Liste fortlaufend wie `decimal-leading-zero`; native DOM-API, läuft in jedem Realm.
 *  Exported for the seam (Fake-Doc-Test in tests/dom/item-numbers.test.ts). */
export function addItemNumbers(doc: HostDocument, scope: HTMLElement, layout: string): void {
  if (layout !== "agenda" && layout !== "threads") return;
  for (const ol of Array.from(scope.querySelectorAll("ol"))) {
    let n = 0;
    for (const li of Array.from(ol.children)) {
      if (li.tagName !== "LI") continue;
      n++;
      const num = doc.createElement("span");
      num.className = "sd-item-num";
      num.textContent = String(n).padStart(2, "0");
      li.insertBefore(num, li.firstChild);
    }
  }
}

const INITIAL = /^\s*(\p{P}*[\p{L}\p{N}]\p{M}*)/u;

/** Der erste Buchstabe jeder Spalte in `two-column` als eigenes Element (`span.sd-initial`) statt über
 *  `::first-letter`: der PNG-Export klont nur `::before` und `::after`, die Initiale fehlte im Bild.
 *  Wie `::first-letter` nimmt sie Satzzeichen davor mit und geht in eine Hervorhebung oder einen Link hinein;
 *  beginnt der Absatz mit einem Bild, Code oder einer Formel, gibt es keine. */
export function addInitials(doc: HostDocument, scope: HTMLElement, layout: string): void {
  if (layout !== "two-column") return;
  for (const p of Array.from(scope.querySelectorAll(".sd-region > p:first-child"))) {
    let parent: Element = p;
    let node = p.firstChild;
    while (node !== null && node.nodeType === 1 && /^(?:STRONG|EM|A|MARK|S|DEL)$/.test((node as Element).tagName)) {
      parent = node as Element;
      node = parent.firstChild;
    }
    if (node === null || node.nodeType !== 3) continue;
    const text = node.textContent ?? "";
    const found = INITIAL.exec(text);
    if (found === null) continue;
    const initial = doc.createElement("span");
    initial.className = "sd-initial";
    initial.textContent = found[1] ?? "";
    node.textContent = text.slice(found[0].length);
    parent.insertBefore(initial, node);
  }
}

/** Exported for the seam: the slots are the one part of rendering that is pure
 *  string-to-element, so it can be proven against a four-method fake document. */
export function appendSlots(doc: HostDocument, box: HTMLElement, deck: SlideDeck, slideIndex: number): void {
  const d = deck.directives;
  const make = (cls: string, text: string) => {
    const el = doc.createElement("div");
    el.className = cls;
    el.textContent = text;
    box.appendChild(el);
  };
  if (d.header) make("sd-slide-header", d.header);
  if (d.footer) make("sd-slide-footer", d.footer);
  if (d.sender) make("sd-slide-sender", d.sender);
  if (d.paginate) {
    // Number, separator and total are separate spans so a theme can style them apart
    // (e.g. the current number in the accent colour). textContent stays "N / M".
    const pagination = doc.createElement("div");
    pagination.className = "sd-slide-pagination";
    const part = (cls: string, text: string) => {
      const span = doc.createElement("span");
      span.className = cls;
      span.textContent = text;
      pagination.appendChild(span);
    };
    part("sd-page-current", String(slideIndex + 1));
    part("sd-page-sep", " / ");
    part("sd-page-total", String(deck.slides.length));
    box.appendChild(pagination);
  }
}

/** Diagram source of a `.sd-mermaid` slot (written by `toBase64Utf8` in md2html). */
export function mermaidSourceOf(slot: HTMLElement): string {
  return fromBase64Utf8(slot.dataset.src ?? "");
}

/** Mermaid sizes a `$$…$$` label by laying it out in the window's own document (`document.body`),
 *  not in the deck's. Without the KaTeX rules there (`.katex` is 1.21em) every box is measured too
 *  small and the deck, which does have them, clips the formula. So the rules are adopted by that
 *  document for the length of the render, and the KaTeX faces decoded before mermaid measures.
 *  A constructed sheet, not a `<style>` element. Without support (no window) the render just runs. */
export async function withMathCss<T>(css: string, run: () => Promise<T>): Promise<T> {
  const host = typeof window === "undefined" ? undefined : window.document;
  const Sheet = host?.defaultView?.CSSStyleSheet;
  if (!host || !Sheet || !("replaceSync" in Sheet.prototype) || !("adoptedStyleSheets" in host)) return run();
  const sheet = new Sheet();
  sheet.replaceSync(css);
  host.adoptedStyleSheets = [...host.adoptedStyleSheets, sheet];
  try {
    const faces = Array.from(host.fonts).filter((f) => f.family.includes("KaTeX"));
    await Promise.all(faces.map((f) => f.load().catch(() => undefined)));
    return await run();
  } finally {
    host.adoptedStyleSheets = host.adoptedStyleSheets.filter((s) => s !== sheet);
  }
}

async function renderMermaidSlots(scope: HTMLElement, slideIndex: number, warnings: Warning[], mathCss: string, refuse?: RenderGuards["refuseDiagram"]): Promise<void> {
  const slots = Array.from(scope.querySelectorAll<HTMLElement>(".sd-mermaid"));
  for (const slot of slots) {
    const src = mermaidSourceOf(slot);
    try {
      // A guard that throws ends in the catch below: in doubt nothing is drawn.
      const refusal = refuse?.(src);
      if (refusal !== undefined) { slot.textContent = refusal; continue; }
      const renderId = `sd-mm-${mermaidSeq++}`;
      const draw = () => mermaid.render(renderId, src);
      const { svg } = await (src.includes("$$") ? withMathCss(mathCss, draw) : draw());
      setHtml(slot, svg);
      // mermaid injects an inline max-width on the <svg> that caps it small and
      // overrides the stylesheet — drop it so the media-cell CSS (width/height:100%)
      // can scale the diagram to fill its area.
      const svgEl = slot.querySelector("svg");
      svgEl?.style.removeProperty("max-width");
      // Centre the diagram in its media cell. This was xMidYMin ("top-align"), which
      // pins the diagram to the top edge: whenever the cell is taller than the diagram's
      // aspect ratio needs — the normal case for a wide diagram on a 16:9 slide — all the
      // slack collects underneath and the slide reads as unbalanced. A theme cannot correct
      // it, because preserveAspectRatio is an SVG attribute and CSS does not reach it.
      svgEl?.setAttribute("preserveAspectRatio", "xMidYMid meet");
    } catch {
      slot.textContent = "⚠ Mermaid error";
      warnings.push({ slideIndex, kind: "mermaid-error", severity: WARNING_SEVERITY["mermaid-error"], message: "Mermaid diagram failed to parse" });
    }
  }
}

export async function renderDeckToContainer(
  doc: HostDocument, container: HTMLElement, deck: SlideDeck, resolveEmbed: (r: string) => string | null,
  registry: ThemeRegistry, guards: RenderGuards = {},
): Promise<Warning[]> {
  const geo = geometryFor(deck.directives.aspect);
  const entry = resolveTheme(registry, deck.directives.theme);
  const minScale = deck.directives.minFontPx / entry.baseFontPx;
  const warnings: Warning[] = [];
  warnings.push(...collectDeckWarnings(deck, registry));
  container.replaceChildren();
  // Mermaid inlines colours into its SVG — CSS custom properties can't reach it, so the
  // theme has to be handed over as themeVariables. A built-in carries them from its token
  // record; a user .css has no record, so its tokens are resolved out of the emptied
  // container's own cascade. Only a theme that declares none of them keeps the named theme.
  // `mermaidPinned` bricht das ab: nennt die Theme-Datei ein Mermaid-Grundthema selbst, ist
  // das eine Wahl des Autors und schlägt die aus Tokens abgeleiteten Farben. Ohne diese Zeile
  // würde die 0.6.0-Ableitung genau die Angabe überstimmen, die es dafür schon gab.
  // Die Sonde nur fahren, wenn ihr Ergebnis gebraucht wird: sie haengt einen Knoten in den
  // gerade geleerten Container und wieder heraus — billig, aber nicht umsonst.
  const brauchtAbleitung = !entry.mermaidVars && !entry.mermaidPinned;
  const derived = brauchtAbleitung ? mermaidVarsFromDocument(doc, container) : undefined;
  // `suppressErrorRendering`: without it a half-typed diagram leaves mermaid's own error picture in
  // the document body; the slot already says "⚠ Mermaid error".
  mermaid.initialize({ startOnLoad: false, suppressErrorRendering: true, ...mermaidConfig(entry, derived) });

  // A deck without any `#` reads its highest heading level as the title. Computed ONCE over
  // every region of every slide: per slide, a `##` subtitle in a deck full of `#` titles would
  // turn into a title of its own.
  const headingShift = deckHeadingShift(deck.slides.flatMap((s) => s.regions));

  // Pass 1 — build every slide's DOM (native createElement; runs in any realm).
  const built: { box: HTMLElement; inner: HTMLElement; slide: SlideDeck["slides"][number]; renderWarnings: SlideWarning[] }[] = [];
  for (const slide of deck.slides) {
    const box = doc.createElement("div");
    const modClasses = slide.modifiers.map((m) => `sd-mod-${m}`).join(" ");
    box.className = `sd-slide sd-layout-${slide.layout}${modClasses ? " " + modClasses : ""}`;
    box.style.setProperty("--sd-w", `${geo.width}px`);
    box.style.setProperty("--sd-h", `${geo.height}px`);
    const inner = doc.createElement("div");
    inner.className = "sd-content";
    box.appendChild(inner);
    const renderWarnings: SlideWarning[] = [];
    for (const region of slide.regions) {
      const r = renderMarkdown({ markdown: region, resolveEmbed, headingShift });
      const regionEl = doc.createElement("div");
      regionEl.className = "sd-region";
      setHtml(regionEl, r.html, guards.cleanTree); // parsed, not innerHTML; raw HTML of the note is part of it
      inner.appendChild(regionEl);
      renderWarnings.push(...r.warnings);
    }
    // Multi-column: hoist a leading h1/h2 out of the first column so it spans all columns.
    if (slide.layout === "two-column" || slide.layout === "columns-3") {
      const firstRegion = inner.querySelector(".sd-region");
      const first = firstRegion?.firstElementChild;
      if (first && (first.tagName === "H1" || first.tagName === "H2")) {
        const titleEl = doc.createElement("div");
        titleEl.className = "sd-region sd-region-title";
        titleEl.appendChild(first); // moves the node
        inner.insertBefore(titleEl, firstRegion);
        // If the heading was the region's only content (a title-only first region, e.g.
        // "# Title" then two <!-- column --> splits), drop the now-empty region so it does
        // not occupy a phantom grid cell and stagger the columns diagonally.
        if (firstRegion && !firstRegion.textContent?.trim() && firstRegion.childElementCount === 0) firstRegion.remove();
      }
    }
    // cover: pull the first image out into a full-bleed background layer + scrim. Asked
    // through `wantsCover` so the built-in layout and the `cover` modifier reach it alike.
    const cover = wantsCover(slide);
    if (cover) {
      const img = inner.querySelector<HTMLImageElement>("img:not(.sd-embed-sized)");
      if (img) {
        const media = doc.createElement("img");
        media.className = "sd-cover-media";
        media.setAttribute("src", img.getAttribute("src") ?? "");
        const scrim = doc.createElement("div");
        scrim.className = "sd-cover-scrim";
        img.remove();
        box.insertBefore(scrim, inner);
        box.insertBefore(media, scrim);
      } else {
        box.classList.add("sd-cover-empty"); // center the title instead of bottom-anchoring it
        renderWarnings.push({ kind: "cover-no-image", message: "cover slide has no image — rendering title only." });
      }
    }
    // Media-bearing single-column slides: mark so the media cell fills the
    // remaining vertical space (CSS .sd-has-media) — fill/centering is then
    // independent of raster decode timing. cover-image (above) uses its image
    // as a background layer, not an in-flow media block.
    if (
      !cover &&
      slide.regions.length === 1 &&
      inner.querySelector(".sd-region > p > img.sd-embed:not(.sd-embed-sized):only-child, .sd-region > img.sd-embed:not(.sd-embed-sized), .sd-region > .sd-mermaid")
    ) {
      inner.classList.add("sd-has-media");
      // Obsidian ![[embeds]] render as a bare <img> directly under .sd-region (no
      // <p>); wrap each in a cell so it shares the same fill structure as the
      // <p>-wrapped markdown ![](…) images.
      for (const img of Array.from(inner.querySelectorAll(".sd-region > img.sd-embed:not(.sd-embed-sized)"))) {
        const cell = doc.createElement("div");
        cell.className = "sd-media-cell";
        img.parentNode?.insertBefore(cell, img);
        cell.appendChild(img);
      }
    }
    // Multi-region slides: the marker goes on the bearing REGION instead. Without it a
    // column's media has no bounded height at all — it grew past the slide edge and over
    // the footer. Deliberately a second path rather than a generalisation of the branch
    // above: that one governs every single-region deck already in the wild.
    if (!cover && slide.regions.length > 1) {
      for (const region of Array.from(inner.querySelectorAll<HTMLElement>(".sd-region"))) {
        if (!region.querySelector(":scope > p > img.sd-embed:not(.sd-embed-sized):only-child, :scope > img.sd-embed:not(.sd-embed-sized), :scope > .sd-mermaid")) continue;
        region.classList.add("sd-has-media");
        for (const img of Array.from(region.querySelectorAll(":scope > img.sd-embed:not(.sd-embed-sized)"))) {
          const cell = doc.createElement("div");
          cell.className = "sd-media-cell";
          img.parentNode?.insertBefore(cell, img);
          cell.appendChild(img);
        }
      }
    }
    addItemNumbers(doc, inner, slide.layout);
    // Nur wenn das Theme die Initiale gestaltet; sonst bleibt der Absatz ein Textknoten.
    if (entry.themeCss.includes(".sd-initial")) addInitials(doc, inner, slide.layout);
    markSteps(slide, inner);
    markCounts(slide, inner);
    appendSlots(doc, box, deck, slide.index);
    await renderMermaidSlots(inner, slide.index, warnings, entry.katex, guards.refuseDiagram);
    container.appendChild(box);
    built.push({ box, inner, slide, renderWarnings });
  }

  // Fonts must be decoded before measuring (KaTeX glyph metrics shift scrollHeight).
  await doc.fonts.ready;

  // Pass 2 — measure the padded content area and bake one shared scale per slide.
  for (const { box, inner, slide, renderWarnings } of built) {
    const contentHeight = inner.scrollHeight;
    const clientHeight = inner.clientHeight;
    // Natural content span = vertical extent of .sd-content's children. scrollHeight
    // equals clientHeight on a height:100% box, so it cannot tell a sparse slide from
    // a full one; the children's bounding boxes can. Measured before the transform.
    const innerTop = inner.getBoundingClientRect().top;
    let contentBottom = innerTop;
    for (const child of Array.from(inner.children)) {
      contentBottom = Math.max(contentBottom, child.getBoundingClientRect().bottom);
    }
    const naturalHeight = contentBottom - innerTop;
    // Proactive heads-up, well below the hard overflow floor (fit.overflow): a slide
    // already this full is one edit away from tipping over. Console-only — no badge,
    // no auto-fix; the author decides whether to condense.
    if (clientHeight > 0) {
      const key = `${slide.index}:${slide.markdown.split("\n", 1)[0] ?? ""}`;
      if (naturalHeight / clientHeight <= 0.85) reportedFull.delete(key);
      else if (!reportedFull.has(key)) {
        reportedFull.add(key);
        const pct = Math.round((naturalHeight / clientHeight) * 100);
        console.warn(`[slide-deck] Folie ${slide.index + 1} läuft voll (${pct}% der Content-Höhe) — compact-Modifier erwägen.`);
      }
    }
    const fit = computeFit(
      { contentWidth: inner.scrollWidth, contentHeight },
      { width: inner.clientWidth, height: clientHeight },
      minScale,
    );
    inner.style.setProperty("transform", `scale(${fit.scale})`); // dynamic per-slide fit; origin is in .sd-content CSS
    const composable = slide.layout === "default" || slide.layout === "two-column" || slide.layout === "columns-3";
    if (composable && shouldCenterCompose(naturalHeight, clientHeight, fit)) {
      box.classList.add("sd-compose-center");
    }
    const slideWarnings = collectWarnings(slide, renderWarnings, fit);
    // Colour by severity, never by kind: an `info` warning reports a name the core does not
    // know but passed through — the documented way a theme adds its own layouts and
    // modifiers. Flagging that amber marks the supported extension path as a defect.
    if (slideWarnings.some((w) => w.severity === "error")) box.classList.add("sd-slide-warn");
    else if (slideWarnings.some((w) => w.severity === "warn")) box.classList.add("sd-slide-warn-soft");
    warnings.push(...slideWarnings);
  }
  return warnings;
}

export async function buildIsolatedDeck(
  ownerDoc: HostDocument, deck: SlideDeck, resolveEmbed: (r: string) => string | null,
  registry: ThemeRegistry, customCss = "", guards: RenderGuards = {},
): Promise<{ slidesHtml: string[]; css: string; warnings: Warning[] }> {
  const css = deckCss(resolveTheme(registry, deck.directives.theme), customCss);
  const { contentSecurityPolicy } = guards;
  const host = await createIsolatedDeckIframe(ownerDoc, { css, bodyHtml: "", ...(contentSecurityPolicy === undefined ? {} : { contentSecurityPolicy }) });
  try {
    const warnings = await renderDeckToContainer(host.contentDoc, host.contentDoc.body, deck, resolveEmbed, registry, guards);
    const slidesHtml = Array.from(host.contentDoc.querySelectorAll<HTMLElement>(".sd-slide")).map((el) => el.outerHTML);
    return { slidesHtml, css, warnings };
  } finally {
    host.dispose();
  }
}
