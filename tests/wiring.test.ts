// Verdrahtungstest: der Code liegt als App im obsidian-kit. Hier steht, was dem Plugin gehört: Manifest, `main.ts` ruft die vendorte App, `styles.css` ist die Kopie der Kit-Konstante,
// und Befehle, Ansicht, Tab, Naht am Plugin-Objekt und Obsidian-CLI sind angemeldet. Das Verhalten prüft das Kit (`tests/apps/slide-deck/`).
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import SlideDeckPlugin from "../src/main";
import { SEAM } from "../src/vendor/kit-app/slide-deck";
import { SLIDE_DECK_CSS } from "../src/vendor/kit-app/slide-deck/styles";
import { DEFAULT_SETTINGS } from "../src/vendor/kit-app/slide-deck/obsidian/settings";
import { validateCliEnvelope, validateCliStatus } from "../src/vendor/kit/cli-contract";
import { makeFakeApp, runCli, type Plugin } from "./vendor/kit/obsidian-mock";

const manifest = JSON.parse(readFileSync("manifest.json", "utf8")) as Record<string, unknown>;
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as Record<string, unknown>;
const versions = JSON.parse(readFileSync("versions.json", "utf8")) as Record<string, string>;

vi.stubGlobal("activeDocument", { styleSheets: [] });

type Loaded = Plugin & Record<(typeof SEAM)[number], unknown> & { onload(): Promise<void> };

async function load(): Promise<Loaded> {
  const Ctor = SlideDeckPlugin as unknown as new (app: unknown, manifest: unknown) => Loaded;
  const app = makeFakeApp();
  // Kein Themenordner im erfundenen Vault: der Scan endet vor `list`.
  app.vault.adapter.exists.mockImplementation(async () => false);
  const plugin = new Ctor(app, { id: "slide-deck", name: "Slide Deck", version: "0.0.0-test" });
  await plugin.onload();
  return plugin;
}

describe("manifest", () => {
  it("trägt Id, Floor und Mobil-Fähigkeit", () => {
    expect(manifest.id).toBe("slide-deck");
    expect(manifest.isDesktopOnly).toBe(false);
    expect(manifest.minAppVersion).toBe("1.16.2");
  });

  it("stimmt mit package.json und versions.json überein", () => {
    expect(pkg.version).toBe(manifest.version);
    expect(versions[manifest.version as string]).toBeDefined();
  });
});

describe("main.ts", () => {
  it("montiert die App: Ansicht, acht Befehle, Einstellungs-Tab, Standardwerte", async () => {
    const plugin = await load();
    expect(plugin.settings).toEqual(DEFAULT_SETTINGS);
    expect(Object.keys(plugin.views)).toEqual(["slide-deck-hub"]);
    expect(plugin.commands.map((c) => c.id)).toEqual(["open-sidebar", "open-preview", "export-pdf", "export-images", "export-html", "insert-image-slot", "generate-deck", "generate-deck-now"]);
    expect(plugin.settingTabs).toHaveLength(1);
  });

  it("legt jeden Namen der Naht ans Plugin-Objekt, und Schreiben wirkt in der App", async () => {
    const plugin = await load();
    for (const name of SEAM) expect(name in plugin, name).toBe(true);
    // Schreiben am Plugin-Objekt landet in der App: die CLI liest dort.
    plugin.settings = { ...(plugin.settings as object), themesFolder: "Sonde-Themes" };
    const status = async (): Promise<{ data: { state: Record<string, unknown> } }> => JSON.parse(await runCli(plugin, "slide-deck:status", { format: "json" })) as { data: { state: Record<string, unknown> } };
    expect((await status()).data.state.themes_folder).toBe("Sonde-Themes");
    // `activeGeneration` ist nur noch Getter: es liest den Lauf des Halters.
    expect(plugin.activeGeneration).toBeNull();
    vi.spyOn(plugin.desk as { activeRun(): unknown }, "activeRun").mockReturnValue({ snapshot: () => ({ phase: "running" }), startedAt: Date.now() });
    expect((await status()).data.state.generation_running).toBe(true);
  });

  it("meldet die Aktionen am Obsidian-CLI an und antwortet vertragsgemäß", async () => {
    const plugin = await load();
    expect(Object.keys(plugin.cliHandlers)).toEqual(["slide-deck:status", "slide-deck:themes", "slide-deck:check", "slide-deck:set-theme"]);
    const status = JSON.parse(await runCli(plugin, "slide-deck:status", { format: "json" })) as unknown;
    expect(validateCliEnvelope(status)).toEqual([]);
    expect(validateCliStatus(status)).toEqual([]);
  });
});

describe("styles.css", () => {
  it("ist die Kopie von SLIDE_DECK_CSS", () => {
    expect(readFileSync("styles.css", "utf8")).toBe(SLIDE_DECK_CSS);
  });
});
