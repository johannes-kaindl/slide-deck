// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/settings.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { App, Notice, PluginSettingTab, Setting, type SettingDefinitionItem, type SettingDefinitionRender } from "obsidian";
import { adoptProfileSettingName, applyAdoptProfileSetting, canAdoptProfile, type AdoptProfileOptions } from "../../../kit-obsidian/adopt-profile";
import type { SlideDeckApp } from "./app";
import { t, getLang } from "../strings";
import { revealFolder } from "./theme-source";
import { isObsidianThemeKey } from "./theme-registry";
import { writeThemeFile } from "../../../kit-obsidian/theme-scan";
import { THEME_ALIASES } from "../../../deck-core/pure/presets";
import { renderThinkingTestRow } from "./ai-settings-ui";
import { deckResultOf } from "./llm-client";
import { DEFAULT_REQUEST_SETTINGS, type RequestSettings } from "../../../kit/sampling-profiles";
import { loadRequestSettings } from "../core/llm/request-params";
import { reasoningHappened } from "../../../kit/reasoning";
import { folderHideSettingDefinition } from "../../../kit-obsidian/folder-hide";
import { systemPromptSettingDefinition } from "../../../kit-obsidian/system-prompt-setting";
import { statusBarEnabled, statusBarSettingDefinition } from "../../../kit-obsidian/status-bar-item";
import { clampPromptHistoryKeep, promptHistorySettingDefinitions } from "../../../kit-obsidian/prompt-history";
import { missingPromptPlaceholders } from "../../../kit/prompt-override";
import { installSettingsOverviewRefresh, settingsOverviewDefinitions, type SettingsArea } from "../../../kit-obsidian/settings-overview";
import { exportThemeSettingStrings } from "../../../kit-obsidian/theme-export";
import { themeSettingDefinitions } from "../../../kit-obsidian/theme-settings";
import { writeClipboard } from "../../../kit/clipboard";
import { parseNumberControl } from "../../../kit/num";
import { mergeSettings } from "../../../kit/settings";
import type { EndpointConfig } from "../../../kit/endpoint_config";
import type { EndpointChoice } from "../../../kit/endpoint-source";
import { defaultLlmEndpoints, loadLlmSettings } from "../../../kit/llm-settings";
import { settingBodyHost, refreshSettingsTab } from "../../../kit-obsidian/settings_walker";
import { IMAGE_FUNCTIONS, DEFAULT_SUFFIXES, type ImageFunction } from "../core/image/functions";
import { makeActivatable } from "../../../kit-obsidian/activatable";

export interface SlideDeckSettings {
  defaultTheme: string;
  minFontPx: number;
  imageScale: number;
  customCss: string;
  exportFolder: string;
  themesFolder: string;
  hideThemesFolder: boolean;
  /** Ordered fallback chain; the first reachable one wins. Each row carries its own API key
   *  so local and hosted providers can live in ONE list. */
  llmEndpoints: EndpointConfig[];
  /** Wahl gegenueber dem LLM Endpoint Manager (Endpunkt + Modell). Leer = automatisch. Nur
   *  relevant, solange der Manager installiert ist; sonst gilt `llmEndpoints` (das Modell steht je Zeile). */
  choice: EndpointChoice;
  /** Altfeld (globales Modell, bis Welle 17): wird nicht mehr gelesen. `loadSettingsWithReport` zieht den
   *  Wert einmal in die Zeilen ohne Modell und entfernt den Schluessel. */
  llmModel?: string;
  /** Plugin-Budget (`max_tokens`): geht als Budget in den Request-Bau, die Familien-Reserve kann es anheben. */
  llmMaxTokens: number;
  /** Eigener Systemprompt der Deck-Erzeugung; `""` = ausgeliefert. Platzhalter `{{contract}}` und `{{slides}}`. */
  systemPrompt: string;
  /** Anfrage-Einstellungen (Sampling-Profil, Modus `creative`): Denkstufe und Ueberschreibungen je
   *  Familie. Ersetzt die Altfelder `llmTemperature`/`llmSuppressThinking` (migriert in `llm/request-params.ts`). */
  request: RequestSettings;
  /** Per-Funktion editierter Baustein — ueberschreibt DEFAULT_SUFFIXES aus image/functions.ts.
   *  Leer bis Task 10 eine Bedienoberflaeche dafuer baut. */
  imageSuffixes: Partial<Record<ImageFunction, string>>;
  /** Aufbau der Einstellungsseite (Kit `settings-overview`); ein gemeinsamer Wert des Settings Assistant geht vor. */
  settingsLayout: string;
  /** Eintrag in der Statusleiste, solange ein Lauf ohne offenes Fenster läuft oder sein Ergebnis wartet. */
  showStatusBar: boolean;
  /** Auftrags-Verlauf: Ordner (leer = Vorgabe) und Aufbewahrung (0 = aus). */
  historyFolder: string;
  historyKeep: number;
}
export const DEFAULT_SETTINGS: SlideDeckSettings = {
  defaultTheme: "kami", minFontPx: 24, imageScale: 2, customCss: "",
  exportFolder: "Slide-Deck-Export", themesFolder: "Slide-Deck-Themes", hideThemesFolder: true,
  llmEndpoints: defaultLlmEndpoints(), choice: {}, llmMaxTokens: 8192, systemPrompt: "", showStatusBar: true, historyFolder: "", historyKeep: 50, request: structuredClone(DEFAULT_REQUEST_SETTINGS),
  imageSuffixes: {},
  settingsLayout: "jump",
};

/** Merge persisted data over defaults, then migrate `llmEndpoints`: pre-0.7 data.json files
 *  carry a bare `string[]`, current ones an `EndpointConfig[]` — mergeSettings is a shallow,
 *  type-blind merge, so the migration has to run as a second pass right after it. Single
 *  extracted entry point so main.ts and tests share the exact same load path. */
export function loadSettings(raw: unknown): SlideDeckSettings {
  return loadSettingsWithReport(raw).settings;
}

/** Like `loadSettings`, plus what the caller has to tell the user: request values that were invalid
 *  (`dropped`) and a legacy temperature that became an override (`legacyTemperature`), and whether
 *  legacy fields were present at all (`migrated` → save once so the old fields are gone and the
 *  notice cannot repeat). */
export function loadSettingsWithReport(raw: unknown): { settings: SlideDeckSettings; dropped: string[]; legacyTemperature: number | null; migrated: boolean } {
  const merged = mergeSettings(DEFAULT_SETTINGS, raw);
  // LLM-Block (Liste, Wahl, Anfrage) über den Kit-Lader mit den gespeicherten Namen dieses Plugins. Das Altfeld `llmModel` (globales Modell, bis Welle 17) geht einmal in
  // die Zeilen ohne Modell und fällt danach weg; ein zweiter Lauf ändert nichts, eine vom Nutzer geleerte Zeile bleibt leer.
  const llmRead = loadLlmSettings(raw, { endpoints: "llmEndpoints", legacyModel: "llmModel" });
  const { llm } = llmRead;
  const { request, dropped: requestDropped, legacyTemperature } = loadRequestSettings(raw);
  // Verworfene Einträge der Endpunkt-Liste mitmelden (nie still verlieren); die Befunde zur Anfrage kommen aus ihrem eigenen Lader.
  const dropped = [...llmRead.dropped.filter((d) => d === "llmEndpoints"), ...requestDropped];
  const legacy = merged as unknown as Record<string, unknown>;
  const migrated = "llmSuppressThinking" in legacy || "llmTemperature" in legacy || "llmModel" in legacy;
  delete legacy.llmSuppressThinking;
  delete legacy.llmTemperature;
  delete legacy.llmModel;
  const settings = { ...merged, llmEndpoints: llm.endpoints, choice: llm.choice, request, systemPrompt: typeof merged.systemPrompt === "string" ? merged.systemPrompt : "",
    showStatusBar: statusBarEnabled(merged.showStatusBar), historyFolder: typeof merged.historyFolder === "string" ? merged.historyFolder : "", historyKeep: clampPromptHistoryKeep(merged.historyKeep),
    defaultTheme: typeof merged.defaultTheme === "string" && merged.defaultTheme.trim() !== "" ? merged.defaultTheme : DEFAULT_SETTINGS.defaultTheme };
  return { settings, dropped, legacyTemperature, migrated };
}

/** Migrate a persisted 0.4.x `defaultTheme` (e.g. "default"/"dark") to its Nordstern successor
 *  via THEME_ALIASES. Pure — call once right after settings are loaded, before anything reads
 *  `settings.defaultTheme`. Unknown/canonical keys pass through untouched. */
export function migrateLegacyThemeKeys(s: SlideDeckSettings): SlideDeckSettings {
  const alias = THEME_ALIASES[s.defaultTheme];
  return alias ? { ...s, defaultTheme: alias } : s;
}

/** Declarative settings tab: the host draws from getSettingDefinitions(), which is the kit overview over the areas of `areas()`. Plain controls bind via key ↔ get/setControlValue; the pieces that need bespoke UI
 *  (the theme-key chip list, the export dropdown+button, the connection, the suffix rows) use render. The themes folder and the custom CSS are the rows of the kit (`themeSettingDefinitions`). */
export class SlideDeckSettingTab extends PluginSettingTab {
  private uninstallOverview: () => void = () => {};
  /** Ob der zuletzt gemeldete Endpunkt Claude war: `onSourceResolved` zeichnet nur bei einem Wechsel neu. */
  private lastClaude = false;

  constructor(app: App, private plugin: SlideDeckApp) {
    super(app, plugin.plugin);
    // The list of rows (theme dropdown and chips, the thinking test row) depends on state outside the tab: the theme folder watcher
    // and the endpoint family. With an owner the kit re-reads the definitions whenever the tab is shown again; the hook ends with the plugin.
    this.uninstallOverview = installSettingsOverviewRefresh(this, () => this.areas(), plugin.plugin);
  }

  private get lang(): "en" | "de" { return getLang() === "de" ? "de" : "en"; }

  /** Themes folder and custom CSS: the rows of the kit, the same in every export plugin. The folder shows the shared value of the Settings Assistant when there is one (the own setting stays untouched); the CSS check
   *  of the kit warns under the field. No theme row: the default theme of a deck is one of the deck-core themes (own dropdown, "Default theme"), not an Obsidian theme. */
  private themeRows(): { folder?: SettingDefinitionRender; css?: SettingDefinitionRender } {
    const s = this.plugin.settings;
    const kit = exportThemeSettingStrings(this.lang);
    const rows = themeSettingDefinitions({
      app: this.app, store: this.plugin.themeSource,
      folder: {
        value: () => s.themesFolder,
        // Empty falls back to the default folder, as before (the field stays as typed until the tab is drawn again).
        onChange: async (value) => { s.themesFolder = value.trim() || DEFAULT_SETTINGS.themesFolder; await this.plugin.saveSettings(); },
      },
      customCss: { value: () => s.customCss, onChange: async (value) => { s.customCss = value; await this.plugin.saveSettings(); } },
      // The kit re-reads its own store after a change of the folder; the decks' themes are re-scanned with it.
      onThemesChanged: () => { void this.plugin.refreshThemes(); },
      strings: { ...kit, cssDesc: `${kit.cssDesc ?? ""} ${t("settings.customCss.desc")}`.trim() },
    });
    const [folder, css] = rows;
    return { folder, css };
  }

  /** The areas of the page (kit `settingsOverviewDefinitions`): the deck's own areas first, then Storage, Appearance, Connection. Called fresh on every draw. */
  private areas(): SettingsArea[] {
    // Auf Claude gibt es kein "aus" (das Kit sendet dort den niedrigsten Aufwand), ein Denktext im Ergebnis ist kein Fehler des
    // Servers: die Frage des Tests ("denkt es trotz aus?") hat dort keinen Gegenstand. Vor der ersten Aufloesung ist die Familie
    // neutral (null): die Zeile steht dann da, und `onSourceResolved` nimmt sie nach der Aufloesung zurueck.
    const claude = this.plugin.llm.source().family === "claude";
    const themes = this.plugin.themeStore.getThemes();
    const themeOptions = Object.fromEntries(themes.map((e) => [e.key, e.label ?? e.key]));
    const { folder, css } = this.themeRows();
    return [
      { kind: "fach", name: t("settings.heading"), desc: t("settings.area.deckDesc"), items: [
        { name: t("settings.minFont.name"), desc: t("settings.minFont.desc"),
          control: { type: "number", key: "minFontPx", min: 1, defaultValue: DEFAULT_SETTINGS.minFontPx } },
        { name: t("settings.imageScale.name"), desc: t("settings.imageScale.desc"),
          control: { type: "number", key: "imageScale", min: 1, step: "any", defaultValue: DEFAULT_SETTINGS.imageScale } },
      ] },
      { kind: "fach", name: t("settings.imageFunctions.heading"), desc: t("settings.area.imageFunctionsDesc"),
        items: IMAGE_FUNCTIONS.map((fn) => ({
          name: t(`image.fn.${fn}.name`),
          desc: t(`image.fn.${fn}.desc`),
          render: (setting: Setting) => this.renderSuffixRow(setting, fn),
        })) },
      { kind: "storage", items: [
        { name: t("settings.exportFolder.name"), desc: t("settings.exportFolder.desc"),
          control: { type: "folder", key: "exportFolder", placeholder: DEFAULT_SETTINGS.exportFolder, includeRoot: true } },
        // Vorgabe „ausblenden“ bleibt (Kit-Zeile D6): the folder is managed by the plugin, nobody edits it by hand.
        folderHideSettingDefinition({
          key: "hideThemesFolder", defaultValue: DEFAULT_SETTINGS.hideThemesFolder,
          folder: this.lang === "de" ? "Themen-Ordner" : "themes folder", path: this.plugin.themesFolder, lang: this.lang,
        }),
        ...promptHistorySettingDefinitions({
          app: this.app, lang: this.lang, configDir: this.app.vault.configDir, defaultFolder: "Slide Deck/History",
          folder: () => this.plugin.settings.historyFolder, keep: () => this.plugin.settings.historyKeep,
          onChange: async (key, value) => {
            if (key === "folder") this.plugin.settings.historyFolder = String(value); else this.plugin.settings.historyKeep = clampPromptHistoryKeep(Number(value));
            await this.plugin.saveSettings();
          },
        }),
      ] },
      { kind: "appearance", items: [
        { name: t("settings.theme.name"), desc: t("settings.theme.desc"),
          control: { type: "dropdown", key: "defaultTheme", options: themeOptions } },
        statusBarSettingDefinition({
          value: () => this.plugin.settings.showStatusBar,
          strings: { lang: this.lang },
          onChange: async (value) => {
            this.plugin.settings.showStatusBar = value;
            this.plugin.desk.panelHost.setStatusBarVisible(value);
            await this.plugin.saveSettings();
          },
        }),
        { name: t("settings.availableThemes.name"), desc: t("settings.availableThemes.desc"),
          render: (setting) => this.renderThemeChips(setting) },
        ...(folder ? [folder] : []),
        { name: t("settings.openFolder.name"), desc: t("settings.openFolder.desc"),
          render: (setting) => {
            setting.addButton((b) => b.setButtonText(t("settings.openFolder.button"))
              .onClick(() => revealFolder(this.app, this.plugin.themesFolder)));
          } },
        { name: t("settings.exportTheme.name"), desc: t("settings.exportTheme.desc"),
          render: (setting) => this.renderExportTheme(setting) },
        ...(css ? [css] : []),
      ] },
      { kind: "connection", items: [
        // Quelle, Liste und Anfrage-Abschnitt zeichnet die Kit-Verbindung in einem Zug.
        { name: "", render: (setting) => this.renderConnection(setting) },
        { name: t("deck.settings.maxTokens.name"), desc: t("deck.settings.maxTokens.desc"),
          control: { type: "number", key: "llmMaxTokens", min: 256, defaultValue: DEFAULT_SETTINGS.llmMaxTokens } },
        { name: adoptProfileSettingName(this.lang),
          visible: () => canAdoptProfile(this.adoptOptions()),
          render: (setting: Setting) => { applyAdoptProfileSetting(setting, this.adoptOptions()); } },
        systemPromptSettingDefinition({
          value: this.plugin.settings.systemPrompt, shipped: this.plugin.shippedSystemPrompt(), placeholders: ["contract", "slides"],
          onChange: async (value) => { this.plugin.settings.systemPrompt = value; await this.plugin.saveSettings(); },
          warnings: (effective) => missingPromptPlaceholders(effective, ["contract"]).length > 0 ? [t("settings.systemPrompt.noContract")] : [],
          strings: { lang: this.lang },
        }),
        ...(claude ? [] : [{ name: t("deck.settings.thinkingTest.name"), desc: t("deck.settings.thinkingTest.desc"),
          render: (setting: Setting) => this.renderThinkingTest(setting) }]),
      ] },
    ];
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return settingsOverviewDefinitions({ help: { repo: "slide-deck" }, areas: this.areas(), lang: this.lang, layout: {
      tab: this,
      value: () => this.plugin.settings.settingsLayout,
      onChange: async (value) => {
        const before = this.plugin.settings.settingsLayout;
        this.plugin.settings.settingsLayout = value;
        try { await this.plugin.saveSettings(); } catch (e) { this.plugin.settings.settingsLayout = before; throw e; }
      },
    } });
  }

  /** The connection draws source, endpoint list and the "Request" section. It empties its container on
   *  every redraw, so it gets a container of its own — never the host shared with other rows. */
  /** „Ins Modellprofil übernehmen“: die Antwortlänge, sobald sie von der Vorgabe abweicht. */
  private adoptOptions(): AdoptProfileOptions {
    return {
      app: this.app,
      lang: this.lang,
      models: () => {
        const sent = this.plugin.llm.thinkingContext().model ?? "";
        return sent === "" ? [] : [this.plugin.llm.source().model, sent];
      },
      values: () => (this.plugin.settings.llmMaxTokens === DEFAULT_SETTINGS.llmMaxTokens ? {} : { maxTokens: this.plugin.settings.llmMaxTokens }),
    };
  }

  private renderConnection(setting: Setting): void {
    const host = settingBodyHost(setting);
    this.plugin.llm.renderSettings(host.createDiv({ cls: "sd-connection" }), { lang: getLang() });
  }

  private renderThinkingTest(setting: Setting): void {
    renderThinkingTestRow(settingBodyHost(setting), {
      getModel: async () => (await this.plugin.llm.resolve()).model,
      testSuppress: (model) => this.runSuppressTest(model),
    });
  }

  /** One real, minimal call with thinking off: did the model think anyway? This is the only place
   *  that replaces a name guess with evidence. Built through `buildDeckParams` like every other request. */
  private async runSuppressTest(model: string): Promise<{ thought: boolean }> {
    const r = deckResultOf(await this.plugin.llm.complete(
      { messages: [{ role: "user", content: "Reply with the single word: ok" }] },
      { model, thinking: "off", overrides: { temperature: 0, max_tokens: 32 } },
    ));
    return { thought: reasoningHappened(r.content, r.reasoning) };
  }

  /** Obsidian calls this when the tab closes. Clearing the model cache is a REQUIREMENT, not
   *  housekeeping: it holds promises and deliberately survives tab rebuilds, so without this a
   *  server that was down when first probed stays "not reachable" for the rest of the session —
   *  starting LM Studio and reopening the settings would change nothing. */
  hide(): void {
    this.plugin.llm.hideSettings();
    // Der Haken zum Neulesen beim Oeffnen bleibt hier stehen: er endet mit dem Plugin.
    super.hide();
  }

  /** Baut die Huelle um `setControlValue` ab (Plugin `onunload`). */
  dispose(): void { this.uninstallOverview(); }

  /** Die Verbindung hat aufgeloest (Endpunkt oder Modell geaendert): die Zeile "Thinking test" haengt an der Familie und folgt ihr.
   *  Das Kit zeichnet im offenen Tab nur seinen eigenen Behaelter neu; ohne diesen Haken bliebe die Zeile bis zum naechsten Oeffnen stehen.
   *  Nur bei einem Wechsel neu zeichnen: jede Aufloesung ruft diesen Haken, und das Neuzeichnen loest selbst auf (Kreis). */
  onSourceResolved(): void {
    const claude = this.plugin.llm.source().family === "claude";
    if (claude === this.lastClaude) return;
    this.lastClaude = claude;
    refreshSettingsTab(this);
  }

  /** Read the current value for a bound control key. Called on every render. */
  getControlValue(key: string): unknown {
    const s = this.plugin.settings;
    switch (key) {
      // Coerce an unknown persisted default to "kami" so the dropdown shows a valid option.
      case "defaultTheme": {
        const map = this.plugin.themeStore.getMap();
        if (map.has(s.defaultTheme)) return s.defaultTheme;
        const alias = THEME_ALIASES[s.defaultTheme];
        return alias && map.has(alias) ? alias : "kami";
      }
      case "minFontPx": return s.minFontPx;
      case "imageScale": return s.imageScale;
      case "exportFolder": return s.exportFolder;
      case "hideThemesFolder": return s.hideThemesFolder;
      case "llmMaxTokens": return s.llmMaxTokens;
      default: return undefined;
    }
  }

  /** Persist a changed control value (+ run the key's side effects), then save. */
  async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    switch (key) {
      case "defaultTheme": s.defaultTheme = String(value); break;
      case "minFontPx": { const n = parseNumberControl(String(value), { min: 1 }); if (n !== null) s.minFontPx = n; break; }
      case "imageScale": { const n = parseNumberControl(String(value), { min: 1 }); if (n !== null) s.imageScale = n; break; }
      case "exportFolder": s.exportFolder = String(value).trim() || DEFAULT_SETTINGS.exportFolder; break;
      case "llmMaxTokens": { const n = parseNumberControl(String(value), { min: 256, integer: true }); if (n !== null) s.llmMaxTokens = n; break; }
      // `saveSettings` zieht das Ausblenden des Ordners nach.
      case "hideThemesFolder": s.hideThemesFolder = Boolean(value); break;
      default: return;
    }
    await this.plugin.saveSettings();
  }

  /** Available-themes reference — the live list of valid frontmatter `theme:` values. */
  private renderThemeChips(setting: Setting): void {
    const chips = setting.controlEl.createDiv({ cls: "sd-theme-chips" });
    for (const e of this.plugin.themeStore.getThemes()) {
      const tag = e.source === "user" ? t("settings.userTag") : t("settings.builtinTag");
      const label = /\s/.test(e.key) ? `"${e.key}"` : e.key;
      const chip = chips.createSpan({ cls: "sd-theme-chip", text: `${label} (${tag})` });
      makeActivatable(chip, () => void writeClipboard(e.key));
    }
  }

  /** Export any theme as an editable `.css` starting point (dropdown picks which). */
  private renderExportTheme(setting: Setting): void {
    // Obsidian-Themes haben keine Datei des Decks, die sich als Vorlage exportieren liesse.
    const themes = this.plugin.themeStore.getThemes().filter((e) => e.source === "user" || !isObsidianThemeKey(e.key));
    let exportPick = themes[0]?.key ?? "default";
    setting.addDropdown((c) => { for (const e of themes) c.addOption(e.key, e.label ?? e.key); c.setValue(exportPick).onChange((v) => { exportPick = v; }); });
    setting.addButton((b) => b.setButtonText(t("settings.exportTheme.button")).onClick(async () => {
      const entry = this.plugin.themeStore.resolve(exportPick);
      const header = `/* slide-deck theme: ${entry.key} — edit the --sd-* tokens below.\n   The frontmatter "theme:" value is this file's name without ".css". */\n`;
      const path = await writeThemeFile(this.app, this.plugin.themesFolder, entry.key, entry.themeCss, header);
      new Notice(t("notice.themeExported", path));
      await this.plugin.refreshThemes();
      refreshSettingsTab(this); // a new theme file may have appeared → re-render definitions (dropdown + chips)
    }));
  }

  /** Eine Zeile pro Bildfunktion. Mutation bei `blur`, NICHT bei `onChange` — sonst
   *  persistiert jeder Tastendruck. Der Reset erscheint nur, wenn etwas zu resetten ist —
   *  und das muss sich live aktualisieren, wenn der Nutzer beim `blur` erst einen eigenen
   *  Wert einträgt. Neu gezeichnet wird aber NUR, wenn sich die Sichtbarkeit des Knopfes
   *  tatsächlich ändert (Eintrag entsteht/verschwindet) — ein Tab, der bei jedem `blur`
   *  neu aufbaut, springt und kann den Fokus wegnehmen, auch wenn sich nichts geändert hat. */
  private renderSuffixRow(setting: Setting, fn: ImageFunction): void {
    const aktuell = this.plugin.settings.imageSuffixes[fn] ?? "";
    setting.addText((text) => {
      text.setPlaceholder(DEFAULT_SUFFIXES[fn]).setValue(aktuell);
      text.inputEl.addEventListener("blur", () => {
        const hatteEintrag = fn in this.plugin.settings.imageSuffixes;
        const wert = text.getValue().trim();
        if (wert === "" || wert === DEFAULT_SUFFIXES[fn]) delete this.plugin.settings.imageSuffixes[fn];
        else this.plugin.settings.imageSuffixes[fn] = wert;
        void this.plugin.saveSettings();
        const hatEintrag = fn in this.plugin.settings.imageSuffixes;
        if (hatteEintrag !== hatEintrag) refreshSettingsTab(this);
      });
    });
    if (aktuell !== "") {
      setting.addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip(t("settings.imageFunctions.reset"))
        .onClick(() => {
          delete this.plugin.settings.imageSuffixes[fn];
          void this.plugin.saveSettings();
          refreshSettingsTab(this);
        }));
    }
  }

}
