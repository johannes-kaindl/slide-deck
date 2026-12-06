// vendored from obsidian-kit@0.136.0, src/apps/slide-deck/obsidian/theme-registry.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { type App } from "obsidian";
import { mergeThemes, listThemes, resolveTheme, type ThemeEntry, type ThemeRegistry } from "../../../deck-core/pure/presets";
import { builtinThemeEntries, userThemeEntry } from "../../../deck-core/pure/deck-css";
import { scanThemeFiles } from "../../../kit-obsidian/theme-scan";
import { VENDOR_CSS } from "../core/vendor-css";

/** Owns the merged theme registry (builtins + user .css). refresh() re-scans the folder. */
export class ThemeStore {
  private map: ThemeRegistry = mergeThemes(builtinThemeEntries(VENDOR_CSS), []).map;
  constructor(private app: App, private getFolder: () => string) {}

  getMap(): ThemeRegistry { return this.map; }
  getThemes(): ThemeEntry[] { return listThemes(this.map); }
  resolve(key: string): ThemeEntry { return resolveTheme(this.map, key); }

  async refresh(): Promise<void> {
    const { themes: files } = await scanThemeFiles(this.app.vault.adapter, this.getFolder());
    const users = files.map((f) => userThemeEntry(f.key, f.css, VENDOR_CSS));
    const { map, warnings } = mergeThemes(builtinThemeEntries(VENDOR_CSS), users);
    this.map = map;
    for (const w of warnings) console.warn(`[slide-deck] ${w}`);
  }
}
