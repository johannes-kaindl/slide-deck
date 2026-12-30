// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/app.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { Notice, normalizePath, type App, type MarkdownPostProcessorContext, type Plugin } from "obsidian";
import { remoteAllowance } from "./remote-content";
import { errorMessage } from "../../../kit/error-message";
import { initPluginLanguage } from "../../../kit-obsidian/plugin-language";
import { openNote } from "../../../kit-obsidian/open-note";
import { editNote } from "../../../kit-obsidian/edit-note";
import { addOpenSidebarCommand, openSidebarView } from "../../../kit-obsidian/sidebar-view";
import { watchFolder } from "../../../kit-obsidian/watch-folder";
import { watchSharedSetting } from "../../../kit-obsidian/shared-settings";
import type { ThemeSourceStore } from "../../../kit-obsidian/theme-source-store";
import { APPEARANCE_SETTLE_MS } from "../../../kit-obsidian/obsidian-themes";
import { debounced } from "../../../kit/debounce";
import { exportPdf, exportImages, exportHtml } from "./export";
import { cliState, slideDeckCliActions } from "./cli";
import { registerCliActions } from "../../../kit-obsidian/cli-actions";
import { SlideDeckHubView, VIEW_TYPE_HUB } from "./hub-view";
import { getLang, t } from "../strings";
import { SlideDeckSettings, SlideDeckSettingTab, migrateLegacyThemeKeys, loadSettingsWithReport } from "./settings";
import { ThemeStore } from "./theme-registry";
import { installFolderHide, type FolderHideHandle } from "../../../kit-obsidian/folder-hide";
import { DeckDesk, type DeckRunView } from "./desk";
import { deckConnectionOptions } from "./llm/connection";
import { createLlmConnection, type LlmConnection } from "../../../kit-obsidian/llm-connection";
import { buildDeckPrompt } from "../../../deck-core/pure/llm/deck-prompt";
import { contractToPrompt } from "../../../deck-core/pure/constraints/contract";
import { fillPromptPlaceholders, isShippedPrompt, promptPlaceholder } from "../../../kit/prompt-override";
import { getAuthoringContract } from "../../../deck-core/pure/constraints/contract";
import { registerSlotCard } from "./image/slot-card";
import type { CardState } from "../core/image/slot-card-model";
import { readImageGenerationApi } from "../../../kit-obsidian/capability-apis";
import { ensureImageGenerationReady } from "../../../kit/image-generation-api";
import { parseSlot, filledMarkdown, fenceSlot } from "../core/image/slot-format";
import { buildRequest } from "../core/image/functions";
import { insertImageSlotCommand } from "./image/insert-slot";
import { occursOnce, replaceOnce } from "../../../kit/replace-span";

/** Der Ablauf des Plugins slide-deck (Welle 42, aus dem Plugin-`main.ts` gehoben). Die Klasse `extends Plugin` bleibt im Plugin; was dort am Objekt stand, reicht `mountSlideDeck` als Naht durch (`../index`). */
export class SlideDeckApp {
  public settings!: SlideDeckSettings;
  public themeStore!: ThemeStore;
  /** Die Theme-Quelle des Kits unter `themeStore`, auch fuer die Zeilen „Themen-Ordner“ und „Eigenes CSS“ der Einstellungen. */
  public themeSource!: ThemeSourceStore;
  private folderHide: FolderHideHandle | null = null;
  /** Sitzung, Lauf und Schreibwege des Tabs „Erzeugen“; überleben das Schließen der Ansicht. */
  public desk!: DeckDesk;

  /** Der laufende Lauf, wie ihn `status` am CLI liest. */
  get activeGeneration(): DeckRunView | null { return this.desk.activeRun(); }
  /** Die ganze LLM-Anbindung: Endpunkt-Quelle, Modellliste, Anfrage-Parameter, Client, Settings-Abschnitte. */
  public llm!: LlmConnection;
  private settingTab: SlideDeckSettingTab | null = null;

  constructor(public readonly plugin: Plugin) {}

  get app(): App { return this.plugin.app; }

  /** Der Themen-Ordner, der gilt: der gemeinsame Wert des Settings Assistant, sonst die eigene Einstellung (die Vorgabe `Slide-Deck-Themes` bleibt, wer nie gespeichert hat, behaelt seinen Ordner). */
  get themesFolder(): string {
    const info = this.themeSource.folderInfo();
    return info.shared ? info.value : this.settings.themesFolder;
  }

  registerMarkdownCodeBlockProcessor(...args: Parameters<Plugin["registerMarkdownCodeBlockProcessor"]>): ReturnType<Plugin["registerMarkdownCodeBlockProcessor"]> {
    return this.plugin.registerMarkdownCodeBlockProcessor(...args);
  }

  /** data.json kam von außen (Sync): derselbe Prüfweg wie beim Start, ohne zu speichern. */
  reloadSettings(data: Record<string, unknown>): void {
    const loaded = loadSettingsWithReport(data);
    const next = migrateLegacyThemeKeys(loaded.settings);
    if (typeof next.themesFolder !== "string") throw new TypeError("themesFolder must be text");
    this.settings = next;
    if (loaded.dropped.length > 0) console.warn("slide-deck: request settings dropped", loaded.dropped);
    this.llm.invalidate();
    this.folderHide?.update(this.themesFolder, this.settings.hideThemesFolder);
    void this.refreshThemes();
    this.settingTab?.update();
  }

  async load(): Promise<void> {
    initPluginLanguage();
    const loaded = loadSettingsWithReport(await this.plugin.loadData());
    this.settings = migrateLegacyThemeKeys(loaded.settings);
    if (loaded.dropped.length > 0) {
      new Notice(t("request.dropped", String(loaded.dropped.length)));
      console.warn("slide-deck: request settings dropped", loaded.dropped);
    }
    if (loaded.legacyTemperature !== null) new Notice(t("request.legacyTemperature", String(loaded.legacyTemperature)));
    // Legacy fields were present: save once so they are gone and the notice above cannot repeat.
    if (loaded.migrated) await this.saveSettings();

    this.llm = createLlmConnection(deckConnectionOptions({
      app: this.app, pluginId: this.plugin.manifest.id, settings: () => this.settings, save: () => this.saveSettings(),
      // Die Zeile "Thinking test" im Tab haengt an der Familie des Endpunkts und folgt ihm so, auch im geoeffneten Tab.
      onResolved: () => this.settingTab?.onSourceResolved(),
    }));

    this.desk = new DeckDesk(this);

    // Die Quelle wendet den gemeinsamen Ordner selbst an; sie bekommt deshalb die eigene Einstellung.
    this.themeStore = new ThemeStore(this.app, () => this.settings.themesFolder, () => this.settings.customCss);
    this.themeSource = this.themeStore.source;
    await this.themeStore.refresh();
    // After layout-ready, not here: the hide targets the file explorer and adopts into
    // `rootSplit.doc`, neither of which is guaranteed to exist this early in onload.
    this.app.workspace.onLayoutReady(() => this.applyFolderHide());

    this.settingTab = new SlideDeckSettingTab(this.app, this);
    this.plugin.addSettingTab(this.settingTab);
    this.plugin.registerView(VIEW_TYPE_HUB, (leaf) => new SlideDeckHubView(leaf, this));
    registerSlotCard(this);
    this.plugin.addRibbonIcon("wand-2", t("cmd.generateDeck"), () => void this.activateGenerateView());

    addOpenSidebarCommand(this.plugin, { id: "open-sidebar", lang: getLang(), open: () => void openSidebarView(this.app.workspace, VIEW_TYPE_HUB) });
    this.plugin.addCommand({ id: "open-preview", name: t("cmd.openPreview"), callback: () => void this.activatePreview() });
    this.plugin.addCommand({
      id: "export-pdf", name: t("cmd.exportPdf"),
      callback: () => void this.exportPdf(),
    });
    this.plugin.addCommand({
      id: "export-images", name: t("cmd.exportImages"),
      callback: () => void exportImages(this.app, activeDocument, this.app.workspace.getActiveFile(), this.themeStore.getMap(), { theme: this.settings.defaultTheme, minFontPx: this.settings.minFontPx }, this.settings.imageScale, this.settings.customCss, this.settings.exportFolder),
    });
    this.plugin.addCommand({
      id: "export-html", name: t("cmd.exportHtml"),
      callback: () => void exportHtml(this.app, activeDocument, this.app.workspace.getActiveFile(), this.themeStore.getMap(), { theme: this.settings.defaultTheme, minFontPx: this.settings.minFontPx }, this.settings.customCss, this.settings.exportFolder),
    });
    this.plugin.addCommand({
      id: "insert-image-slot", name: t("cmd.insertImageSlot"),
      checkCallback: insertImageSlotCommand(this.app),
    });
    this.plugin.addCommand({ id: "generate-deck", name: t("cmd.generateDeck"), callback: () => void this.activateGenerateView() });
    this.plugin.addCommand({
      id: "generate-deck-now",
      name: t("cmd.generateDeckNow"),
      checkCallback: (checking) => {
        if (this.app.workspace.getActiveFile()?.extension !== "md") return false;
        if (!checking) void this.generateNow();
        return true;
      },
    });

    // The commands at the Obsidian CLI (`slide-deck:status` and the actions of `cli.ts`); nothing on an app without the API.
    registerCliActions(this.plugin, slideDeckCliActions(this), { state: () => cliState(this) });

    // Refresh the registry when a .css under the themes folder is added/removed/renamed (only direct files count, as `themeStore` lists them).
    watchFolder(this.app, this.plugin, { folder: () => this.themesFolder, extensions: ["css"], recursive: false, events: ["create", "delete", "rename"] },
      () => { void this.refreshThemes(); });
    // The shared themes folder (Settings Assistant) can change while Obsidian runs: scan and hide the new one.
    watchSharedSetting(this.app, this.plugin, "themesFolder", () => { void this.refreshThemes(); this.applyFolderHide(); });
    // Obsidian-Themes, Snippets, hell/dunkel: die Vorschau neu zeichnen, sobald `appearance.json` nachgezogen hat.
    const restyled = debounced(() => { void this.refreshThemes(); }, APPEARANCE_SETTLE_MS, {
      setTimeout: (cb: () => void, ms: number): number => window.setTimeout(cb, ms),
      clearTimeout: (id: number): void => { window.clearTimeout(id); },
    });
    this.plugin.register(() => { restyled.dispose(); });
    this.plugin.registerEvent(this.app.workspace.on("css-change", () => { restyled.schedule(); }));
    // Die Erlaubnis für Netzinhalte hängt am Pfad: eine gelöschte oder umbenannte Datei hinterlässt keine, die eine neue unter demselben Namen erbt.
    this.plugin.registerEvent(this.app.vault.on("delete", (file) => { remoteAllowance.set(this.app, file.path, false); }));
    this.plugin.registerEvent(this.app.vault.on("rename", (file, oldPath) => { for (const path of [oldPath, file.path]) remoteAllowance.set(this.app, path, false); }));
  }

  /** Speichert und zieht das Ausblenden des Themen-Ordners nach (Ordner oder Schalter koennen sich geaendert haben); vor `onLayoutReady` gibt es noch keinen Griff, dort richtet `applyFolderHide` ihn ein. */
  async saveSettings(): Promise<void> {
    await this.plugin.saveData(this.settings);
    this.folderHide?.update(this.themesFolder, this.settings.hideThemesFolder);
  }

  /** PDF-Export der aktiven Notiz; `mobile` nur fuer den GUI-Smoke (siehe `exportPdf`). */
  exportPdf(opts: { mobile?: boolean } = {}): Promise<void> {
    return exportPdf(this.app, activeDocument, activeWindow, this.app.workspace.getActiveFile(), this.themeStore.getMap(), { theme: this.settings.defaultTheme, minFontPx: this.settings.minFontPx }, this.settings.customCss, undefined, this.settings.exportFolder, opts.mobile);
  }

  async runSlot(source: string, ctx: MarkdownPostProcessorContext, onState: (s: CardState) => void): Promise<void> {
    const api = readImageGenerationApi(this.app);
    if (!api) { onState({ kind: "unavailable" }); return; }
    // Der Vertrag von local-image-generator sagt zu, dass seine Aufrufe nicht werfen — aber
    // ein FREMDES Plugin kann trotzdem werfen, und ohne dieses try bliebe die Karte fuer den
    // Rest der Sitzung im Lade-Zustand haengen. Jede Ausnahme endet deshalb im sichtbaren
    // error-Zustand, nie in einem haengenden.
    try {
      // W2: der Block muss VOR dem minutenlangen Lauf eindeutig auffindbar sein — die Spec
      // verlangt "geschrieben -> geprueft -> gerechnet", nicht umgekehrt. Drei der Faelle, in
      // denen das Rueckschreiben sonst scheitert (andere Fence-Form, Mehrfachvorkommen,
      // Einrueckung), sind schon jetzt sichtbar; nur "waehrend des Laufs geaendert" ist es
      // nicht — dafuer bleibt die Pruefung nach dem Lauf weiter unten stehen.
      const voll = fenceSlot(source);
      const vorDatei = this.app.vault.getFileByPath(ctx.sourcePath);
      if (!vorDatei) {
        onState({ kind: "error", message: t("image.slot.notFound") });
        return;
      }
      const vorInhalt = await this.app.vault.read(vorDatei);
      if (!occursOnce(vorInhalt, voll)) {
        onState({ kind: "error", message: t("image.slot.notFound") });
        return;
      }

      const status = await ensureImageGenerationReady(api);
      if (!status.ready) {
        // `reason` ist UNABHAENGIG von `ready` typisiert — `ready:false, reason:null` ist eine
        // gueltige Kombination und darf NICHT durchfallen: das Backend hat sich gerade selbst
        // als nicht bereit gemeldet. Kein erfundener Fehlgrund, sondern eine ehrliche Meldung.
        if (status.reason) onState({ kind: "blocked", reason: status.reason });
        else onState({ kind: "error", message: t("image.fail.not-ready") });
        return;
      }

      const block = parseSlot(source);
      const req = buildRequest(block, status.capabilities, this.settings.imageSuffixes);
      onState({ kind: "running", phase: "loading-model", pct: null });

      const res = await api.generate({ ...req,
        onProgress: (pct, phase) => onState({ kind: "running", phase, pct }) });
      if (!res.ok) {
        if (res.reason === "failed") onState({ kind: "error", message: t("image.fail.failed", res.message) });
        else if (res.reason === "aborted" || res.reason === "unsupported") onState({ kind: "error", message: t("image.fail.failed", res.reason) });
        else onState({ kind: "blocked", reason: res.reason });
        return;
      }

      // `createNote` bewusst WEGGELASSEN: dann gilt die Einstellung des Nutzers in LIG.
      const saved = await api.save(res.image);
      if (!saved.ok) { onState({ kind: "error", message: t("image.fail.write-failed", saved.message) }); return; }

      const datei = this.app.vault.getFileByPath(ctx.sourcePath);
      // Erzeugen UND Speichern sind an dieser Stelle bereits geglueckt — das Bild existiert,
      // wir koennen es nur nicht mehr einsetzen. Fuer den Nutzer ist das derselbe Fall wie
      // "Block nicht mehr auffindbar": er braucht den Pfad SEINES BILDES, nicht den der Notiz.
      if (!datei) { onState({ kind: "error", message: t("image.slot.lost", saved.imagePath) }); return; }

      // Der Block wird ueber TEXTIDENTITAET wiedergefunden, nicht ueber die Zeilen aus
      // getSectionInfo: zwischen Start und Ende liegen Minuten, in denen die Notiz sich
      // geaendert haben kann. Nicht gefunden oder mehrdeutig -> NICHT schreiben.
      const ersatz = filledMarkdown(block.funktion, block.prompt, saved.imagePath);
      let getroffen = false;
      try {
        // `editNote`: Die Notiz ist beim Klick auf den Platz offen; an der Datei vorbei am Editor legte Obsidians Sichern den leeren Platz wieder darüber.
        await editNote(this.app, datei, (inhalt) => {
          const neu = replaceOnce(inhalt, voll, ersatz);
          getroffen = neu !== null;
          return neu;
        });
      } catch (err) {
        // Das Bild gibt es: Die Meldung nennt seinen Pfad und den Grund, nicht „Erzeugung fehlgeschlagen“.
        onState({ kind: "error", message: t("image.slot.notWritten", saved.imagePath, errorMessage(err)) });
        return;
      }
      if (getroffen) onState({ kind: "done", path: saved.imagePath });
      else onState({ kind: "error", message: t("image.slot.lost", saved.imagePath) });
    } catch (err) {
      onState({ kind: "error", message: t("image.fail.failed", errorMessage(err)) });
    }
  }

  /** Re-scan the themes folder, then refresh any open preview so the dropdown reflects it. */
  async refreshThemes(): Promise<void> {
    await this.themeStore.refresh();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_HUB)) {
      if (leaf.view instanceof SlideDeckHubView) void leaf.view.redrawPreview();
    }
  }

  /** Apply (or clear) the explorer-hide stylesheet for the themes folder (kit `folder-hide`).
   *  The kit handle owns the sheet and swallows errors into `onError` — the hide is cosmetic
   *  and must never break plugin load. */
  applyFolderHide(): void {
    const themesFolder = this.themesFolder;
    const { hideThemesFolder } = this.settings;
    if (this.folderHide) {
      this.folderHide.update(themesFolder, hideThemesFolder);
      return;
    }
    this.folderHide = installFolderHide(this.app, themesFolder, hideThemesFolder, (err) => {
      console.error("slide-deck: applyFolderHide failed — themes folder stays visible (cosmetic)", err);
    });
  }

  unload(): void {
    this.desk?.destroy();
    this.settingTab?.dispose();
    this.settingTab = null;
    this.folderHide?.remove();
    this.folderHide = null;
  }

  /** Open (or reveal) the hub and switch it to the given tab. Both commands and the ribbon
   *  icon share one leaf/view now (UI-STANDARD §8 hub) instead of two separate leaves. */
  private async activateHub(tab: "preview" | "generate"): Promise<void> {
    const leaf = await openSidebarView(this.app.workspace, VIEW_TYPE_HUB);
    if (leaf?.view instanceof SlideDeckHubView) leaf.view.setTab(tab);
  }

  async activatePreview(): Promise<void> { await this.activateHub("preview"); }

  /** Open (or reveal) the hub on the generation tab. */
  async activateGenerateView(): Promise<void> { await this.activateHub("generate"); }

  /** Befehl `generate-deck-now`: Hub auf „Erzeugen“ öffnen und einen Lauf mit der aktiven Notiz starten. */
  async generateNow(): Promise<void> {
    await this.activateHub("generate");
    this.desk.generateNow();
  }

  /** Refresh the preview panel in every open hub leaf, regardless of which tab is active —
   *  the same guarantee the former standalone SlideDeckView gave (no active-leaf listener). */
  async refreshActivePreview(): Promise<void> {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_HUB)) {
      if (leaf.view instanceof SlideDeckHubView) await leaf.view.refreshPreview();
    }
  }

  /** Open a generated deck note, then activate + refresh the preview (order matters). */
  async openDeckNote(path: string): Promise<void> {
    const file = this.app.vault.getFileByPath(normalizePath(path));
    if (!file) return;
    const opened = await openNote(this.app, file);
    if (!opened.ok) { console.warn("slide-deck: deck note not opened", opened); return; }
    await this.activatePreview();
    await this.refreshActivePreview();
  }

  /** The messages a generation sends: system prompt (contract and rules) and the source note. The sidebar view measures the context against exactly these. */
  deckMessages(sourceBody: string, slideTarget: number | "auto", hint: string): ReturnType<typeof buildDeckPrompt> {
    const contract = getAuthoringContract({ theme: this.settings.defaultTheme, aspect: "16:9", minFontPx: this.settings.minFontPx });
    const [system, ...rest] = buildDeckPrompt(sourceBody, { slideTarget, hint }, contract);
    const own = this.settings.systemPrompt;
    if (system === undefined || isShippedPrompt(own)) return buildDeckPrompt(sourceBody, { slideTarget, hint }, contract);
    const slides = system.content.slice(system.content.lastIndexOf("\n") + 1);
    return [{ role: "system", content: fillPromptPlaceholders(own, { contract: contractToPrompt(contract, { includeTheme: false }), slides }) }, ...rest];
  }

  /** Der ausgelieferte Systemprompt mit Platzhaltern, wie ihn das Feld der Einstellungen zeigt und zum Bearbeiten lädt. */
  shippedSystemPrompt(): string {
    const contract = getAuthoringContract({ theme: this.settings.defaultTheme, aspect: "16:9", minFontPx: this.settings.minFontPx });
    const system = buildDeckPrompt("", { slideTarget: "auto", hint: "" }, contract)[0]?.content ?? "";
    return `${system.slice(0, system.lastIndexOf("\n") + 1).replace(contractToPrompt(contract, { includeTheme: false }), promptPlaceholder("contract"))}${promptPlaceholder("slides")}`;
  }
}
