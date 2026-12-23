/**
 * Aufnahmen fuer die Store-Bilder und den README-Clip (clipwerk): Obsidian im dunklen Standard-Theme, die Folien in ihren eingebauten Themes.
 * Die README-Bilder bleiben bei `shots.mjs` und `shots-obsidian.ts`. Vertrag: `docs/images/README.md` § Store listing.
 * Gemeinsame Schritte (dunkel, Herkunft, Bild samt JSON, Sequenz): `tools/obsidian-cdp/` im Dach.
 *
 * ```bash
 * npm run build && npm run shots -- --setup
 * # Zweitinstanz mit eigenem Profil und Port starten, CDP-Lock holen (Kopf von `shots-obsidian.ts`), Arbeitsbaum committet
 * npm run listing -- --port <port> [--only tippen-zu-folie,ergebnis]
 * ```
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, env, exit } from "node:process";

import { type Cdp, attachTo, bereiteInstanzVor, closeExtraLeaves, openExisting, pollUntil, requireVisible } from "../../../tools/obsidian-cdp/cdp.js";
import { mobilAus, mobilEin } from "../../../tools/obsidian-cdp/chat-layout.js";
import { dunkelBereit, herkunftAus, nimmMotiv, schriftAn, schriftImRahmen, sequenzSchrift, type Herkunft, type Motiv } from "../../../tools/obsidian-cdp/listing.js";
import type { Schritt } from "../../../tools/obsidian-cdp/sequenz.js";
import { aufnehmen, ergebnisSchreiben } from "../../../tools/obsidian-cdp/sequenz-aufnahme.js";
import { capture, type Rect } from "../../../tools/obsidian-cdp/shot.js";
import { stagingVaultDir } from "../../../tools/obsidian-cdp/vault.js";

const PLUGIN_ID = "slide-deck";
const VIEW = "slide-deck-hub";
const OUT_DIR = "out/listing";
const FIXTURE = "docs/images/fixture/listing";
const TELEFON: Rect = { x: 0, y: 0, width: 440, height: 956 };
const RAHMEN = "iframe.sd-deck-iframe:not(.sd-iso-frame-offscreen)";
const SEQUENZ = "tippen-zu-folie";
/** Die Zeile, die im Clip getippt wird. */
const TITEL = "Project Stratos";
const ZEILE = `## ${TITEL}`;
/** Titelbild der Folien, KI-erzeugt (Herkunft: `docs/images/README.md`). */
const BILD = "stratos.jpg";
/** Clip: Folie 500 CSS-Pixel breit (16:9), Ausschnitt 830 breit, `fuss` leerer Grund unter der Folie als Platz fuer die Ansage in clipwerk; die Kommentarzeile der Notiz passt links daneben, der Folientitel bleibt ueber 26 px. */
const CLIP = { folie: 500, breite: 830, fuss: 100 };
const NOTIZEN = ["Stratos launch.md", "Project Stratos.md", "Stratos cover.md", "Max altitude.md", "Stratos quote.md", "Stratos mission.md"];
const EDITOR_ZEILE = ".workspace-split.mod-root .cm-line";

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const fixture = (name: string): string => readFileSync(join(cwd(), FIXTURE, name), "utf-8");

/** Alles, was die Vorschau gerade zeigt, als Ausdruck im Renderer: `blatt`, `rahmen`, `deck` (Dokument im iframe). */
const VORSCHAU = `
  const blatt = app.workspace.getLeavesOfType(${JSON.stringify(VIEW)})[0];
  const rahmen = blatt && blatt.view.containerEl.querySelector(${JSON.stringify(RAHMEN)});
  const deck = rahmen && rahmen.contentDocument;
`;

async function schreibe(cdp: Cdp, name: string, text: string): Promise<void> {
  const steht = await cdp.evaluate<boolean>(`
    const f = app.vault.getAbstractFileByPath(${JSON.stringify(name)});
    if (f) await app.vault.modify(f, ${JSON.stringify(text)}); else await app.vault.create(${JSON.stringify(name)}, ${JSON.stringify(text)});
    await new Promise((r) => setTimeout(r, 600));
    return (await app.vault.read(app.vault.getAbstractFileByPath(${JSON.stringify(name)}))) === ${JSON.stringify(text)};
  `);
  if (!steht) throw new Error(`${name} steht nicht im Vault`);
}

/** Das Titelbild liegt als Datei im Fixture; der Vault muss es indiziert haben, sonst zeigt die Folie eine Warnung. */
async function legeBild(cdp: Cdp): Promise<void> {
  copyFileSync(join(cwd(), FIXTURE, BILD), join(stagingVaultDir(PLUGIN_ID), BILD));
  if (!(await pollUntil<boolean>(cdp, `return !!app.vault.getAbstractFileByPath(${JSON.stringify(BILD)});`, 15_000, 250))) throw new Error(`${BILD} steht nicht im Vault`);
}

/** Folien in Fensterkoordinaten. */
const folien = (cdp: Cdp): Promise<Rect[]> => cdp.evaluate<Rect[]>(`
  ${VORSCHAU}
  if (!deck) return [];
  const r = rahmen.getBoundingClientRect();
  const z = parseFloat(rahmen.style.zoom) || 1;
  return [...deck.querySelectorAll(".sd-slide")].map((s) => { const b = s.getBoundingClientRect(); return { x: r.x + b.x * z, y: r.y + b.y * z, width: b.width * z, height: b.height * z }; });
`);

/** Wartet auf `anzahl` Folien ohne Warnzeile; eine Warnung oder eine falsche Zahl ist rot. */
async function wartenAufFolien(cdp: Cdp, anzahl: number): Promise<void> {
  const da = await pollUntil<boolean>(cdp, `${VORSCHAU} return !!deck && deck.querySelectorAll(".sd-slide").length === ${anzahl} && [...deck.images].every((b) => b.complete && b.naturalWidth > 0) && rahmen.getBoundingClientRect().height > 10;`, 20_000, 250);
  const stand = await cdp.evaluate<{ folien: number; text: string }>(`
    ${VORSCHAU}
    return { folien: deck ? deck.querySelectorAll(".sd-slide").length : 0, text: blatt ? [...blatt.view.containerEl.querySelectorAll(".sd-warn, .sd-message")].map((e) => e.textContent).join(" ").trim() : "keine Vorschau" };
  `);
  if (!da || stand.text !== "") throw new Error(`Vorschau: ${stand.folien} statt ${anzahl} Folien${stand.text ? `, Meldung "${stand.text}"` : ""}`);
  await sleep(500);
}

/**
 * Desktop-Buehne: links das Notizblatt, rechts die Vorschau in der Seitenleiste, Zoom 1. `folie` ist die Breite einer Folie, `editor` die des Notizblatts,
 * `hoehe` die des Fensters; alles so, wie man Fenster und Seitenleiste mit der Maus ziehen kann.
 */
async function buehne(cdp: Cdp, o: { folie: number; editor: number; hoehe: number }): Promise<void> {
  const ist = await cdp.evaluate<{ folie: number; editor: number; hoehe: number }>(`
    const { remote, webFrame } = window.require("electron");
    webFrame.setZoomFactor(1);
    const win = remote.getCurrentWindow();
    win.setMinimumSize(200, 200);
    app.workspace.leftSplit.collapse();
    const rechts = app.workspace.rightSplit;
    if (rechts.collapsed) rechts.expand();
    // Das Ausklappen schreibt am Ende die alte Breite zurueck: erst danach setzen.
    await new Promise((r) => setTimeout(r, 900));
    const messen = () => {
      ${VORSCHAU}
      const flaeche = blatt.view.containerEl.querySelector(".sd-deck");
      return { folie: flaeche.clientWidth - 16, editor: app.workspace.getMostRecentLeaf(app.workspace.rootSplit).view.contentEl.getBoundingClientRect().width, hoehe: window.innerHeight };
    };
    for (let i = 0; i < 6; i++) {
      const m = messen();
      const ds = ${o.folie} - m.folie, de = ${o.editor} - m.editor, dh = ${o.hoehe} - m.hoehe;
      if (Math.abs(ds) < 1 && Math.abs(de) < 1 && Math.abs(dh) < 1) break;
      const [w, h] = win.getSize();
      win.setSize(Math.round(w + ds + de), Math.round(h + dh));
      if (Math.abs(ds) >= 1) {
        const breite = rechts.containerEl.getBoundingClientRect().width + ds;
        rechts.setSize(breite);
        rechts.containerEl.style.width = breite + "px";
      }
      await new Promise((r) => setTimeout(r, 600));
    }
    return messen();
  `);
  const ab = (["folie", "editor", "hoehe"] as const).filter((k) => Math.abs(ist[k] - o[k]) > 2);
  if (ab.length > 0) throw new Error(`Buehne: ${ab.map((k) => `${k} ${Math.round(ist[k])} statt ${o[k]}`).join(", ")}`);
  await sleep(500);
}

async function vorschauOeffnen(cdp: Cdp): Promise<void> {
  await cdp.evaluate(`await app.commands.executeCommandById("${PLUGIN_ID}:open-preview"); await new Promise((r) => setTimeout(r, 900)); return true;`);
}

/** Nur zum Aufbau: die Vorschau auf die aktive Notiz setzen. In der Sequenz faellt das nach dem Aufbau nie, dort folgt sie von selbst. */
const neuZeichnen = (cdp: Cdp): Promise<unknown> => cdp.evaluate(`${VORSCHAU} await blatt.view.refresh(); return true;`);

/** Notiz schreiben, im Editor oeffnen, Vorschau daneben (Desktop) oder als Schublade (Telefon). */
async function zeige(cdp: Cdp, name: string, o: { mobil: boolean; anzahl: number; folie?: number; editor?: number; hoehe?: number; text?: string }): Promise<void> {
  await schreibe(cdp, name, o.text ?? fixture(name));
  if (o.mobil) await cdp.evaluate(`app.workspace.rightSplit.collapse(); await new Promise((r) => setTimeout(r, 500)); return true;`);
  if (!(await openExisting(cdp, name, "source"))) throw new Error(`Notiz fehlt: ${name}`);
  await vorschauOeffnen(cdp);
  if (!o.mobil) await buehne(cdp, { folie: o.folie ?? 360, editor: o.editor ?? 400, hoehe: o.hoehe ?? 860 });
  await neuZeichnen(cdp);
  await wartenAufFolien(cdp, o.anzahl);
  if (!o.mobil) return;
  const sichtbar = await cdp.evaluate<boolean>(`
    ${VORSCHAU}
    const r = rahmen.getBoundingClientRect();
    return !app.workspace.rightSplit.collapsed && r.left >= -1 && r.left < window.innerWidth / 2;
  `);
  if (!sichtbar) throw new Error("am Telefon steht die Vorschau nicht im Bild");
}

/** Nur der Editor mit `name`, die Vorschau zu. Liefert den Ausschnitt ueber den Zeilen ab der ersten beschriebenen. */
async function quelltext(cdp: Cdp, mobil: boolean, name: string): Promise<Rect> {
  await schreibe(cdp, name, fixture(name));
  await cdp.evaluate(`app.workspace.rightSplit.collapse(); app.workspace.leftSplit.collapse(); await new Promise((r) => setTimeout(r, 600)); return true;`);
  if (!(await openExisting(cdp, name, "source"))) throw new Error(`Notiz fehlt: ${name}`);
  await sleep(700);
  // Ohne Fokus steht kein Schreibcursor im Standbild.
  await cdp.evaluate(`document.activeElement && document.activeElement.blur(); return true;`);
  if (mobil) return TELEFON;
  await cdp.evaluate(`
    window.require("electron").webFrame.setZoomFactor(1);
    const win = window.require("electron").remote.getCurrentWindow();
    win.setMinimumSize(200, 200);
    win.setSize(520, 640);
    await new Promise((r) => setTimeout(r, 700));
    return true;
  `);
  const box = await cdp.evaluate<Rect | null>(`
    const zeilen = [...document.querySelectorAll(${JSON.stringify(EDITOR_ZEILE)})];
    const beschrieben = zeilen.filter((z) => z.textContent.trim() !== "");
    if (beschrieben.length === 0) return null;
    const a = beschrieben[0].getBoundingClientRect(), b = beschrieben.at(-1).getBoundingClientRect();
    return { x: a.x - 16, y: a.y - 16, width: 400, height: Math.max(b.bottom - a.y + 32, 280) };
  `);
  if (!box) throw new Error("vorher: kein Text im Editor");
  return box;
}

/** Genau die einzige Folie, ohne Grund daneben. */
async function eineFolie(cdp: Cdp, mobil: boolean, name: string): Promise<Rect> {
  await zeige(cdp, name, { mobil, anzahl: 1, folie: 360, hoehe: 860 });
  if (mobil) return TELEFON;
  const [f] = await folien(cdp);
  if (!f) throw new Error("keine Folie");
  return { x: f.x + 1, y: f.y + 1, width: f.width - 2, height: f.height - 2 };
}

/** Die Vorschauspalte von den Reitern bis unter die `bis`-te Folie. */
async function spalte(cdp: Cdp, bis: number): Promise<Rect> {
  const box = await cdp.evaluate<Rect>(`${VORSCHAU} const r = blatt.view.contentEl.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height };`);
  const f = (await folien(cdp))[bis - 1];
  if (!f) throw new Error(`Folie ${bis} fehlt`);
  const unten = f.y + f.height + 16;
  // Die Deckflaeche endet ueber dem Fensterrand und rollt: was darunter liegt, ist im Bild abgeschnitten.
  const sicht = await cdp.evaluate<number>(`${VORSCHAU} return blatt.view.containerEl.querySelector(".sd-deck").getBoundingClientRect().bottom;`);
  if (f.y + f.height > sicht + 1) throw new Error(`Folie ${bis} ist unten abgeschnitten, ${Math.ceil(f.y + f.height - sicht)} px fehlen`);
  if (unten > box.y + box.height + 1) throw new Error(`Folie ${bis} ragt unten aus dem Fenster`);
  return { ...box, height: unten - box.y };
}

async function ergebnis(cdp: Cdp, mobil: boolean): Promise<Rect> {
  await zeige(cdp, "Project Stratos.md", { mobil, anzahl: 4, folie: 400, editor: 400, hoehe: 860, text: `---\ntheme: kogane\n---\n${fixture("Project Stratos.md")}` });
  if (mobil) return TELEFON;
  // Von der Notiz bis zum rechten Rand der Vorschau, damit clipwerk beides waehlen kann.
  const rechts = await spalte(cdp, 2);
  const links = await cdp.evaluate<number>(`return app.workspace.getMostRecentLeaf(app.workspace.rootSplit).view.contentEl.getBoundingClientRect().x;`);
  return { x: links, y: rechts.y, width: rechts.x + rechts.width - links, height: rechts.height };
}

/** Ein Theme in der Liste probieren: die Folien wechseln, „unsaved“ und „Set“ erscheinen. Die Liste selbst ist ein Systemmenue und wird nicht gezeigt. */
async function bedienung(cdp: Cdp, mobil: boolean): Promise<Rect> {
  await zeige(cdp, "Project Stratos.md", { mobil, anzahl: 4, folie: 260, editor: 400, hoehe: 860 });
  await cdp.evaluate(`
    ${VORSCHAU}
    const liste = blatt.view.containerEl.querySelector("select.sd-toolbar-theme");
    liste.value = "crimson-dark";
    liste.dispatchEvent(new Event("change"));
    return true;
  `);
  // #0f0808 ist der Folienhintergrund von crimson-dark: erst dann steht das neue Deck.
  const da = await pollUntil<boolean>(cdp, `
    ${VORSCHAU}
    const set = blatt.view.containerEl.querySelector(".sd-toolbar-set");
    const folie = deck && deck.querySelector(".sd-slide");
    return !!folie && !!blatt.view.containerEl.querySelector(".sd-source-dirty") && set.getBoundingClientRect().width > 1
      && deck.defaultView.getComputedStyle(folie).backgroundColor === "rgb(15, 8, 8)";
  `, 15_000, 250);
  if (!da) throw new Error("bedienung: crimson-dark, „unsaved“ und „Set“ stehen nicht in der Vorschau");
  // Ein Systemmenue schneidet seinen Text stumm ab; der Name des Themes muss ganz im Feld stehen.
  const fehlt = await cdp.evaluate<number>(`
    ${VORSCHAU}
    const liste = blatt.view.containerEl.querySelector("select.sd-toolbar-theme");
    const stil = getComputedStyle(liste);
    const stift = document.createElement("canvas").getContext("2d");
    stift.font = stil.font || stil.fontSize + " " + stil.fontFamily;
    return stift.measureText(liste.selectedOptions[0].text).width - (liste.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight));
  `);
  if (fehlt > 0) throw new Error(`bedienung: der Name des Themes ist um ${Math.ceil(fehlt)} px abgeschnitten`);
  await sleep(500);
  return mobil ? TELEFON : spalte(cdp, 2);
}

interface Vorlage { name: string; schrift: (cdp: Cdp) => Promise<number>; zustand: (cdp: Cdp, mobil: boolean) => Promise<Rect>; nur?: "desktop" }
const inFolie = (selektor: string) => (cdp: Cdp): Promise<number> => schriftImRahmen(cdp, RAHMEN, selektor);
const VORLAGEN: Vorlage[] = [
  { name: "ergebnis", schrift: inFolie(".sd-slide h1"), zustand: ergebnis },
  { name: "vorher", schrift: (cdp) => schriftAn(cdp, EDITOR_ZEILE), zustand: (cdp, mobil) => quelltext(cdp, mobil, "Stratos cover.md") },
  { name: "nachher", schrift: inFolie(".sd-slide h1"), zustand: (cdp, mobil) => eineFolie(cdp, mobil, "Stratos cover.md") },
  { name: "bedienung", schrift: (cdp) => schriftAn(cdp, ".sd-toolbar-source"), zustand: bedienung },
  { name: "kachel-titel", schrift: inFolie(".sd-slide h1"), zustand: (cdp, mobil) => eineFolie(cdp, mobil, "Stratos cover.md") },
  { name: "kachel-zahl", schrift: inFolie(".sd-slide h1"), zustand: (cdp, mobil) => eineFolie(cdp, mobil, "Max altitude.md") },
  { name: "kachel-zitat", schrift: inFolie(".sd-slide blockquote"), zustand: (cdp, mobil) => eineFolie(cdp, mobil, "Stratos quote.md") },
  { name: "kachel-abschnitt", schrift: inFolie(".sd-slide h1"), zustand: (cdp, mobil) => eineFolie(cdp, mobil, "Stratos mission.md"), nur: "desktop" },
];

const motiv = (v: Vorlage, mobil: boolean): Motiv<Cdp> => ({
  name: mobil ? `${v.name}-mobil` : v.name, mobil, hauptstelle: "", schrift: v.schrift,
  async run(cdp) {
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1, buttons: 0 });
    return v.zustand(cdp, mobil);
  },
});
const MOTIVE: Motiv<Cdp>[] = [...VORLAGEN.map((v) => motiv(v, false)), ...VORLAGEN.filter((v) => v.nur !== "desktop").map((v) => motiv(v, true))];

interface Lage { kopfOben: number; kopfLinks: number; letzteUnten: number; zeilenhoehe: number }
const editorLage = (cdp: Cdp): Promise<Lage | null> => cdp.evaluate<Lage | null>(`
  const zeilen = [...document.querySelectorAll(${JSON.stringify(EDITOR_ZEILE)})];
  const kopf = zeilen.find((z) => z.textContent.trim() !== "");
  if (!kopf) return null;
  const k = kopf.getBoundingClientRect();
  // Umgebrochene Zeilen verschieben alles darunter: die Kommentarzeile ist die laengste und muss einzeilig bleiben.
  if (k.height > zeilen.at(-1).getBoundingClientRect().height * 1.5) return null;
  return { kopfOben: k.y, kopfLinks: k.x, letzteUnten: zeilen.at(-1).getBoundingClientRect().bottom, zeilenhoehe: zeilen.at(-1).getBoundingClientRect().height };
`);

/**
 * Die Sequenz fuer den Clip: den Titel tippen, er erscheint ohne jeden Klick auf der Folie ueber dem Bild. Ausgeschnitten sind die Zeilen der Notiz und die Folie
 * auf gleicher Hoehe; Leerzeilen davor schieben sie dorthin. Schreibt erst, wenn die Folie die Zeile zeigt und die Datei sie traegt.
 */
async function sequenz(cdp: Cdp, herkunft: Herkunft): Promise<string> {
  const name = "Stratos launch.md";
  const vorlage = fixture(name);
  const mitLeerzeilen = (n: number): string => `${"\n".repeat(n)}${vorlage}`;
  let editor = 400;
  const aufbau = { mobil: false, anzahl: 1, folie: CLIP.folie, editor, hoehe: 760 };
  await zeige(cdp, name, aufbau);
  const messe = async (): Promise<{ lage: Lage; folie: Rect }> => {
    const lage = await editorLage(cdp);
    const [folie] = await folien(cdp);
    if (!lage || !folie) throw new Error("Sequenz: Editor oder Folie fehlt");
    return { lage, folie };
  };
  let { lage, folie } = await messe();
  const leer = Math.max(0, Math.round((folie.y + 16 - lage.kopfOben) / lage.zeilenhoehe));
  await zeige(cdp, name, { ...aufbau, text: mitLeerzeilen(leer) });
  ({ lage, folie } = await messe());
  editor += CLIP.breite - (folie.x + folie.width + 8 - (lage.kopfLinks - 16));
  await buehne(cdp, { folie: CLIP.folie, editor: Math.round(editor), hoehe: 760 });
  await wartenAufFolien(cdp, 1);
  ({ lage, folie } = await messe());
  const clip: Rect = { x: lage.kopfLinks - 16, y: folie.y - 2, width: folie.x + folie.width + 8 - (lage.kopfLinks - 16), height: folie.height + 4 + CLIP.fuss };
  if (Math.abs(clip.width - CLIP.breite) > 4) throw new Error(`Sequenz: Ausschnitt ${Math.round(clip.width)} statt ${CLIP.breite} breit`);
  if (lage.kopfOben < clip.y || lage.letzteUnten > clip.y + clip.height) throw new Error(`Sequenz: die Zeilen der Notiz stehen nicht auf Hoehe der Folie (${JSON.stringify({ lage, clip })})`);

  const titel = `deck.querySelector(".sd-slide h1")`;
  const bereit = await cdp.evaluate<boolean>(`
    ${VORSCHAU}
    if (${titel} || !deck.querySelector("img.sd-cover-media")) return false;
    const notiz = app.workspace.getMostRecentLeaf(app.workspace.rootSplit);
    app.workspace.setActiveLeaf(notiz, { focus: true });
    const ed = notiz.view.editor;
    ed.setCursor({ line: ed.lastLine(), ch: 0 });
    ed.focus();
    const m = window.__sdClip = { letzte: 0, da: 0 };
    m.ref = app.workspace.on("editor-change", () => { m.letzte = performance.now(); });
    const jeBild = () => {
      if (window.__sdClip !== m) return;
      const b = app.workspace.getLeavesOfType(${JSON.stringify(VIEW)})[0];
      const f = b && b.view.containerEl.querySelector(${JSON.stringify(RAHMEN)});
      if (f && f.contentDocument && f.contentDocument.body.textContent.includes(${JSON.stringify(TITEL)})) m.da = performance.now();
      else requestAnimationFrame(jeBild);
    };
    requestAnimationFrame(jeBild);
    await new Promise((r) => setTimeout(r, 300));
    return ed.getLine(ed.lastLine()) === "" && ed.hasFocus();
  `);
  if (!bereit) throw new Error("Sequenz: Ausgangszustand stimmt nicht (Folie mit Bild und ohne Titel, Cursor auf der leeren letzten Zeile)");

  const schritte: Schritt[] = [
    { key: ZEILE, kind: "text", target: "notiz", halt: 0.1 },
    {
      key: "folie", kind: "key", target: "vorschau", halt: 0.8,
      aktion: async ({ evaluate }) => {
        for (let i = 0; i < 80; i++) {
          if (await evaluate<boolean>(`${VORSCHAU} return !!deck && !!${titel} && ${titel}.textContent.trim() === ${JSON.stringify(TITEL)} && !!deck.querySelector("img.sd-cover-media");`)) { await sleep(400); return; }
          await sleep(100);
        }
        throw new Error("die Folie zeigt den getippten Titel nicht");
      },
    },
  ];
  try {
    const dpr = await cdp.evaluate<number>("return window.devicePixelRatio;");
    const herk: Record<string, unknown> = { ...herkunft, license: "AGPL-3.0-or-later", theme: "Standard dunkel (Obsidian), Folie kami", zoom: 1, inhalt: `Fixture ${name}, ${BILD} KI-erzeugt` };
    const e = await aufnehmen(cdp, SEQUENZ, schritte, { outDir: join(OUT_DIR, SEQUENZ), modus: "schritt", clip, scale: 3 / dpr, anschlag: 0.1, vorhalt: 0.8, herkunft: herk });
    const wartezeit = await cdp.evaluate<number | null>(`const m = window.__sdClip; return m.da ? Math.round(m.da - m.letzte) : null;`);
    if (wartezeit === null) throw new Error("Sequenz: keine Wartezeit gemessen");
    let text = "";
    for (let i = 0; i < 30 && !text.includes(ZEILE); i++) { await sleep(200); text = readFileSync(join(stagingVaultDir(PLUGIN_ID), name), "utf-8"); }
    if (!text.includes(ZEILE)) throw new Error("Sequenz: die getippte Zeile steht nicht in der Datei");
    const schrift = await sequenzSchrift(cdp, inFolie(".sd-slide h1"), e.pixel_je_css);
    const px = (r: Rect): number[] => [r.x - clip.x, r.y - clip.y, r.width, r.height].map((v) => Math.round(v * (e.pixel_je_css ?? 1)));
    const ende = await messe();
    // Stelle fuer die Ansage in clipwerk: die Zeilen der Notiz samt der Folie daneben; darunter bleibt der Fuss.
    const stelle = px({ x: clip.x, y: clip.y, width: clip.width, height: ende.folie.height + 10 });
    return ergebnisSchreiben(join(OUT_DIR, SEQUENZ), { ...e, ...schrift, herkunft: { ...herk, wartezeit_ms: wartezeit, folie: px(ende.folie), stelle } });
  } finally {
    await cdp.evaluate(`if (window.__sdClip) { app.workspace.offref(window.__sdClip.ref); delete window.__sdClip; } return true;`);
  }
}

/** Nur zur Fehlersuche: bei rotem Motiv ein Bild des ganzen Fensters nach `LISTING_DIAGNOSE` (ausserhalb des Repos). */
async function diagnose(cdp: Cdp, name: string): Promise<void> {
  if (!env.LISTING_DIAGNOSE) return;
  writeFileSync(join(env.LISTING_DIAGNOSE, `${name}.png`), await capture(cdp));
}

/** Der Vault muss den gebauten Stand des Arbeitsbaums tragen, sonst zeigt die Aufnahme ein anderes Plugin als der Commit. */
function standAbgleich(): string[] {
  const hash = (p: string): string => createHash("sha256").update(readFileSync(p)).digest("hex");
  return ["main.js", "manifest.json", "styles.css"].filter((datei) => {
    const dort = join(stagingVaultDir(PLUGIN_ID), ".obsidian", "plugins", PLUGIN_ID, datei);
    return !existsSync(datei) || !existsSync(dort) || hash(datei) !== hash(dort);
  });
}

async function main(): Promise<void> {
  const namen = [SEQUENZ, ...MOTIVE.map((m) => m.name)];
  if (argv.includes("--list")) { console.log(namen.join("\n")); return; }
  const port = Number(flag("--port"));
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("--port <1024-65535> ist Pflicht (Port der eigenen Zweitinstanz), es gibt keinen Standardport.");
  const nur = flag("--only")?.split(",");
  const unbekannt = (nur ?? []).filter((n) => !namen.includes(n));
  if (unbekannt.length > 0) throw new Error(`Unbekanntes Motiv ${unbekannt.join(", ")}; bekannt: ${namen.join(", ")}`);
  const dran = namen.filter((n) => !nur || nur.includes(n));
  const abweichend = standAbgleich();
  if (abweichend.length > 0) throw new Error(`Der Vault traegt einen anderen Stand als der Arbeitsbaum: ${abweichend.join(", ")} (npm run build && npm run shots -- --setup, Instanz neu starten).`);

  const haenge = async (): Promise<Cdp> => {
    const c = await attachTo("workspace", port, PLUGIN_ID);
    if (!c) throw new Error(`Kein Obsidian-Fenster mit dem Vault "${PLUGIN_ID}" auf Port ${port}.`);
    await requireVisible(c);
    const vor = await bereiteInstanzVor(c, { pluginIds: [PLUGIN_ID], nurVault: PLUGIN_ID, sprache: "en" });
    console.log(`Instanz: ${vor.hinweis}`);
    if (vor.sprachePasst === false) throw new Error(`Oberfläche nicht Englisch: ${vor.hinweis}`);
    return c;
  };
  let cdp = await haenge();
  let fehler = 0;
  let mobil = false;
  try {
    const herkunft = await herkunftAus(cdp, cwd(), PLUGIN_ID);
    const bereit = async (): Promise<void> => {
      // Quelltextmodus: im Bild steht das Markdown, das man tippt.
      await cdp.evaluate(`for (const [k, v] of [["showRibbon", false], ["readableLineLength", false], ["showInlineTitle", false], ["livePreview", false], ["spellcheck", false]]) app.vault.setConfig(k, v); app.workspace.updateOptions(); return true;`);
      await closeExtraLeaves(cdp).catch(() => undefined);
      await dunkelBereit(cdp, { zoom: 1, schriftPx: 18 });
    };
    await bereit();
    await legeBild(cdp);
    for (const name of dran) {
      try {
        if (name === SEQUENZ) {
          console.log(`  ✓ ${await sequenz(cdp, herkunft)}`);
          continue;
        }
        const m = MOTIVE.find((x) => x.name === name) as Motiv<Cdp>;
        if (m.mobil && !mobil) {
          mobil = true;
          cdp = await mobilEin(cdp, haenge, { dichte: 4, breite: TELEFON.width, hoehe: TELEFON.height });
          await bereit();
        }
        console.log(`  ✓ ${await nimmMotiv(cdp, m, { outDir: OUT_DIR, dichte: m.mobil ? 4 : 3, herkunft })}`);
      } catch (e) {
        fehler++;
        console.log(`  ✗ ${name}: ${(e as Error).message}`);
        await diagnose(cdp, name).catch(() => undefined);
      }
    }
  } finally {
    await cdp.evaluate(`
      app.workspace.rightSplit.collapse();
      for (const name of ${JSON.stringify([...NOTIZEN, BILD])}) { const f = app.vault.getAbstractFileByPath(name); if (f) await app.vault.delete(f); }
      app.vault.setConfig("livePreview", true);
      app.vault.setConfig("spellcheck", true);
      app.vault.setConfig("theme", "moonstone");
      return true;
    `).catch((e: Error) => { fehler++; console.log(`  ✗ Vault steht nicht wieder: ${e.message}`); });
    if (mobil) await mobilAus(cdp);
    cdp.close();
  }
  if (fehler > 0) throw new Error(`${fehler} Motiv(e) offen`);
  console.log("\nJetzt die Bilder ANSEHEN.");
}

main().then(() => exit(0), (e: Error) => { console.error(e.message); exit(1); });
