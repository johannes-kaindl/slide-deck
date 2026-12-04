// The plugin's commands at the Obsidian CLI, wired through the real `onload` against the kit mock (`runCli` stands in for the
// CLI). The vault is invented. Reading and parsing a note is the real code; only the drawing of the slides is replaced, since node
// has no layout. What only the real CLI can show is not claimed here.
import { beforeEach, describe, expect, it, vi } from "vitest";

const drawing = vi.hoisted(() => ({
  drawn: [] as Array<{ theme: string }>,
  warnings: [] as Array<Record<string, unknown>>,
  fails: false,
}));
vi.mock("../src/vendor/deck-core/dom/render-dom", () => ({
  buildIsolatedDeck: async (_doc: unknown, deck: { directives: { theme: string } }) => {
    if (drawing.fails) throw new Error("no layout");
    drawing.drawn.push({ theme: deck.directives.theme });
    return { slidesHtml: [], css: "", warnings: drawing.warnings };
  },
}));

import { Plugin, TFile, makeFakeApp, runCli } from "./vendor/kit/obsidian-mock";
import SlideDeckPlugin from "../src/main";
import { cliState, slideDeckCliActions, type CliHost } from "../src/cli";
import { registerCliActions } from "../src/vendor/kit-obsidian/cli-actions";
import { validateCliEnvelope, validateCliStatus } from "../src/vendor/kit/cli-contract";

const MANIFEST = { id: "slide-deck", name: "Slide Deck", version: "9.9.9", dir: "plugins/slide-deck" };
const COMMANDS = ["slide-deck:status", "slide-deck:themes", "slide-deck:check", "slide-deck:set-theme"];

interface Note { body: string; frontmatter?: Record<string, unknown> }
const NOTES: Record<string, Note> = {
  "talk/Garden.md": { body: "# One\n\n---\n\n# Two" },
  "talk/Sea.md": { body: "# Tide", frontmatter: { theme: "sumi" } },
  "Broken.md": { body: "# x" },
  "Empty.md": { body: "" },
  "twin/a/Twin.md": { body: "a" },
  "twin/b/Twin.md": { body: "b" },
};

function vault() {
  const app = makeFakeApp();
  const files = new Map<string, TFile>();
  const text = new Map<string, string>();
  const frontmatter = new Map<string, Record<string, unknown> | undefined>();
  const writes: string[] = [];
  for (const [path, note] of Object.entries(NOTES)) {
    const block = note.frontmatter ? `---\n${Object.entries(note.frontmatter).map(([k, v]) => `${k}: ${String(v)}`).join("\n")}\n---\n` : "";
    const file = new TFile(path);
    files.set(path, file);
    text.set(path, path === "Broken.md" ? "---\n: [\n---\n# x" : `${block}${note.body}`);
    frontmatter.set(path, note.frontmatter);
  }
  files.set("talk/pic.png", new TFile("talk/pic.png"));
  app.vault.getAbstractFileByPath.mockImplementation((p: string) => files.get(p) ?? null);
  app.vault.getFiles.mockImplementation(() => [...files.values()]);
  app.vault.read.mockImplementation(async (f: TFile) => text.get(f.path) ?? "");
  app.vault.modify.mockImplementation(async (f: TFile) => { writes.push(`modify ${f.path}`); });
  app.vault.create.mockImplementation(async (p: string) => { writes.push(`create ${p}`); });
  app.vault.adapter.write.mockImplementation(async (p: string) => { writes.push(`write ${p}`); });
  app.vault.adapter.writeBinary.mockImplementation(async (p: string) => { writes.push(`writeBinary ${p}`); });
  app.vault.adapter.mkdir.mockImplementation(async (p: string) => { writes.push(`mkdir ${p}`); });
  app.vault.adapter.exists.mockImplementation(async (p: string) => files.has(p));
  app.metadataCache.getFileCache.mockImplementation((f: TFile) => ({ frontmatter: frontmatter.get(f.path) }));
  app.metadataCache.getFirstLinkpathDest.mockImplementation((name: string) =>
    [...files.values()].find((f) => f.path === name || f.path === `${name}.md` || f.name === name || f.basename === name) ?? null);
  app.fileManager.processFrontMatter.mockImplementation(async (f: TFile, fn: (fm: Record<string, unknown>) => void) => {
    const next = { ...(frontmatter.get(f.path) ?? {}) };
    fn(next);
    writes.push(`frontmatter ${f.path}`);
    frontmatter.set(f.path, next);
  });
  return { app, files, frontmatter, writes };
}

async function load(data: Record<string, unknown> = {}) {
  const v = vault();
  const plugin = new SlideDeckPlugin(v.app as never, MANIFEST as never);
  const mock = plugin as unknown as Plugin;
  await mock.saveData(data);
  const saved = vi.spyOn(mock, "saveData");
  await plugin.onload();
  saved.mockClear();
  v.writes.length = 0;
  return { ...v, plugin, mock, saved };
}

type Answer = Record<string, any>;
async function json(plugin: unknown, action: string, params: Record<string, string> = {}): Promise<Answer> {
  const out = await runCli(plugin, `slide-deck:${action}`, { ...params, format: "json" });
  const parsed: unknown = JSON.parse(out);
  expect(validateCliEnvelope(parsed), out).toEqual([]);
  return parsed as Answer;
}

beforeEach(() => {
  drawing.drawn = [];
  drawing.warnings = [];
  drawing.fails = false;
  (globalThis as unknown as { activeDocument: unknown }).activeDocument = { styleSheets: [] };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("cli: what is registered", () => {
  it("onload binds the status command and the three actions", async () => {
    const { mock, plugin } = await load();
    expect(Object.keys(mock.cliHandlers)).toEqual(COMMANDS);
    const host = plugin as unknown as CliHost;
    const registered = registerCliActions(new Plugin(makeFakeApp(), MANIFEST) as never, slideDeckCliActions(host), { state: () => cliState(host) });
    expect(registered).toEqual({ available: true, commands: COMMANDS, defects: [] });
    expect(Object.keys(mock.cliHandlers["slide-deck:set-theme"]?.flags ?? {})).toEqual(["theme", "path", "file", "dry-run", "format"]);
  });

  it("on an app without the API the plugin loads and nothing is bound", async () => {
    const plugin = new SlideDeckPlugin(vault().app as never, MANIFEST as never);
    (plugin as unknown as { registerCliHandler: unknown }).registerCliHandler = undefined;
    await plugin.onload();
    expect((plugin as unknown as Plugin).cliHandlers).toEqual({});
    expect((plugin as unknown as Plugin).commands.map((c) => c.id)).toContain("export-pdf");
  });

  it("status shows named settings, no endpoint address and no key, and writes nothing", async () => {
    const { mock, writes, saved } = await load({ defaultTheme: "sumi", exportFolder: "out", llmEndpoints: [{ url: "http://192.0.2.7:9", apiKey: "sk-invented-1234567890" }] });
    const env = await json(mock, "status");
    expect(validateCliStatus(env)).toEqual([]);
    expect(env.data.state).toMatchObject({ default_theme: "sumi", export_folder: "out", llm_endpoints: 1, generation_running: false, generation_phase: "none", image_generator_available: false });
    expect(JSON.stringify(env)).not.toMatch(/192\.0\.2\.7|sk-invented/);
    expect(writes).toEqual([]);
    expect(saved).not.toHaveBeenCalled();
  });

  it("status shows a generation under way without its target note", async () => {
    const { mock, plugin } = await load();
    plugin.activeGeneration = { snapshot: () => ({ phase: "retrying", attempt: 2, content: "text", reasoning: "" }), startedAt: Date.now() - 4000, targetLabel: "Private — Deck.md" } as never;
    const env = await json(mock, "status");
    expect(env.data.state).toMatchObject({ generation_running: true, generation_phase: "retrying" });
    expect(env.data.state.generation_seconds).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(env)).not.toContain("Private");
  });

  it("every action refuses an unknown parameter as usage and writes nothing", async () => {
    const { mock, writes } = await load();
    for (const action of ["themes", "check", "set-theme"]) {
      const env = await json(mock, action, { bogus: "1" });
      expect(env.error.code, action).toBe("usage");
    }
    expect(writes).toEqual([]);
  });
});

describe("cli: themes", () => {
  it("lists the keys and the default", async () => {
    const { mock, writes } = await load();
    const env = await json(mock, "themes");
    expect(env).toMatchObject({ ok: true, effect: "none", data: { default_theme: "kami" } });
    expect(env.data.themes).toContainEqual(expect.objectContaining({ theme: "sumi", source: "builtin" }));
    expect(await runCli(mock, "slide-deck:themes", {})).toContain("kogane (builtin)");
    expect(writes).toEqual([]);
  });
});

describe("cli: check", () => {
  it("answers slide count, theme and warnings with one-based numbers", async () => {
    const { mock, writes } = await load();
    drawing.warnings = [{ slideIndex: 1, severity: "error", kind: "overflow", message: "too full", sourceLine: 4 }];
    const env = await json(mock, "check", { path: "talk/Garden.md" });
    expect(env).toMatchObject({ ok: true, effect: "none", data: { note: "talk/Garden.md", active_note: false, slide_count: 2, theme: "kami", theme_source: "default", warning_counts: { error: 1, warn: 0, info: 0 } } });
    expect(env.data.warnings).toEqual([{ slide: 2, severity: "error", kind: "overflow", message: "too full", line: 5 }]);
    expect(await runCli(mock, "slide-deck:check", { path: "talk/Garden.md" })).toContain("slide 2 [error] overflow: too full");
    expect(writes).toEqual([]);
  });

  it("takes the theme of the note, and theme= over it, resolving an alias", async () => {
    const { mock } = await load();
    expect((await json(mock, "check", { path: "talk/Sea.md" })).data).toMatchObject({ theme: "sumi", theme_source: "note" });
    expect((await json(mock, "check", { path: "talk/Sea.md", theme: "dark" })).data).toMatchObject({ theme: "kogane", theme_source: "parameter" });
    expect(drawing.drawn.map((d) => d.theme)).toEqual(["sumi", "kogane"]);
  });

  it("without a target reads the active note and says so, or is refused", async () => {
    const { mock, app, files } = await load();
    expect((await json(mock, "check")).error.code).toBe("refused");
    app.workspace.getActiveFile.mockReturnValue(files.get("talk/Sea.md"));
    expect((await json(mock, "check")).data).toMatchObject({ note: "talk/Sea.md", active_note: true });
  });

  it("answers each error form", async () => {
    const { mock, writes } = await load();
    expect((await json(mock, "check", { path: "Nope.md" })).error.code).toBe("not-found");
    expect((await json(mock, "check", { path: "talk/pic.png" })).error.code).toBe("usage");
    expect((await json(mock, "check", { path: "talk/Garden.md", theme: "nope" })).error.code).toBe("usage");
    drawing.fails = true;
    expect((await json(mock, "check", { path: "talk/Garden.md" })).error.code).toBe("failed");
    expect(writes).toEqual([]);
  });
});

describe("cli: set-theme", () => {
  it("dry run plans the change and writes nothing", async () => {
    const { mock, writes } = await load();
    const env = await json(mock, "set-theme", { path: "talk/Garden.md", theme: "sumi", "dry-run": "true" });
    expect(env).toMatchObject({ ok: true, dry_run: true, effect: "none", planned: { effect: "changed", paths: ["talk/Garden.md"] }, data: { theme: "sumi", previous_theme: null } });
    expect(writes).toEqual([]);
  });

  it("writes the resolved key into the named note only, and is unchanged the second time", async () => {
    const { mock, writes, frontmatter } = await load();
    const env = await json(mock, "set-theme", { path: "talk/Sea.md", theme: "dark" });
    expect(env).toMatchObject({ ok: true, effect: "changed", paths: ["talk/Sea.md"], data: { theme: "kogane", previous_theme: "sumi" } });
    expect(frontmatter.get("talk/Sea.md")).toEqual({ theme: "kogane" });
    expect(await json(mock, "set-theme", { path: "talk/Sea.md", theme: "kogane" })).toMatchObject({ ok: true, effect: "unchanged" });
    expect(writes).toEqual(["frontmatter talk/Sea.md"]);
  });

  it("answers each error form and writes nothing", async () => {
    const { mock, writes } = await load();
    const code = async (params: Record<string, string>) => (await json(mock, "set-theme", params)).error?.code;
    for (const dry of [{}, { "dry-run": "true" }] as Record<string, string>[]) {
      expect(await code({ theme: "sumi", ...dry })).toBe("usage");
      expect(await code({ path: "talk/Garden.md", ...dry })).toBe("usage");
      expect(await code({ path: "talk/Garden.md", theme: "nope", ...dry })).toBe("usage");
      expect(await code({ path: "talk/pic.png", theme: "sumi", ...dry })).toBe("usage");
      expect(await code({ path: "Nope.md", theme: "sumi", ...dry })).toBe("not-found");
      expect(await code({ file: "Twin", theme: "sumi", ...dry })).toBe("usage");
      expect(await code({ path: "Broken.md", theme: "sumi", ...dry })).toBe("refused");
    }
    expect(writes).toEqual([]);
  });

  it("a failing write is failed with an unknown effect", async () => {
    const { mock, app } = await load();
    app.fileManager.processFrontMatter.mockRejectedValue(new Error("disk"));
    expect(await json(mock, "set-theme", { path: "talk/Garden.md", theme: "sumi" })).toMatchObject({ ok: false, effect: "unknown", error: { code: "failed" } });
  });
});
