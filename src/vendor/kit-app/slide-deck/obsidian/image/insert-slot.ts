// vendored from obsidian-kit@0.136.0, src/apps/slide-deck/obsidian/image/insert-slot.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { SuggestModal, type App, type Editor } from "obsidian";
import { t } from "../../strings";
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

/** Der einzige Ort, an dem die Taxonomie sich selbst erklärt — ohne ihn lernt sie niemand. */
export class ImageFunctionModal extends SuggestModal<ImageFunction> {
  constructor(app: App, private onPick: (fn: ImageFunction) => void) {
    super(app);
    this.setPlaceholder(t("cmd.insertImageSlot"));
  }

  getSuggestions(query: string): ImageFunction[] {
    const q = query.toLowerCase();
    return IMAGE_FUNCTIONS.filter(
      (fn) =>
        fn.includes(q) ||
        t(`image.fn.${fn}.name`).toLowerCase().includes(q),
    );
  }

  renderSuggestion(fn: ImageFunction, el: HTMLElement): void {
    el.createDiv({ text: t(`image.fn.${fn}.name`) });
    el.createEl("small", {
      text: t(`image.fn.${fn}.desc`),
      cls: "sd-slot-suggest-desc",
    });
  }

  onChooseSuggestion(fn: ImageFunction): void {
    this.onPick(fn);
  }
}

export function insertImageSlot(app: App, editor: Editor): void {
  new ImageFunctionModal(app, (fn) => {
    editor.replaceSelection(slotSnippet(fn));
    // Cursor in die leere Prompt-Zeile: zwei Zeilen über das Fence-Ende.
    const c = editor.getCursor();
    editor.setCursor({ line: c.line - promptLineOffset(slotSnippet(fn)), ch: 0 });
  }).open();
}
