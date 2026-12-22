// vendored from obsidian-kit@0.161.1, src/apps/slide-deck/obsidian/image/insert-slot.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { MarkdownView, Notice, type App, type Editor, type TFile } from "obsidian";
import { fenceRefusal, insertAtCursor, INSERT_STRINGS_DE, INSERT_STRINGS_EN } from "../../../../kit-obsidian/insert-at-cursor";
import { mainMarkdownView } from "../../../../kit-obsidian/main-markdown-view";
import { pickItem } from "../../../../kit-obsidian/pick-note";
import { getLang, t } from "../../strings";
import { IMAGE_FUNCTIONS, type ImageFunction } from "../../core/image/functions";
import { SLOT_LANG } from "../../core/image/slot-format";

export function slotSnippet(fn: ImageFunction): string {
  return "```" + SLOT_LANG + "\n" + `funktion: ${fn}\n` + "\n```\n";
}

/** Um wie viele Zeilen der Cursor nach dem Einfuegen zurueckspringen muss, damit er in der
 *  leeren Prompt-Zeile landet — aus dem Schnipsel ABGELEITET, nicht als Zahl geraten.
 *  Eine feste 2 haengt an der genauen Form von `slotSnippet`; aendert die sich, landet der
 *  Cursor still woanders, und kein Test merkt es. Hier wandert die Ableitung mit. */
export function promptLineOffset(snippet: string): number {
  const zeilen = snippet.split("\n");
  const fenceZu = zeilen.lastIndexOf("```");
  return zeilen.length - 1 - (fenceZu - 1);
}

/** Die Funktionen, deren Kennung oder Name die Eingabe enthaelt (Teilwort, keine unscharfe Suche: sechs Zeilen mit festen Namen). */
function matchingFunctions(query: string): ImageFunction[] {
  const q = query.toLowerCase();
  return IMAGE_FUNCTIONS.filter((fn) => fn.includes(q) || t(`image.fn.${fn}.name`).toLowerCase().includes(q));
}

/** Wohin geschrieben wird: der Editor und wer ihn hält (Ansicht oder Canvas-Karte), samt der Datei beim Start. */
export interface SlotTarget {
  editor: Editor;
  holder: { file: TFile | null };
}

/** Erst der aktive Editor (auch eine Canvas-Karte), sonst der der zuletzt bearbeiteten Notiz; im Lesemodus keiner. */
export function slotTarget(app: App): SlotTarget | null {
  const active = app.workspace.activeEditor;
  if (active?.editor) return readingView(active) ? null : { editor: active.editor, holder: active };
  const main = mainMarkdownView(app);
  return main?.editor ? { editor: main.editor, holder: main.view } : null;
}

function readingView(holder: unknown): boolean {
  return holder instanceof MarkdownView && holder.getMode() !== "source";
}

/** An der Schreibmarke einfügen, ohne etwas zu ersetzen (Frontmatter und Zäune sind gesperrt); den Cursor in die leere Prompt-Zeile setzen. */
function writeSlot(editor: Editor, fn: ImageFunction): void {
  const strings = getLang() === "de" ? INSERT_STRINGS_DE : INSERT_STRINGS_EN;
  const before = editor.getValue().split(/\r?\n/);
  const anchor = editor.somethingSelected() ? editor.getCursor("to") : editor.getCursor();
  const snippet = slotSnippet(fn);
  try {
    const where = insertAtCursor({ editor }, anchor.ch > 0 ? `\n${snippet}` : snippet);
    if (where !== "at-cursor") new Notice(strings.appliedAsBlock(where));
  } catch (error) {
    const refusal = fenceRefusal(error, strings);
    if (refusal === null) throw error;
    new Notice(refusal);
    return;
  }
  const after = editor.getValue().split(/\r?\n/);
  const changed = after.findIndex((line, i) => line !== before[i]);
  const [open] = snippet.split("\n");
  const fence = after.findIndex((line, i) => i >= changed && line === open);
  if (fence >= 0) editor.setCursor({ line: fence + snippet.split("\n").length - 1 - promptLineOffset(snippet), ch: 0 });
}

/** Der einzige Ort, an dem die Taxonomie sich selbst erklärt (zweite Zeile je Vorschlag) — ohne ihn lernt sie niemand. */
export async function insertImageSlot(app: App, target: SlotTarget): Promise<void> {
  const file = target.holder.file;
  const fn = await pickItem<ImageFunction>(app, {
    items: matchingFunctions,
    itemText: (f) => t(`image.fn.${f}.name`),
    detail: (f) => t(`image.fn.${f}.desc`),
    placeholder: t("cmd.insertImageSlot"),
  });
  if (fn === null) return;
  // Während des Dialogs kann dasselbe Blatt eine andere Datei geladen haben oder in die Leseansicht gewechselt sein.
  if (target.holder.file !== file || readingView(target.holder)) {
    new Notice(t("notice.noActiveNote"));
    return;
  }
  writeSlot(target.editor, fn);
}

/** Palette entry: also offered while the focus is in a side panel (the plugin's own included), where
 *  `editorCallback` would hide it. */
export function insertImageSlotCommand(app: App): (checking: boolean) => boolean {
  return (checking) => {
    const target = slotTarget(app);
    if (!target) return false;
    if (!checking) void insertImageSlot(app, target);
    return true;
  };
}
