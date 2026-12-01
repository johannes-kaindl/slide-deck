import { describe, it, expect } from "vitest";
import type { App } from "obsidian";
import { writeThemeCss } from "../src/theme-source";

/** Ein Adapter im Speicher, dessen exists und write je einen Makrotask brauchen (wie die Platte): zwei Aufrufe überholen sich. */
function fakeApp(existing: string[] = []): { app: App; files: Map<string, string>; writes: string[] } {
  const files = new Map<string, string>(existing.map((p) => [p, "alt"]));
  const writes: string[] = [];
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const adapter = {
    exists: async (p: string) => { await tick(); return files.has(p); },
    write: async (p: string, data: string) => { await tick(); writes.push(p); files.set(p, data); },
    mkdir: async (p: string) => { await tick(); files.set(p, ""); },
  };
  return { app: { vault: { adapter } } as unknown as App, files, writes };
}

describe("writeThemeCss", () => {
  it("schreibt <key>.css, bei belegtem Namen <key>-copy.css, dann <key>-copy2.css", async () => {
    const { app } = fakeApp(["themes", "themes/hell.css", "themes/hell-copy.css"]);
    expect(await writeThemeCss(app, "themes", "hell", "a{}")).toBe("themes/hell-copy2.css");
  });

  it("zwei gleichzeitige Kopien (Doppelklick) schreiben zwei Dateien, keine überschreibt die andere", async () => {
    const { app, writes } = fakeApp(["themes"]);
    const paths = await Promise.all([writeThemeCss(app, "themes", "hell", "a{}"), writeThemeCss(app, "themes", "hell", "b{}")]);
    expect(new Set(paths).size).toBe(2);
    expect(new Set(writes).size).toBe(writes.length);
    expect(paths.sort()).toEqual(["themes/hell-copy.css", "themes/hell.css"]);
  });
});
