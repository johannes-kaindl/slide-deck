// vendored from obsidian-kit@0.173.0, src/apps/slide-deck/obsidian/desk.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Der Stand hinter dem Tab „Erzeugen“ (Auftrags-Fenster des Kits): Sitzung, Lauf und Schreibwege leben im Halter (`createPromptPanelHost`) und überstehen das Schließen der Ansicht.
//
// Ziel der Sitzung ist die Quell-Notiz; eine Runde ist ein fertiger Foliensatz. Geschrieben wird erst auf Knopfdruck: „Ersetzen“ (mit Schnappschuss des Rahmens, nur wenn das Deck noch so
// dasteht wie beim Start des Laufs) oder eine neue Notiz (nie über eine vorhandene).
import { Notice, TFile, normalizePath, parseYaml, type App, type Plugin } from "obsidian";
import { createPromptPanelHost, type PromptPanelHost } from "../../../kit-obsidian/prompt-panel-host";
import type { PromptPanelAnyWay, PromptPanelDeps } from "../../../kit-obsidian/prompt-panel";
import type { PromptPanelStrings } from "../../../kit-obsidian/prompt-panel-strings";
import { resolveAcceptStrings } from "../../../kit-obsidian/panel-accept-strings";
import { createPromptHistory, type PromptHistory } from "../../../kit-obsidian/prompt-history";
import { openPluginSettings } from "../../../kit-obsidian/plugin-settings";
import { obsidianWritePorts } from "../../../kit-obsidian/write-ports";
import { moveSnapshots } from "../../../kit-obsidian/file-snapshot";
import { mainMarkdownView } from "../../../kit-obsidian/main-markdown-view";
import { statusBarEnabled } from "../../../kit-obsidian/status-bar-item";
import type { LlmConnection } from "../../../kit-obsidian/llm-connection";
import { managerErrorText, resolveLlmConnectionStrings } from "../../../kit-obsidian/llm-connection-strings";
import { readNoteText, sameNoteText, swappedText } from "../../../pure/note-edit";
import { vaultDirname } from "../../../kit/vault-path";
import { noteName } from "../../../kit/rel-path";
import { machineReadText } from "../../../kit/machine-read";
import { neutralizeRemoteResources } from "../../../kit/safe-markdown";
import { onLevelFor, thinkingFor, withThinkingLevel } from "../../../kit/sampling-profiles";
import type { HostRunCall, HostRunResult } from "../../../kit/panel-host";
import type { PanelSession, Target } from "../../../kit/panel-session";
import { activeRound, EMPTY_ROUNDS, pushRound } from "../../../kit/rounds";
import { stripNoteFrontmatter } from "../../../deck-core/pure/llm/deck-prompt";
import type { ChatMessage } from "../../../deck-core/pure/llm/deck-prompt";
import { runGenerateDeck, type GenState } from "../core/generate-deck";
import { finishDeck } from "../core/deck-second-pass";
import { MODE } from "../core/llm/request-params";
import { getLang, t } from "../strings";
import { deckClient } from "./llm-client";
import type { SlideDeckSettings } from "./settings";

export interface DeckRound {
  markdown: string;
  instruction: string;
  theme: string;
  sourcePath: string;
  /** Die Deck-Notiz beim Start des Laufs (`null`: gab es nicht). `undefined`: aus dem Verlauf, ohne Vergleichsstand. */
  before?: string | null;
  /** Aus dem Verlauf, und das vorhandene Deck ist (noch) nicht gelesen: `before` ist dann `null`, ohne dass das Deck gefehlt hätte. */
  unread?: boolean;
  incomplete: boolean;
  sanitized: number[];
}

export type DeckSession = PanelSession<DeckRound>;

/** Was die CLI (`status`) über einen laufenden Lauf wissen darf. */
export interface DeckRunView { snapshot(): GenState; startedAt: number; targetLabel: string }

export interface DeckDeskOwner {
  plugin: Plugin;
  app: App;
  llm: LlmConnection;
  settings: SlideDeckSettings;
  themeStore: { resolve(key: string): { key: string } };
  saveSettings(): Promise<void>;
  deckMessages(sourceBody: string, slideTarget: number | "auto", hint: string): ChatMessage[];
  openDeckNote(path: string): Promise<void>;
  activateGenerateView(): Promise<void>;
}

const uiLang = (): "en" | "de" => (getLang() === "de" ? "de" : "en");

const DECK_SUFFIX = " — Deck.md";

/** Die Deck-Notiz zu einer Quell-Notiz: daneben, „<Name> — Deck.md“. */
export function deckPathFor(sourcePath: string): string {
  const dir = vaultDirname(sourcePath);
  return `${dir ? `${dir}/` : ""}${noteName(sourcePath)}${DECK_SUFFIX}`;
}

export const noteTarget = (file: TFile | null): Target =>
  file && file.extension === "md" ? { kind: "file", path: file.path, label: file.basename } : { kind: "new" };

export function deckPanelStrings(): Partial<PromptPanelStrings> {
  return {
    targetNew: t("preview.hint"),
    targetEdit: (label) => t("deck.target.source", label),
    targetKept: (label) => t("deck.target.kept", label),
    modelLabel: t("deck.modal.model"),
    promptLabel: t("deck.modal.hint"),
    instructionOptional: t("deck.modal.hintPlaceholder"),
    create: t("deck.modal.generate"),
    reasoning: t("deck.modal.reasoning"),
    thinkingOff: t("deck.thinking.off"),
    thinkingPicker: t("deck.thinking.picker"),
  };
}

export class DeckDesk {
  readonly panelHost: PromptPanelHost<DeckSession>;
  readonly history: PromptHistory<DeckRound>;
  /** Die Bedienteile aus Station 3 (überleben Neuzeichnen und Schließen). */
  slideTarget: number | "auto" = "auto";
  theme = "";
  private run_: (DeckRunView & { state: GenState }) | null = null;
  /** Nach einem gelungenen „Ersetzen“ die Notiz öffnen. */
  private written: string | null = null;

  constructor(private readonly o: DeckDeskOwner) {
    this.history = createPromptHistory<DeckRound>({
      app: o.app,
      pluginId: o.plugin.manifest.id,
      lang: uiLang(),
      folder: () => o.settings.historyFolder,
      defaultFolder: "Slide Deck/History",
      keep: () => o.settings.historyKeep,
      roundText: (r) => r.markdown,
      roundData: (r) => ({ theme: r.theme, sourcePath: r.sourcePath }),
      pathKeys: ["sourcePath"],
      toRound: (entry, session) => {
        const data = entry.data as { theme?: unknown; sourcePath?: unknown } | null;
        // Folien einer anderen Quelle gehören nicht in deren Deck (auch ein Eintrag ohne Quelle bleibt draußen).
        if (session.target.kind !== "file" || data?.sourcePath !== session.target.path) return null;
        // Die Datei des Verlaufs kann seit dem Lauf geändert worden sein: dieselben zwei Schichten wie beim Erzeugen.
        const checked = finishDeck(neutralizeRemoteResources(entry.text), { parseHtml: (html) => new DOMParser().parseFromString(html, "text/html"), parseYaml });
        if (checked.remaining.length > 0) return null;
        const theme = typeof data?.theme === "string" ? data.theme : o.settings.defaultTheme;
        const active = activeRound(session.rounds);
        const previous = active?.unread === true ? undefined : active?.before;
        const round: DeckRound = { markdown: checked.markdown, instruction: entry.instruction, theme, sourcePath: session.target.path, before: previous ?? null, incomplete: false, sanitized: checked.replaced };
        if (previous === undefined) this.rememberDeck(round);
        return round;
      },
    });
    const host = createPromptPanelHost<DeckSession>(
      {
        plugin: o.plugin,
        name: t("hub.title"),
        open: () => { void o.activateGenerateView(); },
        statusBar: () => statusBarEnabled(o.settings.showStatusBar),
        lang: uiLang(),
        strings: deckPanelStrings(),
        fresh: (target) => ({ target, rounds: EMPTY_ROUNDS }),
        run: this.history.wrapRun((call: HostRunCall<DeckSession>) => this.run(call)),
        model: () => o.llm.modelInUse(),
      },
      { target: noteTarget(o.app.workspace.getActiveFile()), rounds: EMPTY_ROUNDS },
    );
    o.plugin.registerEvent(o.app.vault.on("rename", (file, oldPath: string) => {
      this.followRename(oldPath, file.path);
      void this.history.moveSources(oldPath, file.path);
      // Die Stände vor dem Ersetzen hängen am Pfad und ziehen mit.
      if (!(file instanceof TFile)) return;
      void moveSnapshots(o.app, { pluginId: o.plugin.manifest.id, from: oldPath, to: file.path })
        .then((r) => { if (!r.ok) console.warn("slide-deck: snapshots did not move", r.message); });
    }));
    this.panelHost = {
      ...host,
      accept: async (write) => {
        this.written = null;
        const out = await host.accept(write);
        const path = this.written as string | null;
        if (out?.ok && path !== null) await o.openDeckNote(path);
        return out;
      },
    };
  }

  /** Ohne Vorrunde: womit „Ersetzen“ vergleicht, ist das Deck beim Zurückholen. Bis es gelesen ist (oder wenn das Lesen scheitert) bleibt `null`, ein vorhandenes Deck wird dann nicht ersetzt. */
  private rememberDeck(round: DeckRound): void {
    const path = normalizePath(deckPathFor(round.sourcePath));
    if (!this.o.app.vault.getFileByPath(path)) return;
    round.unread = true;
    void readNoteText(obsidianWritePorts(this.o.app), path)
      .then((text) => { round.before = text; round.unread = false; })
      .catch((error: unknown) => { console.warn("slide-deck: deck could not be read", error); });
  }

  /** Der laufende Lauf, für `status` am CLI. */
  activeRun(): DeckRunView | null { return this.run_; }

  destroy(): void { this.panelHost.destroy(); }

  /** Umbenennen oder Verschieben (auch eines Ordners darüber) zieht die gemerkte Quelle nach. An den bestehenden Objekten: ein laufender Lauf hält die Sitzung seines Starts. */
  private followRename(oldPath: string, newPath: string): void {
    const moved = (p: string): string => (p === oldPath ? newPath : p.startsWith(`${oldPath}/`) ? newPath + p.slice(oldPath.length) : p);
    const host = this.panelHost;
    const target = host.session().target;
    const offered = host.offered();
    let hit = false;
    for (const round of host.session().rounds.rounds) {
      if (moved(round.sourcePath) === round.sourcePath) continue;
      Object.assign(round, { sourcePath: moved(round.sourcePath) });
      hit = true;
    }
    for (const x of [target, offered]) {
      if (x?.kind !== "file" || moved(x.path) === x.path) continue;
      const path = moved(x.path);
      Object.assign(x, { path, label: noteName(path) });
      hit = true;
    }
    // Dasselbe Angebot noch einmal: der Rahmen zeichnet Kopf, Wege und Vorschau mit dem neuen Pfad.
    if (hit) host.offer(offered ?? target);
  }

  /** Befehl `generate-deck-now`: ein Lauf mit der aktiven Notiz und den Werten des Fensters; geschrieben wird erst auf Knopfdruck. Mit offenen Runden startet er nicht. */
  generateNow(): void {
    const host = this.panelHost;
    if (host.busy()) return;
    if (host.session().rounds.rounds.length > 0) { new Notice(t("deck.now.pending")); return; }
    host.offer(noteTarget(this.o.app.workspace.getActiveFile()));
    host.start("");
  }

  private async run(call: HostRunCall<DeckSession>): Promise<HostRunResult<DeckSession>> {
    const { app, llm, settings } = this.o;
    const { session, instruction, io, signal } = call;
    const fail = (message: string): HostRunResult<DeckSession> => ({ ok: false, kind: "error", message });
    const source = session.target.kind === "file" ? app.vault.getFileByPath(session.target.path) : null;
    if (!source) return fail(t("preview.hint"));
    const resolved = await llm.resolve();
    if (signal.aborted) return { ok: false, kind: "aborted" };
    if (!resolved.config) {
      const why = resolved.reason === "insecure-key" ? managerErrorText(resolveLlmConnectionStrings({ lang: getLang() }), resolved.reason) : t("deck.modal.noEndpoint");
      return { ok: false, kind: "no-endpoint", detail: why };
    }
    const model = llm.modelInUse();
    if (!model) return fail(t("deck.now.notReady"));
    // The model reads the note with open change marks rejected: a proposal nobody accepted yet must not shape the slides.
    const body = stripNoteFrontmatter(machineReadText(await app.vault.read(source)));
    const previous = activeRound(session.rounds);
    const theme = this.o.themeStore.resolve(this.theme || settings.defaultTheme).key;
    const messages: ChatMessage[] = this.o.deckMessages(body, this.slideTarget, previous ? "" : instruction);
    if (previous && instruction.trim() !== "") {
      messages.push({ role: "assistant", content: previous.markdown }, { role: "user", content: `Revise the deck: ${instruction.trim()}\nOutput ONLY the full deck markdown, starting with the frontmatter block.` });
    }
    // Womit „Ersetzen“ vergleicht: das Deck, wie es vor dem ersten Lauf dastand (Nachschärfen behält den Stand der Vorrunde), sonst wie es jetzt dasteht, Editorstand inbegriffen.
    // Bei einer Runde aus dem Verlauf, deren Deck noch gelesen wird, steht der Stand erst später in der Vorrunde.
    const waiting = previous?.unread === true;
    let before = previous?.before;
    if (before === undefined) {
      const deckPath = normalizePath(deckPathFor(source.path));
      before = app.vault.getFileByPath(deckPath) ? await readNoteText(obsidianWritePorts(app), deckPath) : null;
    }

    io.start();
    let shownContent = "";
    let shownReasoning = "";
    const run = { state: { phase: "running", attempt: 1, content: "", reasoning: "" } as GenState, snapshot: (): GenState => run.state, startedAt: Date.now(), targetLabel: deckPathFor(source.path) };
    this.run_ = run;
    const onState = (s: GenState): void => {
      run.state = s;
      if (!s.content.startsWith(shownContent) || !s.reasoning.startsWith(shownReasoning)) {
        // Neuer Versuch oder „das war Denken“: von vorn.
        if (s.reasoning.startsWith(shownReasoning)) io.onContentReset(); else { io.clearAnswer(); shownReasoning = ""; }
        shownContent = "";
      }
      if (s.content.length > shownContent.length) io.onToken(s.content.slice(shownContent.length));
      if (s.reasoning.length > shownReasoning.length) io.onReasoning(s.reasoning.slice(shownReasoning.length));
      shownContent = s.content;
      shownReasoning = s.reasoning;
      if (s.phase === "retrying") io.setStatus("checking", t("deck.modal.attempt", s.attempt));
    };
    try {
      const result = await runGenerateDeck({
        client: deckClient(llm, model), messages, themeKey: theme, sourceLink: `[[${source.basename}]]`, model, signal, onState,
        parseHtml: (html) => new DOMParser().parseFromString(html, "text/html"),
        parseYaml,
      });
      if (result.status === "aborted" || signal.aborted) return { ok: false, kind: "aborted" };
      if (result.status === "fatal" || result.markdown == null) {
        return fail(result.kind === "server" ? t("deck.error.envelope", result.error ?? "") : result.kind === "remote" ? t("deck.error.remote", result.error ?? "") : t("deck.error.invalid", result.error ?? ""));
      }
      if (result.usedFallback) new Notice(t("deck.error.cors"));
      const sanitized = result.sanitizedSlides ?? [];
      const round: DeckRound = { markdown: result.markdown, instruction, theme, sourcePath: source.path, before: waiting ? previous.before : before, unread: previous?.unread, incomplete: result.incomplete === true, sanitized };
      return { ok: true, session: { ...session, rounds: pushRound(session.rounds, round) }, message: result.incomplete ? t("deck.result.incomplete") : t("deck.result.done") };
    } finally {
      if (this.run_ === run) this.run_ = null;
    }
  }

  /** Station 7: die Deck-Notiz ersetzen (nur wenn es sie gibt) und als neue Notiz anlegen. */
  ways(session: DeckSession): PromptPanelAnyWay<DeckSession>[] {
    const round = activeRound(session.rounds);
    const sourcePath = round?.sourcePath ?? (session.target.kind === "file" ? session.target.path : null);
    if (sourcePath === null) return [];
    // Die Knöpfe behalten die beim Zeichnen gebauten Wege: den Pfad erst beim Klick aus der aktiven Runde lesen (Umbenennen).
    const deckPath = (s: DeckSession = this.panelHost.session()): string => normalizePath(deckPathFor(activeRound(s.rounds)?.sourcePath ?? sourcePath));
    const exists = this.o.app.vault.getFileByPath(deckPath()) !== null;
    const markdown = (s: DeckSession): string => activeRound(s.rounds)?.markdown ?? "";
    const create: PromptPanelAnyWay<DeckSession> = {
      id: "create",
      label: exists ? t("deck.accept.copy") : t("deck.accept.create"),
      where: "note",
      kind: () => "create",
      spec: {
        compute: () => ({ ok: true, text: markdown(this.panelHost.session()) }),
        newNote: (text) => ({ folder: vaultDirname(deckPath()), name: noteName(deckPath()), content: text }),
        caller: this.o.plugin.manifest.id,
        onCreated: async (created) => { await this.o.openDeckNote(created); },
      },
    };
    if (!exists) return [create];
    const replace: PromptPanelAnyWay<DeckSession> = {
      id: "replace",
      label: t("deck.accept.replace"),
      target: (s) => ({ kind: "file", path: deckPath(s), label: noteName(deckPath(s)) }),
      kind: () => "refine",
      spec: {
        compute: (current) => {
          const now = activeRound(this.panelHost.session().rounds);
          if (!now || current === null) return { ok: false, problem: t("deck.accept.gone") };
          if (now.unread === true) return { ok: false, problem: t("deck.accept.unread") };
          if (now.before !== undefined && (now.before === null || !sameNoteText(current, now.before))) return { ok: false, problem: t("deck.accept.changed") };
          this.written = deckPath();
          return { ok: true, text: swappedText(current, now.markdown) };
        },
      },
    };
    return [replace, create];
  }

  panelDeps(): PromptPanelDeps {
    const { llm, app } = this.o;
    return {
      app,
      lang: uiLang(),
      llm,
      thinking: {
        family: () => llm.source().family,
        backend: () => llm.source().backend,
        current: () => thinkingFor(this.o.settings.request, MODE, llm.thinkingContext()),
        onLevel: () => onLevelFor(this.o.settings.request, MODE),
        setLevel: async (level) => {
          this.o.settings.request = withThinkingLevel(this.o.settings.request, MODE, level, llm.thinkingContext());
          await this.o.saveSettings();
        },
        levelPicker: () => false,
      },
      history: this.history.step,
      readTargetText: async (target) => {
        if (target.kind !== "file") return null;
        const file = app.vault.getFileByPath(target.path);
        return file instanceof TFile ? app.vault.read(file) : null;
      },
      openSettings: () => { openPluginSettings(app, this.o.plugin.manifest.id); },
      pluginId: this.o.plugin.manifest.id,
      // Geschrieben wird die Deck-Notiz, also zeigt der Knopf deren Stände, auch wenn der Tab auf der Quelle steht. Eine Deck-Notiz ohne eigenes Deck steht für sich selbst.
      snapshots: {
        target: (target) => {
          if (target.kind !== "file") return null;
          const deck = normalizePath(deckPathFor(target.path));
          return { path: target.path.endsWith(DECK_SUFFIX) && app.vault.getFileByPath(deck) === null ? target.path : deck };
        },
      },
      accept: { app, ports: obsidianWritePorts(app), lastEditor: () => mainMarkdownView(app)?.view ?? null, strings: resolveAcceptStrings({ lang: uiLang() }), readingMode: "refuse" },
      strings: { ...deckPanelStrings(), thinkingOn: () => t("deck.thinking.on") },
    } satisfies PromptPanelDeps;
  }
}
