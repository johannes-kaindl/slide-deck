// vendored from obsidian-kit@0.173.0, src/obsidian/remote-strip.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Nimmt aus einem DOM-Baum, was von allein aus dem Netz lädt (code-kit `web/remote-resources`, dessen Vertrag gilt: möglichst auf trägem Baum), und lässt dabei stehen,
// was sicher nichts lädt, damit ein Inhalt ohne Netzadresse aussieht wie vorher. Video und Ton ohne Quelle werden zu Text, denn ein Rasterweg wartete sonst auf sie.

import { neutralizeRemoteResourcesInTree } from "../kit/remote-resources";
import { cssLoadsRemote } from "../kit/safe-markdown";

/** Schreibweisen, die die grobe CSS-Prüfung als Laden wertet und die keines sind. Keine der Fundstellen enthält eine ladende Funktion oder kann eine verdecken:
 *  ein Verweis ins selbe Dokument (Mermaids Stilblock), eingebettete base64-Bytes, ein Kommentar ohne Klammer, Anführung, `\` und `@`. */
const HARMLESS_CSS: readonly RegExp[] = [
  /url\(\s*(["']?)#[A-Za-z0-9_-]+\1\s*\)/gi,
  /url\(\s*(["']?)data:[a-z0-9.+/-]+(?:;[a-z0-9=-]+)*;base64,[A-Za-z0-9+/=]*\1\s*\)/gi,
  /\/\*(?:(?!\*\/|\/\*)[^"'()\\@])*\*\//g,
];
const CSS_HEX_ESCAPE = /\\([0-9a-f]{1,6})[ \t\n]?/gi;
/** `css` ohne die Schreibweisen oben und ohne Escapes für Zeichen außerhalb von ASCII (`\201C`): Daraus wird nie ein Funktionsname. */
const reducedCss = (css: string): string =>
  HARMLESS_CSS.reduce((rest, form) => rest.replace(form, ""), css).replace(CSS_HEX_ESCAPE, (escape, hex: string) => (parseInt(hex, 16) >= 0x80 ? "" : escape));

const CSS_COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g;
const NET_ADDRESS = /(?:https?|wss?|ftp):|(?:^|[\s"'(,=;])[/\\]{2}[^/\\\s]/i;
/** Nennt der Wert eine Adresse im Netz? Danach richtet sich nur der Hinweis, nie die Sperre. Eingebettete `data:`-Inhalte und CSS-Kommentare zählen nicht. */
function namesNetAddress(value: string, isCss: boolean): boolean {
  const resolved = (isCss ? value.replace(CSS_COMMENT, " ") : value.replace(/[\t\n\r]/g, ""))
    .replace(CSS_HEX_ESCAPE, (_escape, hex: string) => String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)))
    .replace(/(["'])\s*data:(?:(?!\1)[\s\S])*\1/gi, "")
    .replace(/data:[^\s"')]*/gi, "");
  return NET_ADDRESS.test(resolved);
}

/** Setzt harmloses CSS für die Dauer des Durchgangs beiseite; `restore` legt es zurück. `net`: in dem, was gehen wird, steht eine Netzadresse. */
function shieldCss(root: HTMLElement): { restore: () => void; net: boolean } {
  const undo: (() => void)[] = [];
  let net = false;
  const check = (css: string, put: (text: string) => void): void => {
    if (!cssLoadsRemote(css)) return;
    const rest = reducedCss(css);
    if (cssLoadsRemote(rest)) { net ||= namesNetAddress(css, true); return; }
    put(rest);
    undo.push(() => { put(css); });
  };
  for (const style of Array.from(root.querySelectorAll("style"))) {
    if (style.children.length === 0) check(style.textContent ?? "", (text) => { style.textContent = text; });
  }
  for (const el of Array.from(root.querySelectorAll("[style]"))) check(el.getAttribute("style") ?? "", (text) => { el.setAttribute("style", text); });
  return { restore: () => { for (const put of undo) put(); }, net };
}

/** Video und Ton mit der Adresse, die sie vor dem Durchgang nannten. */
function mediaWithAddress(root: HTMLElement): [Element, string | undefined][] {
  return Array.from(root.querySelectorAll("video, audio"), (el) => {
    const named = [el, ...Array.from(el.querySelectorAll("source"))].map((s) => s.getAttribute("src")).find(Boolean) ?? el.getAttribute("poster");
    return [el, named ?? undefined];
  });
}

/** Ein Video oder Ton ohne Quelle lädt nie fertig, und der Rasterweg wartete darauf: Es wird zu Text, wie ein Bild. */
function textForSourceless(media: readonly [Element, string | undefined][]): void {
  for (const [el, address] of media) {
    if (el.getAttribute("src") || el.getAttribute("poster") || el.querySelector("source[src]")) continue;
    el.replaceWith(el.ownerDocument.createTextNode(address === undefined ? `(${el.localName})` : `(${address})`));
  }
}

/** Entfernt aus `root`, was von allein aus dem Netz lädt. `removed`: etwas ging; `net`: darunter war eine Netzadresse. */
export function stripRemote(root: HTMLElement): { removed: boolean; net: boolean } {
  const media = mediaWithAddress(root);
  const css = shieldCss(root);
  const { removed } = neutralizeRemoteResourcesInTree(root);
  css.restore();
  textForSourceless(media);
  const net = css.net || removed.some((r) => r.tag !== "style" && r.attr !== "style" && namesNetAddress(r.ref, false));
  return { removed: removed.length > 0, net };
}
