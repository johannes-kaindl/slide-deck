// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/preview-view.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { MarkdownView, Notice, setIcon, type TFile } from "obsidian";
import { fitDeckFrame } from "./fit-frame";
import { openNote } from "../../../kit-obsidian/open-note";
import { loadDeck } from "./adapter";
import { remoteAllowance } from "./remote-content";
import { createIsolatedDeckIframe, type IsolatedIframe } from "../../../deck-core/dom/iframe-host";
import { PREVIEW_CHROME_CSS } from "../../../deck-core/dom/chrome-css";
import { exportPdf, exportImages, exportHtml, buildThemedDeck } from "./export";
import { errorMessage } from "../../../kit/error-message";
import { setNoteTheme } from "./frontmatter-writer";
import { activeDoc, activeWin } from "./dom-safe";
import { noteText } from "./note-text";
import { createLiveTrigger, type LiveTrigger } from "../../../kit/live-trigger";
import { geometryFor } from "../../../deck-core/pure/geometry";
import { t } from "../strings";
import type { SlideDeckApp } from "./app";
import type { HubPanel } from "../../../kit-obsidian/hub";
import type { HubTabId } from "./hub-view";
import { makeActivatable } from "../../../kit-obsidian/activatable";

/** Was beim Zeichnen aus dem Netz käme: `http(s):` samt beliebigen Schrägstrichen und protokoll-relatives `//…` (oder `\\`) hinter Klammer, `<`, Anführungszeichen, `=` oder Leerraum (nicht `// Kommentar`).
 *  Zur Adresse gehören paarige Klammern und ein IPv6-Host in eckigen Klammern. Ohne Lookbehind (iOS unter 16.4): Gruppe 1 ist das Zeichen davor und bleibt beim Ersetzen stehen. */
const ADDRESS_RE = /(?:https?:[\\/]+|([("'=\s<])[\\/]{2,})(?:\[[0-9a-f:.%]+\]|\([^\s"'<>()]*\)|[^\s"'<>()[\]])+/gi;
const LATE_DRAW_MS = 1500;

/** Vorschau-Panel im Hub (UI-STANDARD §8, `buildHubInto`). Mount-once: `mount()` baut die
 *  Toolbar + den Deck-Container genau einmal; danach tauscht nur `draw()` den iframe aus —
 *  Rueckbau der ehemaligen `SlideDeckView` (ItemView), jetzt ohne eigenes `contentEl`.
 *
 *  Drei Anlässe zeichnen: `refresh()` (jedes `onShow`, der Knopf, extern `main.refreshActivePreview`) nimmt die aktive Notiz und zeichnet immer; `redraw()` (`main.refreshThemes`) lässt dabei ein probiertes Theme stehen;
 *  `noteChanged()` folgt der gezeigten Notiz beim Tippen, entprellt (code-kit `live-trigger`) und nur, solange die Fläche sichtbar ist; der Theme-Wechsel in der Liste.
 *  Läufe überlappen: der neueste gewinnt, ältere brechen nach ihrem nächsten Warten ab. Eine Reihe wäre falsch, weil ein Rahmen, dessen Blatt aus dem DOM fällt, nie `load` meldet
 *  und alles nach ihm festhielte. Das alte Deck bleibt stehen, bis das neue fertig daneben liegt. */
export class PreviewPanel implements HubPanel<HubTabId> {
  readonly id: HubTabId = "preview";
  get label(): string { return t("hub.tab.preview"); }
  readonly icon = "presentation";

  private root!: HTMLElement;
  private warnEl!: HTMLElement;
  private deckEl!: HTMLElement;
  private deckHost!: HTMLElement;
  private messageEl!: HTMLElement;
  private fileLabel!: HTMLElement;
  private themeSelect!: HTMLSelectElement;
  private sourceLabel!: HTMLElement;
  private setBtn!: HTMLButtonElement;
  private previewFrame?: IsolatedIframe;
  private resizeObs?: ResizeObserver;
  private currentFile: TFile | null = null;
  /** Was die Fläche zeigt; `null`, wenn die nächste Änderung in jedem Fall neu zeichnen soll (Neu laden, Fehler, im Verborgenen gezeichnet). */
  private shown: { file: TFile; text: string; tryOn?: string } | null = null;
  private frameFile: TFile | null = null; // wessen Deck im Rahmen steht: nur dafür gilt die Scrollstelle weiter
  private live?: LiveTrigger;
  private missed = false; // im Verborgenen geändert: beim Wiederzeigen nachholen
  private run = 0;
  private newest: Promise<void> = Promise.resolve();
  private themeOptions = "";
  private persistedTheme?: string;   // the note's own frontmatter theme (undefined = none)
  private ephemeralTheme?: string;   // live try-on; never written to disk
  private geoWidth = 1280;
  private remoteButton?: HTMLButtonElement | undefined;
  /** Die Netzadressen der letzten Zeichnung: eine neue wartet, bis sie stehen bleibt (siehe {@link holdNewAddresses}). */
  private addresses?: { file: TFile; urls: ReadonlySet<string> };
  private lateDraw?: { win: Window; id: number };

  constructor(private plugin: SlideDeckApp) {}

  mount(container: HTMLElement): void {
    this.root = container;
    this.root.addClass("sd-view");
    this.buildToolbar();
    this.warnEl = this.root.createDiv({ cls: "sd-warnings" });
    this.deckEl = this.root.createDiv({ cls: "sd-deck" });
    this.messageEl = this.deckEl.createDiv({ cls: "sd-message" });
    this.deckHost = this.deckEl.createDiv({ cls: "sd-deck-host" });
    // Das Fenster des Blatts, bei jedem Stellen neu gefragt: ein Blatt kann in ein Pop-out ziehen, und die Zeitgeber eines geschlossenen Fensters laufen nicht.
    this.live = createLiveTrigger(() => { if (this.deckEl.isShown()) void this.draw(); else this.missed = true; }, {
      setTimeout: (fn, ms) => { const { win } = this.deckEl; return { win, id: win.setTimeout(fn, ms) }; },
      clearTimeout: ({ win, id }) => { win.clearTimeout(id); },
    });
    this.resizeObs = new ResizeObserver(() => {
      this.fitToWidth();
      // Eine zugeklappte Seitenleiste oder ein geschlossenes Drawer-Blatt kommt ohne `onShow` zurück, aber mit neuer Größe. Entprellt, damit das Aufziehen nicht ruckelt.
      if (this.missed && this.deckEl.isShown()) { this.missed = false; this.live?.schedule(); }
    });
    this.resizeObs.observe(this.deckEl);
  }

  onShow(): void { void this.refresh(); }

  /** Eine Notiz hat sich geändert, im Editor oder auf der Platte. Nur die gezeigte zählt. */
  noteChanged(path: string): void {
    if (this.currentFile?.path === path) this.live?.schedule();
  }

  destroy(): void {
    this.run++; // ein laufendes Zeichnen räumt seinen Rahmen selbst weg
    this.live?.dispose();
    this.stopLateDraw();
    this.resizeObs?.disconnect();
    this.disposeFrame();
    this.warnEl?.empty();
    this.messageEl?.empty();
  }

  /** Canonical key — resolves any legacy/alias/unknown source (ephemeral try-on, note
   *  frontmatter, or the persisted default) through the theme store so the dropdown always
   *  finds a matching option and commitTheme never re-persists a stale key. */
  private get effectiveTheme(): string { return this.plugin.themeStore.resolve(this.wantedTheme).key; }
  /** Der Wert wie gesetzt: damit wird gebaut, damit der Bau ein unbekanntes Theme melden kann (statt still auf kami zu lösen). */
  private get wantedTheme(): string { return this.ephemeralTheme ?? this.persistedTheme ?? this.plugin.settings.defaultTheme; }
  private get dirty(): boolean { return this.ephemeralTheme !== undefined && this.ephemeralTheme !== this.persistedTheme; }

  private buildToolbar(): void {
    const bar = this.root.createDiv({ cls: "sd-toolbar" });
    const mkBtn = (parent: HTMLElement, icon: string, label: string, onClick: () => void): void => {
      const b = parent.createEl("button", { cls: "sd-toolbar-btn" });
      setIcon(b.createSpan({ cls: "sd-toolbar-icon" }), icon);
      b.createSpan({ text: label });
      b.addEventListener("click", onClick);
    };

    // --- Theme section: label + select (primary) + icon-only refresh ---
    const themeRow = bar.createDiv({ cls: "sd-tb-row sd-tb-theme-row" });
    themeRow.createSpan({ cls: "sd-tb-label", text: t("toolbar.theme") });
    this.themeSelect = themeRow.createEl("select", { cls: "sd-toolbar-theme" });
    this.themeSelect.addEventListener("change", () => { this.ephemeralTheme = this.themeSelect.value; void this.draw(); });
    const refreshBtn = themeRow.createEl("button", { cls: "sd-toolbar-btn sd-tb-iconbtn" });
    setIcon(refreshBtn.createSpan({ cls: "sd-toolbar-icon" }), "refresh-cw");
    refreshBtn.setAttribute("aria-label", t("toolbar.refresh"));
    refreshBtn.setAttribute("title", t("toolbar.refresh"));
    refreshBtn.addEventListener("click", () => void this.refresh());

    // --- Source state + commit (Set appears only when dirty) ---
    const srcRow = bar.createDiv({ cls: "sd-tb-row sd-tb-source-row" });
    this.sourceLabel = srcRow.createSpan({ cls: "sd-toolbar-source" });
    this.setBtn = srcRow.createEl("button", { cls: "sd-toolbar-btn sd-toolbar-set" });
    setIcon(this.setBtn.createSpan({ cls: "sd-toolbar-icon" }), "check");
    this.setBtn.createSpan({ text: t("toolbar.setTheme") });
    this.setBtn.addEventListener("click", () => void this.commitTheme());

    bar.createEl("hr", { cls: "sd-tb-divider" });

    // --- Export section: label + PDF + images + HTML ---
    const expRow = bar.createDiv({ cls: "sd-tb-row sd-tb-export-row" });
    expRow.createSpan({ cls: "sd-tb-label", text: t("toolbar.export") });
    const defaults = () => ({ theme: this.wantedTheme, minFontPx: this.plugin.settings.minFontPx });
    mkBtn(expRow, "file-text", t("toolbar.exportPdf"), () => void exportPdf(this.plugin.app, activeDoc(), activeWin(), this.currentFile, this.plugin.themeStore.getMap(), defaults(), this.plugin.settings.customCss, this.wantedTheme, this.plugin.settings.exportFolder));
    mkBtn(expRow, "image", t("toolbar.exportImages"), () => void exportImages(this.plugin.app, activeDoc(), this.currentFile, this.plugin.themeStore.getMap(), defaults(), this.plugin.settings.imageScale, this.plugin.settings.customCss, this.plugin.settings.exportFolder, this.wantedTheme));
    mkBtn(expRow, "presentation", t("toolbar.exportHtml"), () => void exportHtml(this.plugin.app, activeDoc(), this.currentFile, this.plugin.themeStore.getMap(), defaults(), this.plugin.settings.customCss, this.plugin.settings.exportFolder, this.wantedTheme));

    this.fileLabel = bar.createSpan({ cls: "sd-toolbar-file" });
  }

  /** Rebuild the theme dropdown options from the registry and select the effective theme. */
  private syncThemeControls(): void {
    const themes = this.plugin.themeStore.getThemes().map((e) => ({ value: e.key, text: e.label ?? e.key }));
    // Nur bei neuer Liste: beim Tippen zeichnet die Vorschau alle paar Sekunden, ein offenes Menü verlöre sonst seine Einträge.
    const options = JSON.stringify(themes);
    if (options !== this.themeOptions) {
      this.themeSelect.empty();
      for (const o of themes) this.themeSelect.createEl("option", o);
      this.themeOptions = options;
    }
    this.themeSelect.value = this.effectiveTheme;
    this.sourceLabel.setText(this.dirty ? `● ${t("source.unsaved")}` : `ⓘ ${this.persistedTheme ? t("source.frontmatter") : t("source.default")}`);
    this.sourceLabel.toggleClass("sd-source-dirty", this.dirty);
    this.setBtn.toggle(this.dirty && !!this.currentFile);
  }

  /** Nimmt die aktive Notiz, verwirft ein probiertes Theme und zeichnet in jedem Fall neu. */
  async refresh(): Promise<void> {
    const active = this.plugin.app.workspace.getActiveFile();
    this.currentFile = active && active.extension === "md" ? active : null;
    this.fileLabel.setText(this.currentFile ? this.currentFile.basename : "");
    this.ephemeralTheme = undefined; // a fresh load drops any try-on
    this.shown = null;
    this.addresses = undefined; // was beim Laden in der Notiz steht, hat jemand so geschrieben: es lädt sofort
    await this.draw();
  }

  /** Die Themes sind neu gelesen: die gezeigte Notiz neu zeichnen, auch wenn eine andere aktiv ist, ein probiertes Theme bleibt. Ohne gezeigte (oder gelöschte) Notiz wie `refresh()`. */
  async redraw(): Promise<void> {
    const file = this.currentFile;
    if (!file || this.plugin.app.vault.getAbstractFileByPath(file.path) !== file) return this.refresh();
    this.dropGoneTryOn();
    this.shown = null;
    await this.draw();
  }

  /** Obsidian schliesst `![](` sofort, jede Pause beim Tippen ergäbe sonst eine Anfrage an einen halben Host. Eine Adresse, die in der letzten Zeichnung
   *  noch nicht stand, wird für diese durch `about:blank` ersetzt; bleibt sie stehen, lädt die nächste (spätestens {@link LATE_DRAW_MS} danach).
   *  Kein Schutz vor fremdem Inhalt: nur Tippfehler-Anfragen. PNG und PDF lesen die Notiz selbst und sind nicht betroffen. */
  private holdNewAddresses(file: TFile | null, text: string): string {
    this.stopLateDraw();
    if (!file) return text;
    const urls = new Set(text.match(ADDRESS_RE) ?? []);
    const before = this.addresses?.file === file ? this.addresses.urls : urls;
    this.addresses = { file, urls };
    if ([...urls].every((u) => before.has(u))) return text;
    const { win } = this.deckEl;
    this.lateDraw = { win, id: win.setTimeout(() => {
      this.lateDraw = undefined;
      this.shown = null;
      if (this.deckEl.isShown()) void this.draw(); else this.missed = true;
    }, LATE_DRAW_MS) };
    return text.replace(ADDRESS_RE, (u, lead: string | undefined) => (before.has(u) ? u : `${lead ?? ""}about:blank`));
  }

  private stopLateDraw(): void {
    this.lateDraw?.win.clearTimeout(this.lateDraw.id);
    this.lateDraw = undefined;
  }

  /** Ein probiertes Theme, das es nicht mehr gibt (Datei gelöscht), wird verworfen: sonst böte „Setzen“ an, das Ersatz-Theme in die Notiz zu schreiben. */
  private dropGoneTryOn(): void {
    const tried = this.ephemeralTheme;
    if (tried !== undefined && !this.plugin.themeStore.getThemes().some((e) => e.key === tried)) this.ephemeralTheme = undefined;
  }

  /** Zeichnet die gezeigte Notiz, wie sie gerade dasteht. Wer darauf wartet, wartet auf die neueste Zeichnung, auch wenn die eigene überholt wurde. */
  private async draw(): Promise<void> {
    let last = this.newest = this.drawOnce(++this.run);
    for (;;) {
      await last;
      if (last === this.newest) return;
      last = this.newest;
    }
  }

  private async drawOnce(run: number): Promise<void> {
    const { app, settings, themeStore } = this.plugin;
    const { currentFile: file, ephemeralTheme: tryOn } = this;
    const doc = this.deckHost.ownerDocument;
    const clock = this.deckEl.win.performance;
    const overtaken = (): boolean => run !== this.run;
    let next: IsolatedIframe | undefined;
    try {
      const text = file ? await noteText(app, file) : "";
      const { shown } = this;
      if (overtaken() || (shown?.file === file && shown?.text === text && shown?.tryOn === tryOn)) return;
      const started = clock.now();
      // Ein probiertes Theme bestimmt auch, welche Modifier das Deck kennt: es ist das, mit dem gezeichnet wird.
      const allowed = remoteAllowance.allowed(app, file?.path);
      // Gesperrt lädt ohnehin nichts: das Zurückhalten neuer Adressen (Tippfehler-Anfragen) braucht nur ein erlaubtes Deck.
      const loaded = await loadDeck(app, file, { theme: settings.defaultTheme, minFontPx: settings.minFontPx }, { registry: themeStore.getMap(), themeKey: tryOn, plaintext: true, text: allowed ? this.holdNewAddresses(file, text) : text });
      if (overtaken()) return;
      this.persistedTheme = loaded?.frontmatterTheme;
      if (!loaded || loaded.deck.slides.length === 0) { this.showMessage(t(loaded ? "preview.empty" : "preview.hint")); this.settle(file, text, tryOn); return; }
      const { deck, resolveEmbed } = loaded;
      const built = await buildThemedDeck(doc, { deck: { ...deck, directives: { ...deck.directives, theme: this.wantedTheme } }, resolveEmbed }, themeStore.getMap(), settings.customCss, undefined, allowed);
      this.removeMermaidLeftovers();
      if (overtaken()) return;
      const bodyHtml = `<div class="sd-deck-inner">${built.slidesHtml.join("")}</div>`;
      const width = geometryFor(deck.directives.aspect).width;
      next = await createIsolatedDeckIframe(doc, { css: built.css, extraCss: PREVIEW_CHROME_CSS, bodyHtml, width, mount: this.deckHost, ...(built.contentSecurityPolicy === undefined ? {} : { contentSecurityPolicy: built.contentSecurityPolicy }) });
      if (overtaken()) return;

      // Ab hier ohne Warten: der neue Rahmen liegt fertig neben dem alten, der Tausch steht in einem Bild.
      const { scrollTop, scrollLeft } = this.deckEl;
      next.iframe.addClass("sd-deck-iframe");
      next.iframe.style.setProperty("height", `${next.contentDoc.documentElement.scrollHeight}px`);
      next.reveal();
      this.disposeFrame();
      this.previewFrame = next;
      next = undefined;
      this.geoWidth = width;
      this.showMessage("");
      this.showWarnings(built, file, allowed);
      this.fitToWidth();
      const kept = this.frameFile === file;
      this.deckEl.scrollTop = kept ? scrollTop : 0;
      this.deckEl.scrollLeft = kept ? scrollLeft : 0;
      this.frameFile = file;
      this.settle(file, text, tryOn);
      this.live?.cost(clock.now() - started);
    } catch (e) {
      if (overtaken()) return;
      this.showMessage(t("preview.error", String(e)), true);
      this.shown = null;
      this.syncThemeControls();
    } finally { next?.dispose(); }
  }

  /** Die Zeichnung steht. In einer versteckten Fläche hat der Rahmen keine Höhe: dann gilt sie nicht und wird beim Wiederzeigen wiederholt. */
  private settle(file: TFile | null, text: string, tryOn: string | undefined): void {
    this.missed = !this.deckEl.isShown();
    this.shown = file && !this.missed ? { file, text, tryOn } : null;
    this.syncThemeControls();
  }

  /** Ein Satz statt des Decks (Hinweis, leere Notiz, Fehler); leer nimmt den alten weg und lässt das Deck stehen. */
  private showMessage(text: string, error = false): void {
    this.messageEl.empty();
    this.messageEl.toggleClass("sd-error", error);
    if (!text) return;
    this.disposeFrame();
    this.warnEl.empty();
    this.messageEl.setText(text);
  }

  /** Mermaid legt je Diagramm, das es nicht zeichnen kann, sein Fehlerbild in den `body` des Hauptfensters und lässt es dort liegen. Beim Mitlaufen ist ein halb getipptes
   *  Diagramm der Normalfall, und es würden immer mehr. Nur Fehlerbilder: ein Export daneben kann gerade zeichnen. */
  private removeMermaidLeftovers(): void {
    for (const el of Array.from(this.plugin.app.workspace.rootSplit.doc.querySelectorAll("body > div[id^='dsd-mm-']"))) {
      if (el.querySelector("svg[aria-roledescription='error']")) el.remove();
    }
  }

  private showWarnings({ warnings, customCssNotice, themeCssNotice, wantsRemote }: Awaited<ReturnType<typeof buildThemedDeck>>, file: TFile | null, allowed: boolean): void {
    this.warnEl.empty();
    this.remoteButton = undefined;
    if (wantsRemote && file) this.showRemoteRow(file, allowed);
    // Das eigene CSS fehlt in der Vorschau wie im Export (Wache des Kits): eine Zeile mit Zeile und Ziel, solange es fehlt, nicht ein Hinweis je Neuzeichnen.
    if (customCssNotice !== null) {
      const row = this.warnEl.createDiv({ cls: "sd-warn sd-warn-custom-css sd-warn-sev-warn", text: `● ${customCssNotice}` });
      row.setAttribute("title", t("warn.severity.warn"));
    }
    if (themeCssNotice !== null) {
      const row = this.warnEl.createDiv({ cls: "sd-warn sd-warn-theme-css sd-warn-sev-warn", text: `● ${themeCssNotice}` });
      row.setAttribute("title", t("warn.severity.warn"));
    }
    for (const w of warnings) {
      // Ein unbekanntes Theme meldet schon die Zeile der App oben (in der Sprache der Oberfläche); die des Kerns sagte es ein zweites Mal.
      if (w.kind === "theme-unknown" && themeCssNotice !== null) continue;
      // Severity carries a colour, so it needs a second, non-colour channel: the glyphs
      // are three distinct SHAPES (triangle/disc/letter), and the title spells the word.
      // Colour alone would fail WCAG 1.4.1 — the same promise the callouts keep.
      const mark = w.severity === "error" ? "▲" : w.severity === "warn" ? "●" : "ℹ";
      const row = this.warnEl.createDiv({
        cls: `sd-warn sd-warn-${w.kind} sd-warn-sev-${w.severity}`,
        text: `${mark} #${w.slideIndex + 1} — ${w.message}`,
      });
      row.setAttribute("title", t(`warn.severity.${w.severity}`));
      if (w.sourceLine !== undefined) makeActivatable(row, () => this.jumpTo(w.sourceLine!));
    }
  }

  /** Der Satz zu den Netzinhalten des gezeigten Decks, mit dem Knopf, der die Erlaubnis für diese Datei auf diesem Gerät umschaltet. */
  private showRemoteRow(file: TFile, allowed: boolean): void {
    const row = this.warnEl.createDiv({ cls: "sd-warn sd-warn-remote sd-warn-sev-info" });
    row.createSpan({ text: t(allowed ? "remote.allowed" : "remote.blocked") });
    this.remoteButton = row.createEl("button", { cls: "sd-remote-btn", text: t(allowed ? "remote.block" : "remote.allow") });
    this.remoteButton.addEventListener("click", () => void this.setRemote(file, !allowed));
  }

  private async setRemote(file: TFile, allowed: boolean): Promise<void> {
    const written = remoteAllowance.set(this.plugin.app, file.path, allowed);
    if (!written.ok) { new Notice(written.message); return; }
    this.shown = null;
    this.addresses = undefined;
    await this.draw();
    this.remoteButton?.focus(); // die Zeile ist neu gebaut: der Tastaturfokus bleibt am Knopf
  }

  /** Write the effective theme into the note's frontmatter (explicit commit). */
  private async commitTheme(): Promise<void> {
    const tried = this.ephemeralTheme;
    this.dropGoneTryOn();
    if (tried !== this.ephemeralTheme) { await this.redraw(); return; }
    if (!this.currentFile) return;
    const key = this.effectiveTheme;
    try { await setNoteTheme(this.plugin.app, this.currentFile, key); }
    catch (error) { new Notice(t("notice.themeNotSet", errorMessage(error))); return; }
    this.persistedTheme = key;       // optimistic — metadataCache updates async
    this.ephemeralTheme = undefined;
    new Notice(t("notice.themeSet", key));
    this.syncThemeControls();
  }

  private disposeFrame(): void { this.previewFrame?.dispose(); this.previewFrame = undefined; }

  private fitToWidth(): void {
    const frame = this.previewFrame?.iframe;
    // clientWidth zählt den Innenabstand mit: `.sd-deck` hat 16 px auf beiden Seiten.
    if (frame) fitDeckFrame(frame, this.deckHost, this.geoWidth, this.deckEl.clientWidth - 32);
  }

  private jumpTo(line: number): void {
    if (!this.currentFile) return;
    const path = this.currentFile.path;
    const leaf = this.plugin.app.workspace.getLeavesOfType("markdown").find((l) => l.view instanceof MarkdownView && l.view.file?.path === path);
    if (leaf && leaf.view instanceof MarkdownView) {
      void this.plugin.app.workspace.revealLeaf(leaf);
      leaf.view.editor.setCursor({ line, ch: 0 });
      leaf.view.editor.scrollIntoView({ from: { line, ch: 0 }, to: { line, ch: 0 } }, true);
    } else {
      void openNote(this.plugin.app, path);
    }
  }
}
