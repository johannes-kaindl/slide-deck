// vendored from obsidian-kit@0.144.0, src/apps/slide-deck/index.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/** Slide Deck als App im Kit (Welle 42): eine Markdown-Notiz wird zu einer Folienpräsentation mit Vorschau, PDF- und PNG-Export, Theme-Ordner, Deck-Erzeugung über ein LLM und Bildplätzen
 *  (Local Image Generator). Der Folienkern (Modell, Renderer, Themes, Prompt) ist deck-core, vendort unter `src/vendor/deck-core/`. Das Plugin im Repo trägt nur Manifest, `main.ts`
 *  (Klasse `extends Plugin`, ruft `mountSlideDeck`), `styles.css` (Kopie von `SLIDE_DECK_CSS` aus `./styles`, nicht über diesen Index) und Doku; vendort wird `src/apps/slide-deck/`
 *  über `tools/kit-sync` nach `src/vendor/kit-app/slide-deck/`. Kein Export über das Haupt-Barrel.
 *
 *  Die Naht am Plugin-Objekt bleibt, wie sie am Plugin war ({@link SEAM}): GUI-Smoke, README-Aufnahme und Tests lesen und rufen die Namen dort. */
import type { Plugin } from "obsidian";
import { SlideDeckApp } from "./obsidian/app";

export { SlideDeckApp, type DeckGenInput } from "./obsidian/app";
export { VIEW_TYPE_HUB } from "./obsidian/hub-view";
export type { SlideDeckSettings } from "./obsidian/settings";
export { SLIDE_DECK_STRINGS_EN, SLIDE_DECK_STRINGS_DE } from "./strings";

/** Die Namen, unter denen die Verdrahtung am Plugin-Objekt sichtbar bleibt. Am Plugin standen sie als Felder und Methoden (auch `private`, zur Laufzeit sichtbar).
 *  `settingTab` fehlt absichtlich: Obsidian setzt `plugin.settingTab` in `addSettingTab` selbst. */
export const SEAM = [
  "settings", "themeStore", "themeSource", "themesFolder", "folderHide", "activeGeneration", "llm",
  "saveSettings", "exportPdf", "runSlot", "refreshThemes", "applyFolderHide", "activateHub", "activatePreview", "activateGenerateView", "generateNow",
  "refreshActivePreview", "openDeckNote", "writeDeckNote", "deckMessages", "startDeckGeneration",
] as const;

/** Legt je Name aus {@link SEAM} eine Durchreiche ans Plugin-Objekt: Lesen liefert das Feld der App (eine Methode an die App gebunden), Schreiben setzt es dort. */
function exposeSeam(plugin: Plugin, app: SlideDeckApp): void {
  const target = app as unknown as Record<string, unknown>;
  const props: PropertyDescriptorMap = {};
  for (const name of SEAM) {
    props[name] = {
      get: (): unknown => {
        const value = target[name];
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(app) : value;
      },
      set: (value: unknown): void => { target[name] = value; },
      configurable: true,
    };
  }
  Object.defineProperties(plugin, props);
}

/** Registriert Texte, Einstellungen, Ansicht, Befehle, Ribbon, Einstellungs-Tab, Bildplatz-Block und die Befehle am Obsidian-CLI. Aufrufort: `onload`. */
export async function mountSlideDeck(plugin: Plugin): Promise<SlideDeckApp> {
  const app = new SlideDeckApp(plugin);
  plugin.register(() => { app.unload(); });
  exposeSeam(plugin, app);
  await app.load();
  return app;
}
