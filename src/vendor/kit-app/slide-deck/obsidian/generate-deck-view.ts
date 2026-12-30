// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/generate-deck-view.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Tab „Erzeugen“ im Hub: das Auftrags-Fenster des Kits. Hier steht nur, was fachlich zum Deck gehört (Folienzahl, Theme, Hinweise zur Quelle, Vorschau der Folien); Lauf und Schreiben liegen im Halter (`./desk`).
import type { TFile } from "obsidian";
import { buildPromptPanel, type PromptPanel, type PromptPanelSlots } from "../../../kit-obsidian/prompt-panel";
import { fetchEndpointContext } from "../../../kit-obsidian/backend-probe";
import type { HubPanel } from "../../../kit-obsidian/hub";
import type { EndpointConfig } from "../../../kit/endpoint_config";
import type { ModelContext } from "../../../kit/model-context";
import { contextOverflow, estimateTokens } from "../../../kit/model-context";
import { machineReadText } from "../../../kit/machine-read";
import { createIsolatedDeckIframe, type IsolatedIframe } from "../../../deck-core/dom/iframe-host";
import { PREVIEW_CHROME_CSS } from "../../../deck-core/dom/chrome-css";
import { geometryFor } from "../../../deck-core/pure/geometry";
import { frontmatterRange } from "../../../deck-core/pure/llm/deck-sanitize";
import { stripNoteFrontmatter } from "../../../deck-core/pure/llm/deck-prompt";
import { effectiveContext } from "../core/llm/model-info";
import { t } from "../strings";
import { loadDeck } from "./adapter";
import { noteTarget, type DeckRound, type DeckSession } from "./desk";
import { buildThemedDeck } from "./export";
import { fitDeckFrame } from "./fit-frame";
import type { SlideDeckApp } from "./app";
import type { HubTabId } from "./hub-view";

/** A note "looks like a deck" if it has frontmatter with a theme: line and a body --- separator. */
function looksLikeDeck(md: string): boolean {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const range = frontmatterRange(lines);
  if (!range) return false;
  const hasTheme = lines.slice(1, range.end).some((l) => /^theme:\s/.test(l));
  const hasSep = lines.slice(range.end + 1).some((l) => l.trim() === "---");
  return hasTheme && hasSep;
}

export class GeneratePanel implements HubPanel<HubTabId> {
  readonly id: HubTabId = "generate";
  get label(): string { return t("hub.tab.generate"); }
  readonly icon = "wand-2";

  private frame: PromptPanel | null = null;
  private preview?: IsolatedIframe;
  private previewSize?: ResizeObserver;
  private drawn = 0;
  /** Die Kontextgrenze je (Endpunkt, Modell, Anbieter); ein unbekanntes Ergebnis (`null`) bleibt nicht liegen. */
  private contextCache = new Map<string, Promise<ModelContext | null>>();

  constructor(private plugin: SlideDeckApp) {}

  mount(container: HTMLElement): void {
    container.addClass("sd-gen-view");
    this.offerActive();
    this.frame = buildPromptPanel<DeckRound, DeckSession>(container, this.plugin.desk.panelHost, this.plugin.desk.panelDeps(), this.slots());
  }

  /** Ein inzwischen eingerichteter Endpunkt soll ohne Neuöffnen greifen. */
  onShow(): void {
    this.contextCache.clear();
    this.offerActive();
    this.plugin.desk.panelHost.clearNoEndpoint();
    this.frame?.reloadModels();
    this.frame?.refreshAccept();
  }

  onFileOpen(): void {
    this.offerActive();
    this.frame?.refreshControls();
    this.frame?.refreshAccept();
  }

  /** Station 8: bei offenen Runden die Rückfrage des Rahmens; ein laufender Lauf läuft weiter. */
  async requestClose(): Promise<void> { await this.frame?.requestClose(); }

  destroy(): void {
    this.frame?.destroy();
    this.frame = null;
    this.disposePreview();
  }

  private offerActive(): void {
    const target = noteTarget(this.plugin.app.workspace.getActiveFile());
    // Die Seitenleiste selbst ist kein „keine Notiz“: ohne aktive Datei bleibt das Ziel stehen.
    if (target.kind !== "new") this.plugin.desk.panelHost.offer(target);
  }

  private disposePreview(): void {
    this.drawn++;
    this.previewSize?.disconnect();
    this.previewSize = undefined;
    this.preview?.dispose();
    this.preview = undefined;
  }

  private slots(): PromptPanelSlots<DeckRound, DeckSession> {
    const desk = this.plugin.desk;
    return {
      instructionOptional: true,
      renderControls: (host) => { this.renderControls(host); },
      renderPreview: (host, round, _text, ctx) => this.renderPreview(host, round, () => ctx.current()),
      renderChanges: (host, round) => {
        if (round?.incomplete) host.createDiv({ cls: "sd-gen-hint", text: t("deck.result.incomplete") });
        if (round && round.sanitized.length > 0) host.createDiv({ cls: "sd-gen-hint", text: t("deck.notice.sanitized", round.sanitized.join(", ")) });
      },
      roundLabel: (r) => r.instruction.trim() || t("deck.round.first"),
      roundMeta: (r) => r.theme,
      roundText: (r) => r.markdown,
      quality: () => ({ measured: false, text: "" }),
      sendLabel: (s) => (s.rounds.rounds.length === 0 ? t("deck.modal.generate") : undefined),
      acceptWays: (s) => desk.ways(s),
      dispose: () => { this.disposePreview(); },
    };
  }

  /** Station 3: Folienzahl, Theme und was an der Quelle auffällt. */
  private renderControls(host: HTMLElement): void {
    const desk = this.plugin.desk;
    const countRow = host.createDiv({ cls: "sd-gen-row" });
    countRow.createEl("label", { text: t("deck.modal.slideCount") });
    const count = countRow.createEl("select");
    count.createEl("option", { value: "auto", text: t("deck.modal.auto") });
    for (const n of [3, 5, 6, 8, 10, 12]) count.createEl("option", { value: String(n), text: String(n) });
    count.value = String(desk.slideTarget);

    const themeRow = host.createDiv({ cls: "sd-gen-row" });
    themeRow.createEl("label", { text: t("deck.modal.theme") });
    const theme = themeRow.createEl("select");
    for (const e of this.plugin.themeStore.getThemes()) theme.createEl("option", { value: e.key, text: e.label ?? e.key });
    // Resolve through the theme store — a legacy/alias/unknown default still has to land on a real <option>. Ungewählt bleibt `desk.theme` leer und folgt der Einstellung.
    theme.value = this.plugin.themeStore.resolve(desk.theme || this.plugin.settings.defaultTheme).key;
    theme.addEventListener("change", () => { desk.theme = theme.value; });

    const deckHint = host.createDiv({ cls: "sd-gen-hint" });
    const warn = host.createDiv({ cls: "sd-gen-hint" });
    const session = desk.panelHost.session();
    const source = session.target.kind === "file" ? this.plugin.app.vault.getFileByPath(session.target.path) : null;
    const check = (): void => { if (source) void this.checkSource(source, deckHint, warn); };
    count.addEventListener("change", () => { desk.slideTarget = count.value === "auto" ? "auto" : Number(count.value); check(); });
    check();
  }

  private contextOf(endpoint: EndpointConfig, model: string, provider: "anthropic" | undefined): Promise<ModelContext | null> {
    const key = `${endpoint.url}\n${model}\n${provider ?? ""}`;
    const hit = this.contextCache.get(key);
    if (hit) return hit;
    const fresh = fetchEndpointContext(endpoint.url, model, endpoint.apiKey, { provider, allowInsecureHttp: endpoint.allowInsecureHttp });
    this.contextCache.set(key, fresh);
    void fresh.then((ctx) => { if (ctx === null && this.contextCache.get(key) === fresh) this.contextCache.delete(key); });
    return fresh;
  }

  /** Deck-lookalike hint + context-length warning (needs a vault read + optional model probe). */
  private async checkSource(file: TFile, deckHint: HTMLElement, warn: HTMLElement): Promise<void> {
    const raw = await this.plugin.app.vault.read(file);
    deckHint.setText(looksLikeDeck(raw) ? t("deck.modal.sourceIsDeck") : "");
    const source = await this.plugin.llm.resolve();
    if (!source.config) return;
    const body = stripNoteFrontmatter(machineReadText(raw));
    // Claude beantwortet die Grenze über die Models-API: der Aufrufer kennt den Transport des aufgelösten Eintrags, die Kit-Hülle rät ihn nicht.
    const provider = this.plugin.llm.source().transport === "anthropic" ? ("anthropic" as const) : undefined;
    const ctx = await this.contextOf(source.config, this.plugin.llm.modelInUse(), provider);
    const limit = effectiveContext(ctx) ?? undefined;
    // Gemessen wird, was wirklich gesendet wird: die Zeichen aller Nachrichten; `max_tokens` zählt als Reserve. Bei unbekannter Grenze gibt es keine Warnung.
    const sentChars = this.plugin.deckMessages(body, this.plugin.desk.slideTarget, this.plugin.desk.panelHost.live().draft).reduce((n, m) => n + m.content.length, 0);
    const inputTokens = estimateTokens(sentChars, "cautious");
    warn.setText(contextOverflow(inputTokens, limit, this.plugin.settings.llmMaxTokens) !== null ? t("deck.modal.contextWarn", inputTokens, limit != null ? String(limit) : "?") : "");
  }

  /** Station 5: die Folien der aktiven Runde, gebaut wie in der Vorschau und im Export. */
  private async renderPreview(host: HTMLElement, round: DeckRound | null, current: () => boolean): Promise<void> {
    this.disposePreview();
    host.empty();
    if (!round) return;
    const ticket = this.drawn;
    const stale = (): boolean => !current() || ticket !== this.drawn;
    const { app, settings, themeStore } = this.plugin;
    const file = app.vault.getFileByPath(round.sourcePath);
    if (!file) return;
    try {
      const loaded = await loadDeck(app, file, { theme: settings.defaultTheme, minFontPx: settings.minFontPx }, { registry: themeStore.getMap(), themeKey: round.theme, plaintext: true, text: round.markdown });
      if (!loaded || stale()) return;
      const doc = host.ownerDocument;
      // Ohne Erlaubnis gebaut, auch wo die Quellnotiz sie hat: Ein erzeugtes Deck ist Text des Modells.
      const built = await buildThemedDeck(doc, { deck: { ...loaded.deck, directives: { ...loaded.deck.directives, theme: round.theme } }, resolveEmbed: loaded.resolveEmbed }, themeStore.getMap(), settings.customCss);
      if (stale()) return;
      for (const notice of [built.customCssNotice, built.themeCssNotice, built.wantsRemote ? t("remote.blocked") : null]) if (notice !== null) host.createDiv({ cls: "sd-gen-hint", text: notice });
      const deckEl = host.createDiv({ cls: "sd-gen-preview" });
      const frameHost = deckEl.createDiv({ cls: "sd-deck-host" });
      const width = geometryFor(loaded.deck.directives.aspect).width;
      const next = await createIsolatedDeckIframe(doc, { css: built.css, extraCss: PREVIEW_CHROME_CSS, bodyHtml: `<div class="sd-deck-inner">${built.slidesHtml.join("")}</div>`, width, mount: frameHost, ...(built.contentSecurityPolicy === undefined ? {} : { contentSecurityPolicy: built.contentSecurityPolicy }) });
      if (stale()) { next.dispose(); return; }
      next.iframe.addClass("sd-deck-iframe");
      next.reveal();
      this.preview = next;
      const fit = (): void => {
        next.iframe.style.setProperty("height", `${next.contentDoc.documentElement.scrollHeight}px`);
        fitDeckFrame(next.iframe, frameHost, width, deckEl.clientWidth);
      };
      fit();
      // Ein Lauf kann bei verstecktem Tab enden: beim Wiederzeigen hat die Fläche erst dann eine Größe.
      this.previewSize = new ResizeObserver(fit);
      this.previewSize.observe(deckEl);
    } catch (e) {
      if (!stale()) host.createDiv({ cls: "sd-error", text: t("preview.error", String(e)) });
    }
  }
}
