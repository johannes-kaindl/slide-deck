# Aufnahme-Vertrag — README-Bilder

Dieser Ordner hält die Bilder, die `README.md` und `README.de.md` einbetten. Diese Datei ist der **Vertrag** dafür: welche Bilder es gibt, was jedes zeigen muss, in welcher Klasse es steht — und wie man sie reproduzierbar neu aufnimmt.

Geprüft wird der Vertrag automatisch: `npm run shots:check` gleicht **Vertrag ↔ Dateien ↔ README-Einbettungen** in alle Richtungen ab. Ein Eintrag ohne Datei, eine Datei ohne Eintrag und eine Einbettung ohne Vertragszeile sind je ein Befund.

## Zwei Wege, und warum sie getrennt sind

Die Folien entstehen in `deck-core` — parsen, Theme auflösen, rendern, Fit messen. Obsidian kommt dabei nicht vor. Deshalb braucht die Mehrheit der Bilder **kein laufendes Obsidian**:

| Weg | Kommando | Was daraus entsteht |
|---|---|---|
| **A — Headless Chrome** | `npm run shots` | Alles, was nur Folien zeigt. Läuft überall, in Sekunden, ohne Vault. |
| **B — laufendes Obsidian (CDP)** | `npm run shots:obsidian` | Nur, was Obsidians eigene Oberfläche im Bild braucht. |

Weg A rendert durch **dieselbe Pipeline wie das Plugin** (`parseDeck` → `buildIsolatedDeck`), nicht durch einen Nachbau — ein Bild zeigt also, was der Nutzer sieht. Jedes Theme bekommt sein eigenes iframe, weil `deckCss` `.sd-slide` global deklariert und neun Themes auf einer Seite einander sonst überschreiben. Das ist derselbe Isolationsmechanismus, den Vorschau und Export benutzen.

## Die Bilder

| Datei | Klasse | referenziert von | muss zeigen |
|---|---|---|---|
| `hero-clip.webp` | hero-video | `README.md`, `README.de.md` | Der README-Clip aus clipwerk (`plugins/slide-deck`, gebaut mit `bin/plugin-stueck slide-deck`) aus der Aufnahme `tippen-zu-folie` (§ Store listing; Aufnahme-Commit `7c27a90`, Slide Deck 0.32.1, Obsidian 1.16.2): `## Project Stratos` wird getippt, der Titel erscheint auf der Folie, 528 ms nach der letzten Taste vollständig. Das Bild ist KI-erzeugt, die Unterschrift sagt es. 12 s. Jede Handlung wird angesagt, bevor sie geschieht. 1280 px breit, animiertes WebP. Nicht von `npm run shots` aufgenommen. |
| `preview-pane.png` | feature | `README.md`, `README.de.md` | Obsidian mit der Notiz links und dem Hub rechts: Tab-Leiste (Vorschau · Erzeugen), Theme-Dropdown, Herkunftszeile, Refresh, Export-Knöpfe, Kopfzeile und Paginierung `1 / 5` auf den Folien. |
| `themes.png` | feature | `README.md`, `README.de.md` | Die **neun** eingebauten Themes mit gemeinsamem Aufbau als 3×3-Raster mit Namen: `kami`, `kogane`, `sumi`, `kairo`, `kurenai` und die vier `crimson`-Modi. Dieselbe Folie in jedem — nur Farbe, Schrift und Akzent unterscheiden sich. |
| `themes-styles.png` | feature | `README.md`, `README.de.md` | Die **sechs** Themes mit eigener Schrift und eigenem Aufbau, je Theme eine Titelfolie und darunter eine Folie mit zwei Spalten: `swiss-grid`, `broadsheet`, `workshop`, `blueprint`, `stage`, `poster`; Aufnahme `npm run shots -- themes-styles`. |
| `layouts.png` | feature | `README.md`, `README.de.md` | Alle **neun** Templates als 3×3-Raster mit Namen: `title`, `section`, `quote`, `image-focus`, `two-column`, `columns-3`, `stat`, `cover-image`, `default`. |
| `layouts-traces.png` | feature | `README.md`, `README.de.md` | Die drei Traces-Templates `agenda`, `threads`, `closing` nebeneinander (Theme `kogane`), aus `docs/themes/traces-layouts-deck.md`; Aufnahme `npm run shots -- layouts-traces`. |
| `callouts.png` | feature | `README.md`, `README.de.md` | Alle fünf Callout-Typen mit Rahmenfarbe **und** geometrischer Form **und** Label-Wort (WCAG 1.4.1 — nie Farbe allein). |
| `overflow-warning.png` | feature | `README.md`, `README.de.md` | Fit-or-warn: die Warnzeile `#1 — Content overflows at the legibility floor — condense this slide.` über der rot markierten Folie. Der angeschnittene Text am unteren Folienrand ist **kein Zuschnittfehler**, sondern das `overflow:hidden` der Folie — genau der Zustand, den die Warnung meldet. |
| `settings.png` | detail | `README.md`, `README.de.md` | Der vollständige Einstellungen-Tab inklusive der Liste aller gültigen Theme-Schlüssel und des KI-Abschnitts. Zu hoch für die Textspalte (H/B 2.05), deshalb als Vorschaubild aus `thumbs/` mit Klick auf die Vollauflösung. |

⚠️ **`preview-pane.png` ist seit dem 2026-12-22 wieder englisch; die übrigen zwei Weg-B-Bilder zeigen seit dem 2026-09-20 eine DEUTSCHE Oberfläche** (Entscheidung Johannes bei der Neuaufnahme nach der Theme-Umbenennung). Der Vertrag verlangte bis dahin Englisch, weil `README.md` kanonisch englisch ist; das Umstellen ist app-weit (`obsidian.json` + `localStorage["language"]`) und kostet zwei zusätzliche Neustarts der Instanz, an der der Maintainer arbeitet. Die Abweichung steht hier, damit sie eine Entscheidung bleibt und nicht als Befund wiederkehrt: wer die drei Bilder das nächste Mal gegen eine englische Oberfläche aufnimmt, streicht diesen Absatz.

## Aufnahme

### Weg A — ohne Obsidian

```bash
npm run shots                 # alle Bilder ohne Obsidian
npm run shots layouts         # nur eines
```

Quelle sind die Decks in `fixture/` (`callouts.md`, `theme-sample.md`, `layouts.md`) und `fixture/assets/demo-chart.svg`. Das Rezept — welches Bild aus welchem Deck in welchen Themes entsteht — steht in `scripts/shots.mjs` unter `SHOTS`.

Einträge mit Präfix `_` sind **Diagnose**, keine Auslieferung; sie laufen nur, wenn man sie ausdrücklich nennt (`npm run shots _cover-check`).

### Weg B — mit Obsidian

⚠️ **Vor dem Quit koordinieren — Obsidian ist geteilte Infrastruktur.** Dieses Rezept braucht den frischen Start (ein Bild pro Start, jeder Lauf hinterlässt Zustand); Mitnutzen ist hier keine Alternative. Der Quit trifft aber die Instanz, an der möglicherweise eine andere Session arbeitet, und zerstört deren Zustand. Der eigene Lauf ist danach sauber grün; der Schaden fällt nicht auf.

```bash
lsof -nP -iTCP:9222 -sTCP:LISTEN >/dev/null && echo "belegt — erst fragen, wem"
```

Hört der Port, hängt jemand dran: **erst fragen, dann quitten.** ⚠️ Und die Prüfung ersetzt die Frage nicht — sie zeigt aktive CDP-Treiber, aber nicht, wer ein Fenster offen hält oder auf den Port wartet; am 2026-08-30 hätte sie einen zwei Stunden alten Reindex nicht gezeigt, denn der hing an Ollama, nicht am Port.

ⓘ **Hier stand bis 2026-09-02 „Obsidian ist Single-Instance" — das stimmt nicht.** Die Sperre hängt am Profil, nicht am Rechner: mit eigenem `--user-data-dir` und eigenem Debug-Port läuft eine zweite Instanz neben der regulären (gemessen 2026-09-02, Rezept in der `AGENTS.md` des Dachs). Dieses Rezept nimmt ohnehin gegen ein eigenes Staging-Vault auf — `--setup` baut es aus dem getrackten Fixture —, der dortige Vorbehalt gegen Zweitinstanzen bei README-Bildern („sollen den echten Vault zeigen") trifft es also nicht. Gefahren wurde der Weg hier noch nicht; wer den Quit vermeiden will, probiert ihn. Die Koordinationspflicht oben gilt für den Standardweg unverändert.

```bash
export STAGING_VAULTS_DIR=<verzeichnis ausserhalb der Repos>
npm run build
npm run shots:obsidian -- --setup     # Aufnahme-Vault bauen
# Obsidian als Zweitinstanz starten (eigenes Profil, eigener Port; die regulaere Instanz wird nie beendet).
# Rezept: Kopf von tools/obsidian-cdp/cdp.ts und obsidian-plugins/AGENTS.md (Staging-Vaults).
npm run shots:obsidian -- --port <port>   # aufnehmen
npm run shots:obsidian -- --only settings
```

Der Vault entsteht vollständig aus `fixture/notes/` und `fixture/obsidian/` — er ist Wegwerfware. Nur `slide-deck` ist darin aktiv, sonst malen fremde Ribbon-Icons ins Bild.

## Fallstricke, die je einen Anlauf gekostet haben

Alle gemessen am 2026-08-16, alle von der Sorte *„der Lauf meldet Erfolg, das Ergebnis ist wertlos"*.

| Falle | Woran man sie erkennt | Was hilft |
|---|---|---|
| **SVG als `data:`-URL** wird nicht zum Bild | Das Markdown steht als **Rohtext** auf der Folie | markdown-its `validateLink` lässt `data:` nur für gif/png/jpeg/webp durch. `shots.mjs` rendert das SVG vorher nach PNG. |
| **Vorschau öffnet in der rechten Sidebar** | Ein tadelloses Bild der blossen Notiz — ohne Plugin darin | `activatePreview()` nutzt `getRightLeaf`. Vor der Aufnahme `rightSplit.expand()` + `setSize`. |
| **Vorschau folgt dem Notizwechsel nicht** | Bild der neuen Notiz zeigt das Deck der alten (1 Folie erwartet, 5 gezählt) | Es gibt keinen Listener darauf — `view.refresh()` aufrufen, denselben Weg wie der Refresh-Knopf. |
| **macOS-Vollbild schluckt `setSize`** | `getSize()` meldet die Bildschirmgrösse statt der angeforderten | `setWindowSize` hebt den Vollbildmodus erst auf und meldet eine abgelehnte Grösse. |
| **Trust-Dialog: die Zustimmung hat keine Klasse** | Der Vault bleibt im eingeschränkten Modus, das Plugin lädt nicht | `mod-cancel` ist die **Ablehnung**; wer auf `mod-cta` prüft und auf „erster Button" zurückfällt, lehnt ab. Über den Text wählen. |
| **Sprache: `obsidian.json` allein reicht nicht** | Oberfläche bleibt deutsch, obwohl `language: "en"` gesetzt ist | Zusätzlich `localStorage["language"]`, dann Neustart. Beides ist **app-weit** — nach der Aufnahme zurückstellen. |
| **Settings-Tab ist höher als das Fenster** | Bild endet mitten in den Einstellungen und sieht vollständig aus, oder unter dem letzten Feld steht ein schwarzer Streifen | `withMetrics(1100, <hoch genug>, …)` und bis zum **letzten Kind** klippen. Die Zahl ist ein Fenster, kein Mass: wächst der Tab (2026-09-20: Abschnitt „Bildfunktionen"), rendert alles unter der simulierten Höhe schwarz. Gegenprobe: mit einer deutlich grösseren Zahl aufnehmen — bleibt die Bildhöhe gleich, war der Ausschnitt inhaltsgebunden. |
| **Ausschnitt auf den Container statt auf den Inhalt** | Streifen Leere (schwarz) unter dem Bild | Nicht `max(Containerhöhe, Inhalt)` — im simulierten Fenster ist der Container so hoch wie die Simulation. |
| **`pollUntil` still danebenrufen** | „null Folien" in der Ausgabe, Lauf geht trotzdem weiter | `npm run shots:obsidian` bündelt mit esbuild **ohne `tsc`** — Typfehler im Treiber fallen durch. Signatur ist `(cdp, expression, timeoutMs)`. |
| **Weissraum-Mass ist auf `kami` blind** | „1 % identische Zeilen" bei sichtbar halbleerer Folie | `kami` trägt eine Papiertextur; keine zwei Zeilen sind byte-identisch. Auf texturierten Themes misst das Mass nichts — hier zählt der Blick. |

## Befunde am Prüfling

Beim Aufnehmen gefunden, nicht beim Aufnehmen verursacht:

| Befund | Beleg |
|---|---|
| **Zahlenwerte im Einstellungen-Tab folgen der System-Locale, nicht der UI-Sprache.** „Temperature" zeigt `0,3` mit Dezimalkomma, während die Oberfläche englisch ist. | `settings.png`, Abschnitt *AI (local)*. |
| `note` und `info` tragen dasselbe Symbol (ℹ). Die Redundanz-Zusage (Farbe + **Form** + Label) trägt zwischen diesen beiden nur über das Label. | `callouts.png` |

Behoben und deshalb nicht mehr in der Liste: der Titel von `cover-image` war auf hellen Themes dunkel auf dunklem Grund. Seit deck-core 0.6.2 hat er eine eigene, themefreie Tinte (`--sd-cover-fg`); am 2026-12-23 mit deck-core 0.16.1 in allen neun Themes gerendert und lesbar (Gegenprobe für `kami` und `kogane`: `npm run shots _cover-check`).

## Store listing

The pictures for the Obsidian store and the README clip are composed in clipwerk from recordings of this repo, made by `scripts/listing.ts` (`npm run listing`). It never touches the images above. The output (`out/listing/`) is not tracked; next to each picture lies a JSON file with its size, the font size of the main spot, commit, versions and date.

State: default theme in dark, slides in their built-in themes, no ribbon, no status bar, source mode with 18 px, spell check off, zoom 100 %. Desktop shows the note on the left and the preview in the right sidebar; the phone is Obsidian's mobile emulation, 440 × 956, where editor and preview are two separate screens. The emulation is not the device. The notes come from `fixture/listing/`: **Project Stratos**, a fictional weather balloon project by the author, shortened. The driver writes them and `stratos.jpg` into the staging vault and deletes them afterwards.

`fixture/listing/stratos.jpg` is AI-generated (Gemini), provided by the author. It is not a photograph and no title, caption or alt text may present it as one. Downscaled to 1280 px, metadata removed.

| Recording | Must show |
|---|---|
| `tippen-zu-folie/` | Sequence: the lines of **Stratos launch** beside its cover slide (with an empty band below for the caption of the clip), `## Project Stratos` is typed, the title appears on the picture without a click. The run fails unless the preview follows by itself and the file holds the line. |
| `ergebnis` | **Project Stratos** in `kogane`: cover slide and big number in the preview. |
| `vorher`, `nachher` | **Stratos cover** as Markdown and as a slide. |
| `bedienung` | Theme `crimson-dark` tried on **Project Stratos**: “unsaved” and **Set**. The theme list is a system menu and is not pictured. |
| `kachel-titel`, `kachel-zahl`, `kachel-zitat`, `kachel-abschnitt` | One slide each: cover (`kami`), big number (`kogane`), quote (`sumi`), section (`kairo`). |
| `<name>-mobil` | The same on the phone, whole screen; no `kachel-abschnitt-mobil`. |

```bash
npm run build && npm run shots -- --setup
npm run listing -- --port <port>                    # everything; --only tippen-zu-folie,ergebnis for a selection
```
