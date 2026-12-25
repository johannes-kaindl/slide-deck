/**
 * README-Bilder, die ein LAUFENDES Obsidian brauchen — Vorschau-Pane, Overflow-Warnung,
 * Einstellungen. Alles, was nur die Folien zeigt, nimmt `scripts/shots.mjs` ohne Obsidian
 * auf; hier steht ausschliesslich, was Obsidians eigene Oberflaeche im Bild braucht.
 *
 * ## Ablauf (Zweitinstanz, eigener Port, Lock je Port — Dach-AGENTS.md § Staging-Vaults)
 *
 * Kein Quit und kein Neustart der regulaeren Instanz. `--port` ist Pflicht (oder
 * `OBSIDIAN_DEBUG_PORT`), ein Standardport existiert nicht. Das Aufnahme-Vault entsteht aus dem
 * getrackten Fixture (`--setup`).
 *
 * ```bash
 * export STAGING_VAULTS_DIR=<verzeichnis ausserhalb der Repos>
 * npm run build && npm run shots:obsidian -- --setup   # Vault bauen
 * UD=/tmp/obs-test-slide-deck; mkdir -p "$UD"
 * lsof -nP -iTCP:<port> -sTCP:LISTEN; pgrep -f "user-data-dir=$UD"      # beides leer
 * cp ~/Library/Application\ Support/obsidian/obsidian-*.asar "$UD"/
 * # $UD/obsidian.json: {"vaults":{"sd":{"path":"$STAGING_VAULTS_DIR/slide-deck","ts":1,"open":true}},"language":"en"}
 * python3 ~/.claude/hooks/obsidian-cdp-lock.py acquire --label slide-deck --intent "README-Bilder" --exclusive focus --port <port> --ttl 600
 * /Applications/Obsidian.app/Contents/MacOS/Obsidian --user-data-dir="$UD" --remote-debugging-port=<port> &
 * npm run shots:obsidian -- --port <port>                          # aufnehmen
 * npm run shots:obsidian -- --port <port> --only preview-pane      # ein einzelnes Bild
 * python3 ~/.claude/hooks/obsidian-cdp-lock.py release
 * ```
 *
 * Ein Bild pro Start ist der sichere Weg: jeder Lauf hinterlaesst Zustand.
 */
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { Cdp, attachTo, bereiteInstanzVor, closeExtraLeaves, openExisting, pollUntil, schliesseEinstellungen } from "../../../tools/obsidian-cdp/cdp.js";
import { startLlmStub } from "../../../tools/obsidian-cdp/llm-stub.js";
import { boxAround, boxOf, capture, setWindowSize, withMetrics, writeShot } from "../../../tools/obsidian-cdp/shot.js";
import { buildVault, stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";

const PLUGIN_ID = "slide-deck";
const VAULT_NAME = "slide-deck";
// Seit dem Hub-Umbau (2026-09-19) liegen Vorschau und Erzeugen als Tabs in EINER View.
// Der alte Typ "slide-deck-preview" existiert nicht mehr; getLeavesOfType lieferte
// darauf ein leeres Array, und der Lauf meldete "Vorschau zeigt keine Folien".
const VIEW_TYPE = "slide-deck-hub";
const portFlag = process.argv.indexOf("--port");
const PORT = Number((portFlag >= 0 ? process.argv[portFlag + 1] : undefined) ?? process.env.OBSIDIAN_DEBUG_PORT ?? "");
const REPO = process.cwd();
const OUT = join(REPO, "docs/images");
const SHOT_OPTS = { outDir: OUT, captureWidth: 1200, thumbWidth: 380 };
/** Aufnahmefenster. Bewusst gross (entspricht einem Vollbild auf 14"-MacBook), aber FEST:
 *  Vollbild selbst waere geraeteabhaengig und damit auf zwei Rechnern zwei Bilder. */
const WINDOW: [number, number] = [1512, 945];

/** pngquant auf ein geschriebenes Bild. Gleiche Begruendung wie in scripts/shots.mjs: ohne
 *  diesen Schritt liegt jedes Fenster-Bild ueber dem 400-KB-Budget des Bild-Standards.
 *  Exit 99 = Zielqualitaet nicht erreichbar; dann bleibt das Original stehen. */
function compress(name: string): string {
  const datei = join(OUT, name);
  const vorher = statSync(datei).size;
  try {
    execFileSync("pngquant", ["--quality", "82-98", "--speed", "1", "--force", "--output", datei, datei], { stdio: "pipe" });
  } catch (e) {
    const fehler = e as { status?: number; code?: string };
    if (fehler.status === 99 || fehler.code === "ENOENT") return `${Math.round(vorher / 1024)} KB (unkomprimiert)`;
    throw e;
  }
  const kb = Math.round(statSync(datei).size / 1024);
  return `${kb} KB${kb > 400 ? "  ⚠ ueber dem Budget von 400 KB" : ""}`;
}

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;

if (args.includes("--setup")) {
  const vaultDir = stagingVaultDir(VAULT_NAME);
  for (const zeile of buildVault({
    repoRoot: REPO, vaultDir, fixtureDir: join(REPO, "docs/images/fixture"), pluginId: PLUGIN_ID,
  })) console.log("· " + zeile);
  console.log(`\nVault: ${vaultDir}`);
  console.log("Jetzt die Zweitinstanz (neu) starten — der Vault wird erst beim Start gelesen (Rezept im Kopf dieser Datei).");
  process.exit(0);
}

/** Die Vorschau oeffnen und warten, bis wirklich Folien darin stehen. Der Blattwechsel
 *  allein beweist nichts: die View existiert, bevor sie gerendert hat.
 *
 *  Das Aufklappen ist kein Kosmetik-Schritt: `activatePreview()` legt die View in die
 *  RECHTE Sidebar (`getRightLeaf`). Ist die zu, entsteht ein Bild der blossen Notiz —
 *  fehlerfrei, vollstaendig, und ohne das Plugin darin. Genau so lief der erste Versuch. */
async function openPreview(cdp: Cdp, note: string): Promise<void> {
  if (!(await openExisting(cdp, note, "source"))) throw new Error(`Notiz fehlt im Vault: ${note}`);
  await cdp.evaluate(`await app.commands.executeCommandById("${PLUGIN_ID}:open-preview");`);
  await cdp.evaluate(`
    const rechts = app.workspace.rightSplit;
    if (rechts) {
      if (rechts.collapsed) rechts.expand();
      // Seit 1.15.1 schreibt das Ausklappen am Ende die alte Breite zurueck (gemessen 2026-12-22): erst danach setzen.
      await new Promise((r) => setTimeout(r, 800));
      // Breit genug, dass die Folie mehr als eine Briefmarke ist; die Vorschau skaliert
      // das Deck auf die Blattbreite.
      if (typeof rechts.setSize === "function") rechts.setSize(640);
      rechts.containerEl.style.width = "640px";
    }
    await new Promise((r) => setTimeout(r, 900));
  `);
  // Die Vorschau hat keinen Listener auf den Notizwechsel — sie zeigt weiter das zuletzt
  // gerenderte Deck, bis jemand "Refresh" drueckt. Ohne diesen Aufruf nahm der Lauf fuer
  // "Overflow example" (1 Folie) das Deck von "Quarterly Review" (5 Folien) auf und meldete
  // dabei Erfolg. Das ist derselbe Weg, den der Refresh-Knopf der Toolbar nimmt.
  await cdp.evaluate(`
    const leaf = app.workspace.getLeavesOfType(${JSON.stringify(VIEW_TYPE)})[0];
    if (leaf && typeof leaf.view.refresh === "function") await leaf.view.refresh();
    await new Promise((r) => setTimeout(r, 600));
  `);
  const folien = await pollUntil<number>(cdp, `
    const leaf = app.workspace.getLeavesOfType(${JSON.stringify(VIEW_TYPE)})[0];
    if (!leaf) return 0;
    const frame = leaf.view.containerEl.querySelector("iframe.sd-deck-iframe");
    if (!frame || !frame.contentDocument) return 0;
    return frame.contentDocument.querySelectorAll(".sd-slide").length;
  `, 25_000);
  if (!folien) throw new Error("Vorschau zeigt keine Folien");
  console.log(`  Vorschau steht (${folien} Folien)`);
}

async function diagnose(cdp: Cdp): Promise<string> {
  return cdp.evaluate<string>(`
    const leaf = app.workspace.getLeavesOfType(${JSON.stringify(VIEW_TYPE)})[0];
    const frame = leaf && leaf.view.containerEl.querySelector("iframe.sd-deck-iframe");
    return JSON.stringify({
      vault: app.vault.getName(),
      datei: app.workspace.getActiveFile() ? app.workspace.getActiveFile().path : null,
      vorschau: Boolean(leaf),
      folien: frame && frame.contentDocument ? frame.contentDocument.querySelectorAll(".sd-slide").length : 0,
      warnungen: leaf ? leaf.view.containerEl.querySelectorAll(".sd-warn").length : 0,
      pluginAn: Boolean(app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]),
    });
  `);
}

/** Box vom Container-Anfang bis zum unteren Rand seines LETZTEN Kindes. `boxOf` misst den
 *  Container, und dessen Hoehe ist die des sichtbaren Ausschnitts, nicht die des Inhalts. */
async function cdpBoxOfLast(cdp: Cdp, selector: string) {
  const raw = await cdp.evaluate<string | null>(`
    const el = [...document.querySelectorAll(${JSON.stringify(selector)})]
      .find((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; });
    if (!el) return null;
    const kinder = [...el.children];
    if (!kinder.length) return null;
    const r = el.getBoundingClientRect();
    const letzte = kinder[kinder.length - 1].getBoundingClientRect();
    // NICHT max(Containerhoehe, Inhalt): im simulierten hohen Fenster ist der Container
    // so hoch wie die Simulation, und der Ausschnitt bekommt unten einen Streifen Leere
    // (schwarz, weil ausserhalb des gemalten Bereichs). Der Inhalt entscheidet, nie der
    // Rahmen — dieselbe Falle wie der tote Weissraum, nur eine Ebene frueher.
    return JSON.stringify({ x: r.x, y: r.y, width: r.width, height: letzte.bottom - r.y + 16 });
  `);
  return raw ? (JSON.parse(raw) as { x: number; y: number; width: number; height: number }) : null;
}

const SHOTS: Record<string, (cdp: Cdp) => Promise<string>> = {
  // Das Bild, das dieses Plugin erklaert: die Notiz links, ihre Projektion rechts.
  "preview-pane.png": async (cdp) => {
    await setWindowSize(cdp, WINDOW[0], WINDOW[1]);
    await closeExtraLeaves(cdp);
    await openPreview(cdp, "Quarterly Review.md");
    return writeShot(cdp, "preview-pane.png", await capture(cdp), SHOT_OPTS);
  },

  // Fit-or-warn: die Folie wird markiert, nicht stumm beschnitten.
  "overflow-warning.png": async (cdp) => {
    await setWindowSize(cdp, WINDOW[0], WINDOW[1]);
    await closeExtraLeaves(cdp);
    await openPreview(cdp, "Overflow example.md");
    const warn = await pollUntil<number>(cdp, `
      const leaf = app.workspace.getLeavesOfType(${JSON.stringify(VIEW_TYPE)})[0];
      return leaf ? leaf.view.containerEl.querySelectorAll(".sd-warn").length : 0;
    `, 15_000);
    if (!warn) throw new Error("keine Overflow-Warnung erschienen");
    console.log(`  ${warn} Warnung(en)`);
    // Bis zum Ende des DECKS klippen, nicht bis zum Ende des Blattes: darunter liegt nur
    // leerer Panel-Grund, und der bestuende jede Formpruefung als "Teil der Oberflaeche".
    // Die Hub-Tableiste gehoert mit ins Bild: ohne sie beginnt der Ausschnitt mitten in
    // ihrer Unterkante und laesst einen angeschnittenen Streifen stehen.
    const box = await boxAround(cdp, [".okit-hub-tabs", ".sd-toolbar", ".sd-warnings", ".sd-deck-host"], 8);
    if (!box) throw new Error("Vorschau-Blatt nicht sichtbar");
    // Kein Vorschaubild: H/B 0.95 liegt unter der 1.6-Grenze, das Bild wird inline gezeigt.
    return writeShot(cdp, "overflow-warning.png", await capture(cdp, box), SHOT_OPTS);
  },
};

// Die Einstellungen sind in Obsidian 1.13 ein EIGENES Fenster (url about:blank, Titel
// lokalisiert) — deshalb ueber die Sache waehlen, nicht ueber den Titel: das Fenster
// OHNE Workspace ist das Einstellungsfenster.
async function settingsShot(workspace: Cdp): Promise<string> {
  // Die Kontextzeile (obsidian-kit 0.56.0) steht nur unter einer Zeile MIT Modell. Modell und Kontext liefert der Stub, nicht der LM Studio
  // des Rechners: sonst haengt das Bild daran, was dort gerade geladen ist. Danach wird der Vorzustand zurueckgeschrieben.
  // Ein offenes Einstellungsfenster (Rest eines abgebrochenen Laufs) haelt seinen alten Aufbau — erst schliessen.
  await schliesseEinstellungen(workspace);
  await new Promise((r) => setTimeout(r, 500));
  const stub = await startLlmStub({ models: ["qwen2.5-coder-7b"], kontext: { geladen: 32768 } });
  const stubUrl = `http://127.0.0.1:${stub.port}`;
  const vorher = await workspace.evaluate<string>(`
    const plugin = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    const vorher = JSON.stringify(plugin.settings.llmEndpoints);
    plugin.settings.llmEndpoints = [{ url: ${JSON.stringify(stubUrl)}, model: "qwen2.5-coder-7b" }];
    plugin.llm.invalidate();
    return vorher;
  `);
  await workspace.evaluate(`
    app.setting.open();
    app.setting.openTabById(${JSON.stringify(PLUGIN_ID)});
  `);
  await new Promise((r) => setTimeout(r, 1200));
  const settings = (await attachTo("settings", PORT, VAULT_NAME)) ?? workspace;
  // Der Tab ist hoeher als das Fenster und scrollt. Ohne simulierte Fensterhoehe endet das
  // Bild mitten in den Einstellungen — vollstaendig aussehend, weil unten sauber abgesetzt,
  // und trotzdem ohne die halbe Seite (hier fehlten Themes-Ordner oeffnen, Theme
  // exportieren, Ordner ausblenden, eigenes CSS).
  // Die Hoehe wird gemessen: eine feste Zahl war zweimal zu klein (1900 bis 2026-09-19, 3400 bis 2026-12-25), der Tab waechst, und
  // was unter dem simulierten Fenster liegt, wird ohne Fehler schwarz.
  const tabEnde = async (): Promise<number> => { const b = await cdpBoxOfLast(settings, ".vertical-tab-content"); return b ? Math.ceil(b.y + b.height) : 0; };
  const hoehe = (await withMetrics(settings, 1100, 1000, async () => { await new Promise((r) => setTimeout(r, 700)); return tabEnde(); })) + 40;
  const png = await withMetrics(settings, 1100, hoehe, async () => {
    await new Promise((r) => setTimeout(r, 700));
    // Nur die Anzeige: im Bild steht die Vorgabe des Plugins, nicht der Zufallsport des Stubs.
    await settings.evaluate(`
      for (const i of document.querySelectorAll("input")) if (i.value.startsWith(${JSON.stringify(stubUrl)})) i.value = "http://localhost:1234";
      return true;
    `);
    // Bis zum LETZTEN Kind klippen, nicht auf den Container: dessen Box endet am
    // sichtbaren Bereich, der Inhalt geht darueber hinaus.
    const box = await cdpBoxOfLast(settings, ".vertical-tab-content");
    if (!box || box.y + box.height > hoehe) throw new Error(`Einstellungen passen nicht ins simulierte Fenster: Ende bei ${await tabEnde()} px, Fenster ${hoehe} px`);
    return capture(settings, box);
  });
  const hinweis = await writeShot(settings, "settings.png", png, { ...SHOT_OPTS, thumb: true });
  if (settings !== workspace) settings.close();
  await schliesseEinstellungen(workspace);
  await workspace.evaluate(`
    const plugin = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
    plugin.settings.llmEndpoints = JSON.parse(${JSON.stringify(vorher)});
    plugin.llm.invalidate();
    return true;
  `);
  await stub.stop();
  return hinweis;
}

const vaultDir = stagingVaultDir(VAULT_NAME);
if (!existsSync(vaultDir)) throw new Error(`Aufnahme-Vault fehlt: ${vaultDir}\nErst: npm run shots:obsidian -- --setup`);

if (!Number.isInteger(PORT) || PORT <= 0) throw new Error("--port <port> ist Pflicht (Zweitinstanz, siehe Kopf dieser Datei); kein Standardport.");
const cdp = await Cdp.attach(PORT, VAULT_NAME);
// Frisches Profil: Vertrauensdialog, Restricted Mode, Plugin laden, Aufnahmesprache (sonst zeigt jedes Bild den Dialog und das Plugin fehlt).
const vor = await bereiteInstanzVor(cdp, { pluginIds: [PLUGIN_ID], nurVault: VAULT_NAME, sprache: "en" });
console.log(`Instanz: ${vor.hinweis}`);
if (vor.sprachePasst === false) throw new Error(`Oberfläche nicht Englisch: ${vor.hinweis}`);
// Anders als gui-smoke.ts schreibt dieses Rezept nie in `settings`/`saveSettings` und stubt
// keinen fremden Plugin-Slot — es oeffnet Panes und macht Screenshots gegen die dedizierte
// Aufnahme-Vault. Ein fehlender Handler ist deshalb fuer sich kein Befund (Dach-Task „Kein
// GUI-Smoke-Treiber raeumt bei Ctrl-C auf"): es gibt keinen geteilten Zustand, den ein
// Abbruch beschaedigen koennte. Trotzdem ergaenzt, fuer denselben sauberen cdp.close() wie
// bei einem normalen Abschluss — eine offene WebSocket-Verbindung ist harmlos, aber unnoetig.
let signalCleanupRunning = false;
const onAbortSignal = (signal: NodeJS.Signals): void => {
  if (signalCleanupRunning) return;
  signalCleanupRunning = true;
  console.log(`\n\nAbbruch durch ${signal}.`);
  cdp.close();
  process.exit(130);
};
process.on("SIGINT", onAbortSignal);
process.on("SIGTERM", onAbortSignal);

try {
  const namen = only ? [only.endsWith(".png") ? only : `${only}.png`] : [...Object.keys(SHOTS), "settings.png"];
  for (const name of namen) {
    try {
      const hinweis = name === "settings.png" ? await settingsShot(cdp) : await SHOTS[name](cdp);
      console.log(`✓ ${hinweis} → ${compress(name)}`);
    } catch (e) {
      // Ein Fehlschlag beendet den Lauf nicht — aber er meldet den Zustand, statt nur
      // "fehlgeschlagen" zu sagen. Diese Zeile ersetzt das Raten (nicht den Blick).
      console.log(`✗ ${name}: ${e instanceof Error ? e.message : String(e)}`);
      console.log(`  Zustand: ${await diagnose(cdp)}`);
    }
  }
} finally {
  cdp.close();
  process.off("SIGINT", onAbortSignal);
  process.off("SIGTERM", onAbortSignal);
}
