// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/dom/step-marks.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/dom/step-marks.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
// What the presentation export (`present.ts`) needs to know about a rendered slide, written as data attributes.
// Attributes only: preview, PDF and PNG look the same with and without them, so every slide shows its end state.
import { parseCountText } from "../pure/count-text";
import type { Slide } from "../pure/slide-model";

const HEADING = /^H[1-6]$/;

/** `<!-- nodim -->` as a child of the element (or of its paragraph, for loose list items). */
function hasNodim(el: Element): boolean {
  return Array.from(el.childNodes).some(
    (n) => (n.nodeType === 8 && (n.textContent ?? "").trim() === "nodim") || ((n as Element).tagName === "P" && hasNodim(n as Element)),
  );
}

/** Modifier `steps`: every top-level list item, bar row and further block gets `data-sd-step`. Step 0 (shown with the slide)
 *  is the leading headings and the first paragraph. A later heading appears together with the block it introduces. */
export function markSteps(slide: Pick<Slide, "modifiers">, inner: Element): void {
  if (!slide.modifiers.includes("steps")) return;
  const nodimAll = slide.modifiers.includes("steps-nodim");
  let step = 0;
  let first = true;
  let headings: Element[] = [];
  const mark = (el: Element): void => {
    step++;
    for (const e of [...headings, el]) {
      e.setAttribute("data-sd-step", String(step));
      if (nodimAll || hasNodim(e)) e.setAttribute("data-sd-nodim", "");
    }
    headings = [];
  };
  for (const region of Array.from(inner.children)) {
    if (region.classList.contains("sd-region-title")) continue;
    for (const block of Array.from(region.children)) {
      if (HEADING.test(block.tagName)) {
        if (!first) headings.push(block);
        continue;
      }
      const isFirst = first;
      first = false;
      if (isFirst && block.tagName === "P") continue;
      const items = block.tagName === "UL" || block.tagName === "OL"
        ? Array.from(block.children).filter((c) => c.tagName === "LI")
        : block.classList.contains("sd-bars") ? Array.from(block.children) : [];
      if (items.length > 0) items.forEach(mark);
      else mark(block);
    }
  }
  const last = headings.pop();
  if (last) mark(last);
}

/** The element's own single text, else null: markup inside would be lost by rewriting the text. */
function ownText(el: Element): string | null {
  const only = el.childNodes.length === 1 ? el.childNodes[0] : undefined;
  return only?.nodeType === 3 ? only.textContent : null;
}

function markCount(el: Element, from: number): void {
  const text = ownText(el);
  const c = text === null ? null : parseCountText(text);
  if (!c) return;
  const attrs: [string, string][] = [
    ["count", String(c.value)], ["from", String(from)], ["dec", String(c.decimals)],
    ["mark", c.mark], ["group", c.group], ["pre", c.prefix], ["suf", c.suffix],
  ];
  for (const [k, v] of attrs) el.setAttribute(`data-sd-${k}`, v);
}

/** Bar values always count along with their bar. Modifier `count` adds the title of a `stat` slide and `strong` in table
 *  cells; in a table the number in the cell to the left is the start ("before → after"). */
export function markCounts(slide: Pick<Slide, "modifiers" | "layout">, inner: Element): void {
  for (const el of Array.from(inner.querySelectorAll(".sd-bar-value"))) markCount(el, 0);
  if (!slide.modifiers.includes("count")) return;
  if (slide.layout === "stat") {
    const title = inner.querySelector("h1");
    if (title) markCount(title, 0);
  }
  for (const strong of Array.from(inner.querySelectorAll("td strong"))) {
    const left = strong.closest("td")?.previousElementSibling;
    const start = left ? parseCountText((left.textContent ?? "").trim()) : null;
    const end = parseCountText((strong.textContent ?? "").trim());
    // The running value keeps the sign of the end value, so a start with the other sign counts from zero.
    const negative = (c: { prefix: string } | null): boolean => /[-−]/.test(c?.prefix ?? "");
    markCount(strong, start && negative(start) === negative(end) ? start.value : 0);
  }
}
