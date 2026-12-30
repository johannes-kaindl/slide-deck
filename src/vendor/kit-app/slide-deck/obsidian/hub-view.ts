// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/hub-view.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { ItemView, WorkspaceLeaf } from "obsidian";
import { letModEnterThrough } from "../../../kit-obsidian/mod-enter";
import { buildHubInto, type HubController, type HubPanel } from "../../../kit-obsidian/hub";
import { PreviewPanel } from "./preview-view";
import { GeneratePanel } from "./generate-deck-view";
import { t } from "../strings";
import type { SlideDeckApp } from "./app";

export const VIEW_TYPE_HUB = "slide-deck-hub";
export type HubTabId = "preview" | "generate";

/** Sidebar-Hub der beiden bisherigen Einzel-Views (Vorschau, Erzeugen) — UI-STANDARD §8,
 *  Kit-Baustein `buildHubInto` (`obsidian-kit`@0.35.0 `src/obsidian/hub.ts`). Ersetzt die
 *  zwei getrennten Leaves `slide-deck-preview`/`slide-deck-generate`: „alle Funktionen mit
 *  Tabs in einer Sidebar zusammenfuehren, wie bei den anderen Plugins" (Johannes). */
export class SlideDeckHubView extends ItemView {
  private hub: HubController<HubTabId> | null = null;
  private previewPanel!: PreviewPanel;
  private generatePanel: GeneratePanel | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: SlideDeckApp) { super(leaf); }
  getViewType(): string { return VIEW_TYPE_HUB; }
  getDisplayText(): string { return t("hub.title"); }
  getIcon(): string { return "presentation"; }

  async onOpen(): Promise<void> {
    letModEnterThrough(this);
    this.contentEl.addClass("sd-hub-view");
    this.previewPanel = new PreviewPanel(this.plugin);
    this.generatePanel = new GeneratePanel(this.plugin);
    const panels: HubPanel<HubTabId>[] = [this.previewPanel, this.generatePanel];
    this.hub = buildHubInto(this.contentEl, panels, "preview");
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
      this.hub?.notifyFileOpen(this.app.workspace.getActiveFile()?.path ?? null);
    }));
    // Die Vorschau folgt der Notiz: `quick-preview` kommt aus dem Editor (auch aus den Eigenschaften), bevor Obsidian speichert, `modify` von der Platte (Sync, andere Plugins).
    this.registerEvent(this.app.workspace.on("quick-preview", (file) => { this.previewPanel.noteChanged(file.path); }));
    this.registerEvent(this.app.vault.on("modify", (file) => { this.previewPanel.noteChanged(file.path); }));
  }

  setTab(id: HubTabId): void { this.hub?.setTab(id); }

  /** Direkter Zugriff auf das Vorschau-Panel, UNABHAENGIG vom aktiven Tab — main.refreshThemes()
   *  und refreshActivePreview() aktualisierten frueher die separate Vorschau-View immer, egal
   *  welcher Obsidian-Tab gerade fokussiert war; dieselbe Zusage gilt jetzt fuer den Tab-Zustand
   *  des Hubs. `refresh()` bleibt zusaetzlich als Alias fuer GUI-Smoke/Alt-Aufrufer, die
   *  `leaf.view.refresh()` auf der ehemaligen Vorschau-View erwarten. */
  async refreshPreview(): Promise<void> { await this.previewPanel.refresh(); }
  async refresh(): Promise<void> { await this.refreshPreview(); }
  async redrawPreview(): Promise<void> { await this.previewPanel.redraw(); }

  async onClose(): Promise<void> {
    await this.generatePanel?.requestClose();
    this.hub?.destroy();
    this.hub = null;
    this.contentEl.empty();
  }
}
