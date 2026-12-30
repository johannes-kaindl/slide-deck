// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/remote-content.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Netzinhalte eines Decks: gesperrt, bis der Nutzer sie auf diesem Gerät für diese Datei erlaubt. Alle Zeichnungen gehen über `buildThemedDeck`, das die Sperre hier holt.
// Zwei Schichten: die Policy des Rahmens (`DECK_CSP_LOCAL_ONLY`) und das Entfernen aus dem Baum (`neutralizeRemoteResourcesInTree`), denn die PNG- und PDF-Wege
// lesen die Folien-Strings auch außerhalb eines Rahmens. Diagramme zeichnet Mermaid im Hauptfenster, dort entscheidet `mermaidLoadsRemote` vor dem Zeichnen.
// Ein gesperrtes Deck ohne Netzinhalt sieht aus wie ein erlaubtes: CSS, das sicher nichts lädt, bleibt (`obsidian/remote-strip`).

import { pathAllowance } from "../../../kit-obsidian/path-allowance";
import { mermaidLoadsRemote } from "../../../kit-obsidian/render-remote-block";
import { stripRemote } from "../../../kit-obsidian/remote-strip";
import type { RenderGuards } from "../../../deck-core/dom/render-dom";

/** Die Policy eines gesperrten Decks: eingebettete und eigene Quellen der App, Stile im Text; nichts mit Netz-Schema, keine Skripte, Rahmen, Formulare oder `<base>`.
 *  `'self'` nur für Schriften und Verbindungen: die Schriften der App liegen auf ihrem eigenen Ursprung (auf Android unter `http://localhost`). */
export const DECK_CSP_LOCAL_ONLY = [
  "default-src 'none'",
  "style-src 'unsafe-inline' app: capacitor:",
  "img-src data: blob: app: capacitor:",
  "media-src data: blob: app: capacitor:",
  "font-src 'self' data: app: capacitor:",
  "connect-src 'self' data: blob: app: capacitor:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** Die Erlaubnis liegt je Gerät und Vault, je Dateipfad. */
export const remoteAllowance = pathAllowance("slide-deck", "remote-allowed");

/** Tiefer schachtelt keine echte Folie; an der Tiefengrenze des Parsers hängt er Elemente um, und derselbe Text ergäbe im nächsten Dokument einen anderen Baum. */
const MAX_DEPTH = 200;
const MAX_ROUNDS = 5;
function tooDeep(root: Element): boolean {
  const open: [Element, number][] = [[root, 0]];
  for (let next = open.pop(); next; next = open.pop()) {
    const [el, depth] = next;
    if (depth > MAX_DEPTH) return true;
    const content = el.localName === "template" ? (el as HTMLTemplateElement).content : undefined;
    for (const child of Array.from((content ?? el).children)) open.push([child, depth + 1]);
  }
  return false;
}

export interface DeckRemoteGate {
  /** Für `buildIsolatedDeck`. */
  guards: RenderGuards;
  /** Die fertigen Folien: gesperrt ohne Netzadresse, erlaubt unverändert. */
  slides(slidesHtml: readonly string[]): string[];
  /** Will das Deck etwas aus dem Netz? Gilt nach dem Bau, unabhängig von der Erlaubnis. */
  wantsRemote(): boolean;
}

export function deckRemoteGate(doc: Document, allowed: boolean, refusedDiagram: string): DeckRemoteGate {
  let wants = false;
  /** Nimmt heraus, was von allein lädt, und merkt sich, ob eine Netzadresse dabei war. */
  const strip = (root: HTMLElement): boolean => {
    const { removed, net } = stripRemote(root);
    if (net) wants = true;
    return removed;
  };
  return {
    guards: {
      ...(allowed ? {} : { contentSecurityPolicy: DECK_CSP_LOCAL_ONLY }),
      // Erlaubt wird nur nachgesehen, an einer Kopie im selben trägen Dokument.
      cleanTree: (root) => { strip(allowed ? root.cloneNode(true) as HTMLElement : root); },
      refuseDiagram: (source) => {
        // Formeln setzt Mermaid hier mit KaTeX, das von sich aus nichts lädt: Ein Befehl in einer Formel zählt nicht.
        if (!mermaidLoadsRemote(source, { guardedMath: true })) return undefined;
        wants = true;
        return allowed ? undefined : refusedDiagram;
      },
    },
    // Gesperrt gilt eine Folie erst, wenn erneutes Parsen ihres Textes nichts mehr findet und nichts ändert; gelingt das nicht, entfällt sie.
    slides: (slidesHtml) => {
      const Parser = doc.defaultView?.DOMParser ?? DOMParser;
      const parse = (html: string): HTMLElement => new Parser().parseFromString(html, "text/html").body;
      if (allowed) {
        for (const html of slidesHtml) strip(parse(html));
        return [...slidesHtml];
      }
      return slidesHtml.flatMap((html) => {
        let current = html;
        for (let round = 0; round < MAX_ROUNDS; round++) {
          const body = parse(current);
          if (tooDeep(body)) return [];
          const found = strip(body);
          const next = body.innerHTML;
          if (!found && next === current) return [current];
          current = next;
        }
        return [];
      });
    },
    wantsRemote: () => wants,
  };
}
