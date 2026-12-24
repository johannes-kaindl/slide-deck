// vendored from obsidian-kit@0.167.0, src/apps/slide-deck/obsidian/theme-source.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { App, FileSystemAdapter, Notice } from "obsidian";
import { normalizeFolder } from "../../../kit/folder-hide";
import { desktopRequire } from "../../../kit-obsidian/desktop-require";

/** Open the themes folder in the system file manager (desktop only). Falls back to a Notice. */
export function revealFolder(app: App, folder: string): void {
  const adapter = app.vault.adapter;
  const dir = normalizeFolder(folder);
  if (!(adapter instanceof FileSystemAdapter)) { new Notice(dir); return; }
  const full = `${adapter.getBasePath()}/${dir}`;
  const electron = desktopRequire<{ shell: { openPath: (p: string) => Promise<string> } }>("electron");
  if (electron === null) { new Notice(full); return; }
  void electron.shell.openPath(full);
}
