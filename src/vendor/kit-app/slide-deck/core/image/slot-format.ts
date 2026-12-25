// vendored from obsidian-kit@0.168.0, src/apps/slide-deck/core/image/slot-format.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { isImageFunction, type ImageFunction } from "./functions";

export interface SlotBlock { funktion: ImageFunction | null; prompt: string }

/** Der Codeblock-Name — EINZIGE Stelle, die ihn kennt. Registrierung
 *  (slot-card.ts), Einfuege-Vorlage (insert-slot.ts) und Rueckschreiben (main.ts) importieren
 *  ihn hier, statt ihn je einzeln zu buchstabieren (G1: sonst koennen sie auseinanderlaufen). */
export const SLOT_LANG = "slide-image";

/** Umschliesst einen Blockkoerper mit der Fence-Form, in der er in der Notiz steht. Dieselbe
 *  Funktion baut den Such-Block fuers Rueckschreiben (main.ts) UND kann fuer die Vorpruefung
 *  (W2) benutzt werden, bevor der teure Lauf ueberhaupt beginnt. */
export function fenceSlot(body: string): string {
  return "```" + SLOT_LANG + "\n" + body.replace(/\n$/, "") + "\n```";
}

/** Nur FUEHRENDE Zeilen dieser Form gelten als Kopfzeile; die erste Zeile, die nicht passt,
 *  beginnt den Prompt — ab da wird nichts mehr als Schluessel gelesen. */
const KEY_RE = /^([a-z][a-z0-9_-]*):\s*(.*)$/;

export function parseSlot(body: string): SlotBlock {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let funktion: ImageFunction | null = null;
  const zurueck: string[] = [];   // unbekannte Kopfzeilen und `funktion:` mit unbekanntem Wert — sie gehen NICHT verloren
  let i = 0;
  for (; i < lines.length; i++) {
    const m = KEY_RE.exec(lines[i] ?? "");
    if (!m) break;
    if (m[1] === "funktion") {
      const v = (m[2] ?? "").trim();
      if (isImageFunction(v)) funktion = v;
      else if (v !== "") zurueck.push(lines[i] ?? "");
    } else {
      zurueck.push(lines[i] ?? "");
    }
  }
  const rest = lines.slice(i);
  return { funktion, prompt: [...zurueck, ...rest].join("\n").trim() };
}

/** Der gefuellte Zustand ist gewoehnliches Deck-Markdown: ein Embed, davor der Prompt als
 *  Kommentar fuer einen spaeteren Re-Roll. Einzeilig — ein Umbruch traegt fuer ein Bildmodell
 *  keine Bedeutung und machte das Wiederfinden zerbrechlicher. */
export function filledMarkdown(funktion: ImageFunction | null, prompt: string, imagePath: string): string {
  const eineZeile = prompt.replace(/\s*\n\s*/g, " ").trim().replace(/-->/g, "--&gt;");
  return `<!-- image: ${funktion ?? "none"} | ${eineZeile} -->\n![[${imagePath}]]`;
}
