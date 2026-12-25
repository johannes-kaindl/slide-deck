// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/dom/present.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/dom/present.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
// The presentation export: what a host needs to write rendered slides into ONE self-contained HTML file that steps through them.
// The host builds the document itself, with a Content-Security-Policy that names the digest of PRESENT_SCRIPT and of the style
// block (code-kit `screen-document`). Without the script, and in print, every slide is there in its end state.
import type { SlideGeometry } from "../pure/geometry";

/** Elements a standalone slide never needs. The policy stops scripts and every load, but not `<meta http-equiv="refresh">`. */
const DROP = "script, noscript, template, meta, link, base, iframe, frame, object, embed, form";

/** Slides as the body of the standalone page. `<style>` elements (mermaid puts one into each SVG) move into `css`: the policy
 *  allows exactly one style block. Event attributes and the elements in {@link DROP} are removed. */
export function presentationParts(doc: Document, slidesHtml: readonly string[], geo: SlideGeometry): { bodyHtml: string; css: string } {
  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const parsed = new Parser().parseFromString(slidesHtml.join(""), "text/html");
  // The parser may hoist leading elements into <head>; only the body is written.
  const styles: string[] = [];
  for (const style of Array.from(parsed.body.querySelectorAll("style"))) {
    const css = style.textContent ?? "";
    const media = style.getAttribute("media");
    // Hoisted into one block: the media condition has to travel along. One that would break out of the wrapper drops its style.
    if (!media) styles.push(css);
    else if (!/[{};]/.test(media)) styles.push(`@media ${media} {\n${css}\n}`);
    style.remove();
  }
  for (const el of Array.from(parsed.body.querySelectorAll(DROP))) el.remove();
  for (const el of Array.from(parsed.body.querySelectorAll("*"))) {
    for (const name of Array.from(el.getAttributeNames())) if (name.toLowerCase().startsWith("on")) el.removeAttribute(name);
  }
  // Was auf der Folie unsichtbar ist, gehört nicht in eine Datei, die weitergegeben wird: Kommentare und der Mermaid-Quelltext.
  const walker = parsed.createTreeWalker(parsed.body, 128 /* SHOW_COMMENT */);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  for (const c of comments) c.parentNode?.removeChild(c);
  for (const el of Array.from(parsed.body.querySelectorAll(".sd-mermaid[data-src]"))) el.removeAttribute("data-src");
  // Second net against markup that only appears once the string is parsed again (foreign content, mXSS).
  const slides = parsed.body.innerHTML.replace(/<(?=\/?(?:meta|base|link)\b)/gi, "&lt;");
  return {
    bodyHtml: `<main class="sd-stage" data-w="${Number(geo.width)}" data-h="${Number(geo.height)}">${slides}</main>`,
    css: styles.join("\n"),
  };
}

/** Goes FIRST in the style block, so that an unclosed rule of the deck or note CSS cannot swallow it. Themes style `.sd-step-past` / `.sd-step-current` / `.sd-count` and set `--sd-step-past-opacity`. */
export const PRESENT_CSS = `
html, body { margin: 0; padding: 0; }
.sd-stage { display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 24px 0; }
.sd-stage > .sd-slide { flex: none; }
@media screen and (max-width: 1320px) { body:not(.sd-present) .sd-stage > .sd-slide { zoom: 0.72; } }
@media screen and (max-width: 940px) { body:not(.sd-present) .sd-stage > .sd-slide { zoom: 0.46; } }
@media screen and (max-width: 600px) { body:not(.sd-present) .sd-stage > .sd-slide { zoom: 0.28; } }
@media screen {
  body.sd-present { overflow: hidden; background: #000; -webkit-user-select: none; user-select: none; touch-action: manipulation; }
  body.sd-present .sd-stage { position: fixed; top: 0; left: 0; width: 100%; height: 100%; display: block; padding: 0; overflow: hidden; }
  body.sd-present .sd-stage > .sd-slide { position: absolute; left: 50%; top: 50%; margin: 0; transform: translate(-50%, -50%) scale(var(--sd-zoom, 1)); }
  body.sd-present .sd-stage > .sd-slide:not(.sd-active) { display: none !important; }
  .sd-present .sd-step-future { visibility: hidden; }
  .sd-present :where(.sd-step-past:not([data-sd-nodim])) { opacity: var(--sd-step-past-opacity, 0.6); }
  .sd-present .sd-bar-fill.sd-grow { transform-origin: left center; animation: sd-grow 0.8s ease-out; }
}
@keyframes sd-grow { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) { .sd-present .sd-bar-fill.sd-grow { animation: none; } }
@media print { .sd-stage { display: block; padding: 0; } .sd-stage > .sd-slide { break-after: page; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

/** The one script of the standalone page. Reads data attributes, writes classes, custom properties and `textContent`;
 *  no `eval`, no markup, no network, no storage. It must not contain "</scr" + "ipt" or an HTML comment opener. */
export const PRESENT_SCRIPT = `(function () {
  "use strict";
  var stage = document.querySelector("main.sd-stage");
  if (!stage) return;
  var slides = [].filter.call(stage.children, function (el) { return el.classList.contains("sd-slide"); });
  if (!slides.length) return;
  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var current = 0, step = 0, running = [];

  function all(root, selector) { return [].slice.call(root.querySelectorAll(selector)); }
  function num(el, name) { return Number(el.getAttribute(name)) || 0; }
  function steps(slide) { return all(slide, "[data-sd-step]").reduce(function (max, el) { return Math.max(max, num(el, "data-sd-step")); }, 0); }
  function stepOf(el) { var holder = el.closest("[data-sd-step]"); return holder ? num(holder, "data-sd-step") : 0; }

  function write(el, value) {
    var parts = Math.abs(value).toFixed(Math.min(num(el, "data-sd-dec"), 20)).split(".");
    var group = el.getAttribute("data-sd-group");
    if (group) parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, group);
    el.textContent = el.getAttribute("data-sd-pre") + parts.join(el.getAttribute("data-sd-mark") || "") + el.getAttribute("data-sd-suf");
  }

  function stop() {
    running.forEach(function (job) { job.done = true; job.el.textContent = job.text; job.el.style.setProperty("--sd-count-progress", "1"); });
    running = [];
  }

  function count(el) {
    var job = { el: el, text: el.textContent, done: false }, start = null;
    var from = num(el, "data-sd-from"), to = num(el, "data-sd-count");
    function frame(now) {
      if (job.done) return;
      if (start === null) start = now;
      var t = Math.min(1, Math.max(0, (now - start) / 800)), p = 1 - Math.pow(1 - t, 3);
      el.style.setProperty("--sd-count-progress", String(p));
      if (t < 1) { write(el, from + (to - from) * p); window.requestAnimationFrame(frame); }
      else { el.textContent = job.text; job.done = true; }
    }
    running.push(job);
    el.classList.add("sd-count");
    write(el, from);
    window.requestAnimationFrame(frame);
  }

  function show(entered, animate) {
    stop();
    var slide = slides[current];
    slides.forEach(function (s) { s.classList.toggle("sd-active", s === slide); });
    all(slide, "[data-sd-step]").forEach(function (el) {
      var n = num(el, "data-sd-step");
      el.classList.toggle("sd-step-future", n > step);
      el.classList.toggle("sd-step-current", n === step);
      el.classList.toggle("sd-step-past", n < step);
    });
    all(stage, ".sd-grow").forEach(function (el) { el.classList.remove("sd-grow"); });
    if (!animate || still) return;
    function appears(el) { var n = stepOf(el); return entered ? n <= step : n === step; }
    all(slide, ".sd-bar-fill").filter(appears).forEach(function (el) { el.classList.add("sd-grow"); });
    all(slide, "[data-sd-count]").filter(appears).forEach(count);
  }

  function forward() {
    if (step < steps(slides[current])) { step++; show(false, true); }
    else if (current < slides.length - 1) { current++; step = 0; show(true, true); }
  }
  function back() {
    if (step > 0) { step--; show(false, false); }
    else if (current > 0) { current--; step = steps(slides[current]); show(true, false); }
  }

  function fit() {
    var w = num(stage, "data-w") || 1280, h = num(stage, "data-h") || 720;
    document.documentElement.style.setProperty("--sd-zoom", String(Math.min(window.innerWidth / w, window.innerHeight / h)));
  }

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    var k = e.key;
    if ((k === "Enter" || k === " ") && e.target.closest && e.target.closest("a, summary, button, input, textarea, select, video, audio")) return;
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || k === "Enter" || (k === " " && !e.shiftKey)) forward();
    else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace" || k === " ") back();
    else if (k === "Home") { current = 0; step = 0; show(true, true); }
    else if (k === "End") { current = slides.length - 1; step = steps(slides[current]); show(true, false); }
    else return;
    e.preventDefault();
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("a, summary, button, input, textarea, select, video, audio")) return;
    if (e.clientX < window.innerWidth / 3) back(); else forward();
  });
  window.addEventListener("resize", fit);
  window.addEventListener("beforeprint", stop);

  document.body.classList.add("sd-present");
  fit();
  show(true, true);
})();
`;
