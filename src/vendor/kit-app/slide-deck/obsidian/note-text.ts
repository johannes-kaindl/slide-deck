// vendored from obsidian-kit@0.162.3, src/apps/slide-deck/obsidian/note-text.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { MarkdownView, type App, type TFile } from "obsidian";

/** Der Text einer Notiz, wie sie gerade dasteht: aus einem offenen Blatt, auch ungespeichert (Obsidian schreibt erst rund 2 s nach der letzten Eingabe), sonst von der Platte.
 *  Vorschau und Exporte lesen hier, damit ein Export dasselbe trägt wie die Vorschau daneben. Zwei Blätter derselben Notiz hält Obsidian selbst gleich.
 *  Ein leeres Blatt zu einer Datei mit Inhalt lädt noch: dann gilt die Platte. */
export async function noteText(app: App, file: TFile): Promise<string> {
  for (const { view } of app.workspace.getLeavesOfType("markdown")) {
    if (!(view instanceof MarkdownView) || view.file?.path !== file.path) continue;
    const text = view.getViewData();
    if (text !== "" || file.stat.size === 0) return text;
  }
  return app.vault.read(file);
}
