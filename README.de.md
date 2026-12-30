# Slide Deck

> [🇬🇧 English](https://github.com/johannes-kaindl/slide-deck/blob/main/README.md) · 🇩🇪 Deutsch

Eine Markdown-Notiz in eine Präsentation verwandeln und als PDF, PNG-Bilderserie oder einzelne HTML-Präsentation exportieren — mit Live-Lesbarkeitsprüfung.

[![Lizenz: AGPL-3.0](https://img.shields.io/badge/Lizenz-AGPL--3.0-blue.svg)](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSE) [![Release](https://img.shields.io/github/v/release/johannes-kaindl/slide-deck?label=release)](https://github.com/johannes-kaindl/slide-deck/releases) [![Doku: CC BY-SA 4.0](https://img.shields.io/badge/docs-CC%20BY--SA%204.0-lightgrey.svg)](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSE-DOCS) [![Plattform: Desktop + Mobile](https://img.shields.io/badge/Plattform-Desktop%20%2B%20Mobile-blue.svg)](https://github.com/johannes-kaindl/slide-deck/blob/main/manifest.json)

<p align="center"><img src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/hero-clip.webp" width="800" alt="In einer Notiz wird die Überschrift „Project Stratos“ getippt, und der Titel erscheint daneben Buchstabe für Buchstabe auf der Titelfolie der Vorschau."></p>

<p align="center">Titel in die Notiz tippen, und er erscheint auf der Titelfolie, ohne Klick auf Aktualisieren. Das Bild im Beispiel ist KI-erzeugt.</p>

## Funktionen

- **Theme-Isolation** — Folien werden in einem sandboxed iframe gerendert, sodass das aktive Obsidian-Theme niemals in die Vorschau oder die Exporte durchsickert. Ein Deck sieht unabhängig vom Vault-Theme identisch aus.
- **Fünfzehn eingebaute Themes** — neun teilen sich einen Aufbau und unterscheiden sich in Farbe und Schrift, das Nordstern-Set: `kami` 紙 (hell, Standard), `kogane` 黄金 (dunkel), `sumi` 墨 (echtes Schwarz, high-contrast), `kairo` 回路 (dunkel, cyan), `kurenai` 紅 (dunkel, rot); dazu die `crimson`-Familie 紅 in vier Modi (`crimson-dark`, `crimson-dark-lc`, `crimson-light`, `crimson-light-lc`) — Serifen-Display über einem Mono-Fließtext, mit einer feinen Scanline, die die kontrastarmen Modi dämpfen. Sechs weitere haben eine eigene Schrift und einen eigenen Aufbau: `swiss-grid` (strenge Spalten auf Weiß), `broadsheet` (eine Zeitungsseite), `workshop` (freundliche, runde Karten), `blueprint` (eine technische Zeichnung), `stage` (groß und ruhig, für Publikum) und `poster` (laute Großbuchstaben auf Gelb). Über den `theme:`-Frontmatter-Schlüssel je Deck gewählt; jedes Theme bringt ein passendes Code-Highlighting- und Mermaid-Theme mit. Alte 0.4.x-Schlüssel (`default`, `dark`, `serif`, `high-contrast`) funktionieren weiterhin — sie lösen sich still zu ihrem Nordstern-Nachfolger auf.
- **Live-Theme-Wechsler** — die Vorschau-Toolbar enthält ein Theme-Dropdown zum ephemeren Ausprobieren, eine Quell-Anzeige (`aus Frontmatter` / `aus Standard` / `● nicht gespeichert`), die zeigt, woher das aktive Theme stammt, und eine Schaltfläche **Setzen**, die `theme:` direkt in die Frontmatter der Notiz schreibt. Die Frontmatter ist die maßgebliche Quelle; der Einstellungs-Standard gilt nur für Notizen ohne `theme:`-Schlüssel.
- **Eigene Themes** — `.css`-Dateien in einen konfigurierbaren Themes-Ordner (Standard `Slide-Deck-Themes/`) ablegen; der `theme:`-Frontmatter-Wert entspricht dem Dateinamen ohne `.css`-Erweiterung. Jede Datei enthält einen `--sd-*`-Token-Block mit optionalem zusätzlichem CSS obendrauf auf das Design-System des Plugins (Type-Scale, Abstände, Rhythmus) — ein 7-Token-Theme sieht schon fertig aus; eigene Themes erben das Code-Highlighting- und Mermaid-Theme des `kami`-Themes, sofern nicht überschrieben. Siehe den [Theming-Guide](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/themes/THEMING-GUIDE.md). Der Einstellungs-Tab zeigt alle gültigen Theme-Schlüssel live an.
- **Theme-Import/Export** — die Schaltfläche **Im Finder öffnen** zeigt den Themes-Ordner, sodass Dateien hineingezogen werden können; **Theme als .css exportieren** schreibt jedes Theme als editierbare `.css`-Ausgangsdatei; ein Schalter blendet den Themes-Ordner im Obsidian-Datei-Explorer aus.
- **Zwölf Folien-Templates** — `default`, `title`, `section`, `quote`, `image-focus`, `two-column`, `columns-3`, `stat`, `cover-image`, `agenda`, `threads`, `closing` — je Folie per Layout-Direktive (ein HTML-Kommentar) gesetzt; Spalten werden per Spalten-Direktive getrennt, und in Mehrspalten-Templates spannt die führende Überschrift über alle Spalten. Siehe den [Layout-Leitfaden](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/layouts.de.md).
- **Kombinierbare Dichte-Modifier** — `compact` (engere Typografie) oder `code-heavy` (kleinerer Code) lassen sich in derselben Layout-Direktive an jedes Template anhängen.
- **Automatische Layout-Erkennung** — ohne explizite Direktive wird das Layout aus der Inhaltsform abgeleitet: eine einzelne Überschrift wird zu `section`, ein einzelnes Blockzitat zu `quote`, ein einzelnes Bild oder Diagramm zu `image-focus`, und Spalten-Trennungen ergeben `two-column` / `columns-3`. Eine explizite Layout-Direktive hat immer Vorrang.
- **Deck-Slots** — die Frontmatter-Schlüssel `header:`, `footer:` und `paginate:` rendern als schwebende Eck-Slots auf jeder Folie (Paginierung zeigt `n / N`).
- **Medien füllen und zentrieren** — Block-Bilder und Mermaid-Diagramme nutzen den verfügbaren Platz, horizontal und vertikal zentriert und einpassend skaliert (`object-fit: contain`), sowohl für Obsidian-`![[Einbettungen]]` als auch für Standard-`![](…)`-Bilder.
- **Spärliche Folien zentrieren vertikal** — Folien mit wenig Inhalt werden vertikal zentriert, statt am oberen Rand zu kleben.
- **Markdown-Notizen → Folien** — Folien werden durch eine Zeile, die nur `---` enthält, getrennt; YAML-Frontmatter steuert Theme, Seitenverhältnis und Schrift-Untergrenze je Notiz.
- **Live-Vorschau** — rendert die aktive Notiz als Folien-Deck in einer Seitenleiste, skaliert auf die Fensterbreite; ein Klick auf Überlauf-Warnungen springt zur Quellzeile.
- **Fit-or-warn-Lesbarkeit** — jede Folie skaliert den Inhalt automatisch herunter bis zur konfigurierbaren Lesbarkeits-Untergrenze (`minFontPx`); Folien, die noch kleineren Text bräuchten, werden als überlaufend markiert statt unleserlich zu werden.
- **Eigenes CSS** — ein optionales CSS-Snippet in den Einstellungen wird an die Deck-Styles in Vorschau und Exporten angehängt, für Branding oder Anpassungen.
- **PDF-Export** — rendert alle Folien in nativer Auflösung; auf dem Desktop wird die PDF-Datei ohne Druckdialog direkt in den Export-Ordner geschrieben; auf Mobilgeräten (iOS/iPadOS) geht eine fertige PDF-Datei mit einer Seite je Folie (Folien als Bilder) an das Teilen-Blatt.
- **HTML-Präsentation-Export** — schreibt das Deck als eine eigenständige HTML-Datei in den Export-Ordner, am Desktop und auf Mobilgeräten. Im Browser öffnen und durchschalten; Vault-Bilder stecken in der Datei, sie lädt nichts von außen nach.
- **Deck mit einem Modell erzeugen** — der Tab **Erzeugen** des Seitenpanels entwirft aus der aktiven Notiz ein Deck mit dem gewählten Theme und der gewählten Folienzahl, lässt dich nachschärfen und schreibt erst auf Knopfdruck.
- **PNG-Bilderserie-Export** — erfasst jede Folie via `modern-screenshot` und schreibt nummerierte PNGs in einen konfigurierbaren Export-Ordner (Einstellungen, Standard `Slide-Deck-Export/`); typografisch korrekte Wortabstände.
- **Mobile-Unterstützung** — läuft auf iOS/iPadOS (Obsidian Mobile); alle Desktop-only-APIs sind plattformgesichert.
- **KaTeX-Mathematik** — Inline- und Display-Mathematik (`$…$` / `$$…$$`) gerendert von KaTeX.
- **Code-Hervorhebung** — Fenced-Code-Blöcke werden von highlight.js eingefärbt, theme-spezifisch.
- **Barrierefreie Callouts** — Obsidian-Callouts `> [!note]`, `[!warning]`, `[!danger]`, `[!tip]`, `[!info]` mit redundanter Kodierung: Rahmenfarbe + geometrische Form + sichtbares Label (nicht nur Farbe; erfüllt WCAG 1.4.1).
- **Mermaid-Diagramme** — Fenced-Blöcke ` ```mermaid ``` ` werden als SVG gerendert, theme-spezifisch.
- **Balkendiagramme** — ein Block ` ```bars ``` ` mit einer Zeile `Beschriftung | Wert` je Balken (optional `| Variante`) zeichnet waagrechte Balken relativ zum größten Wert; der Wert steht wie geschrieben daneben. Zahlen werden deutsch gelesen (`1.234,5`); ein mehrdeutiges `1.234` wird als 1234 gelesen und als Folienwarnung gemeldet, ebenso ein Wert, der keine Zahl ist. Vorerst statisch, ohne Animation.
- **EN/DE-Oberfläche** — alle UI-Strings folgen der Obsidian-Spracheinstellung (Englisch kanonisch, Deutsch unterstützt).

## Screenshots

**Die Notiz und ihre Projektion.** Das Deck rendert in einem Seitenpanel und bringt die Werkzeugleiste mit: Theme-Auswahl, Herkunft des aktiven Themes, die Export-Knöpfe.

<img width="820" alt="Obsidian mit der Notiz links und der Slide-Deck-Vorschau rechts: Theme-Auswahl, Herkunftszeile from frontmatter, Export-Knöpfe für PDF, Bilder und HTML, Folien mit laufender Kopfzeile und Seitenanzeige" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/preview-pane.png">

**Fünfzehn eingebaute Themes.** Neun teilen sich einen Aufbau: dieselbe Folie in jedem, nur Farbe, Schrift und Akzent ändern sich.

<img width="820" alt="Ein Drei-mal-drei-Raster mit derselben Folie in den neun eingebauten Themes mit gemeinsamem Aufbau: kami, kogane, sumi, kairo, kurenai, crimson-dark, crimson-dark-lc, crimson-light und crimson-light-lc" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/themes.png">

Sechs weitere bringen eine eigene Schrift und einen eigenen Aufbau mit. Jedes ist mit einer Titelfolie und einer Folie mit zwei Spalten gezeigt.

<img width="820" alt="Ein Raster mit zwei Folien, einer Titelfolie und einer Folie mit zwei Spalten, Liste und Code, in den sechs Themes mit eigenem Aufbau: swiss-grid, broadsheet, workshop, blueprint, stage und poster" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/themes-styles.png">

**Zwölf Folien-Templates.** Per Layout-Direktive gesetzt — oder aus der Form der Folie abgeleitet. Das Raster zeigt die neun allgemeinen; `agenda`, `threads` und `closing` folgen darunter und stehen im Layout-Leitfaden.

<img width="820" alt="Ein Drei-mal-drei-Raster der neun Folien-Templates: title, section, quote, image-focus, two-column, columns-3, stat, cover-image und default" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/layouts.png">

<img width="820" alt="Die drei Traces-Layouts nebeneinander: agenda mit nummerierten Punkten und Dauer, threads mit vier Karten, closing mit Schlusszeile und zwei Links" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/layouts-traces.png">

**Fit-or-warn.** Eine Folie, die Text unterhalb der Lesbarkeitsgrenze bräuchte, wird in der Vorschau markiert statt stumm beschnitten.

<img width="820" alt="Die Vorschau mit der Warnung, dass der Inhalt von Folie 1 an der Lesbarkeitsgrenze überläuft, darüber die mit einem roten Balken markierte Folie" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/overflow-warning.png">

**Barrierefreie Callouts.** Die Bedeutung wird dreifach kodiert — Rahmenfarbe, geometrische Form und ein sichtbares Label-Wort.

<img width="820" alt="Eine Folie mit allen fünf Callout-Typen (note, tip, info, warning, danger), jeder mit farbigem Rahmen, eigenem Symbol und Label-Wort" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/callouts.png">

**Einstellungen.** Der Tab listet alle gültigen `theme:`-Werte live — auch die Themes, die du selbst in den Themes-Ordner legst.

<a href="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/settings.png"><img width="380" alt="Der Einstellungen-Tab von Slide Deck mit Standard-Theme, der Liste der gültigen Theme-Schlüssel, der Lesbarkeitsgrenze, den Export- und Themes-Ordnern und dem Abschnitt für den lokalen KI-Endpunkt" src="https://raw.githubusercontent.com/johannes-kaindl/slide-deck/main/docs/images/thumbs/settings.png"></a>

<sub>Klick auf die Vorschau öffnet die Vollauflösung.</sub>

## Voraussetzungen

- **Obsidian ≥ 1.16.2** (`minAppVersion`). API-Schlüssel liegen im Schlüsselbund von Obsidian.
- **Desktop + Mobile** (`isDesktopOnly: false`) — läuft auf dem Desktop (Windows, macOS, Linux) und auf Mobilgeräten (iOS/iPadOS); Desktop-only-APIs sind plattformgesichert.
- **PDF-Export auf dem Desktop** schreibt `<Export-Ordner>/<Notizname>.pdf` direkt, eine Seite je Folie in Foliengröße, ohne System-Druckdialog. Scheitert das Speichern, öffnet sich stattdessen der Druckdialog („Als PDF speichern" wählen).
- **PDF-Export auf Mobile** übergibt eine fertige PDF-Datei (`<Notizname>.pdf`, eine Seite je Folie, Folien als Bilder) an das Teilen-Blatt oder öffnet sie, wo es keines gibt, mit der Standard-App des Betriebssystems. Die Datei liegt im versteckten Ordner `.slide-deck-export/`, nicht im Export-Ordner.
- Der PNG-Export schreibt Dateien in einen **konfigurierbaren Export-Ordner** (Einstellungen → Slide Deck → Export-Ordner, Standard `Slide-Deck-Export/`). Der PDF-Export auf dem Desktop schreibt in denselben Ordner (`<Notizname>.pdf`).

## Installation

### Katalog (empfohlen)

**Über den [AnySource Sideloader](https://github.com/johannes-kaindl/anysource-sideloader)**, der Plugins von jeder Git-Forge installiert und aktualisiert. Den Plugin-Katalog einmal unter **Einstellungen → AnySource Sideloader → Kataloge → Hinzufügen** eintragen:

```
https://git.jkaindl.de/jkaindl/obsidian-catalog/raw/branch/main/catalog.json
```

Slide Deck erscheint dann in der Plugin-Liste des Sideloaders und aktualisiert sich wie jedes andere Plugin. Die Versionsprüfung geht live an die Releases dieses Repositorys — der Katalog listet nur, was es gibt, und liefert die Dateien nie selbst. Wer nur dieses eine Plugin ohne Katalog will, trägt stattdessen die Repository-URL als Quelle ein: `https://github.com/johannes-kaindl/slide-deck`.

### Manuelle Installation

1. `main.js`, `manifest.json` und `styles.css` aus dem [neuesten Release](https://github.com/johannes-kaindl/slide-deck/releases/latest) herunterladen.
2. Ordner `.obsidian/plugins/slide-deck/` im Vault anlegen.
3. Die drei Dateien in diesen Ordner kopieren.
4. In Obsidian: **Einstellungen → Community-Plugins → Installierte Plugins** — **Slide Deck** aktivieren.

### Aus dem Quellcode bauen

```bash
git clone https://git.jkaindl.de/jkaindl/slide-deck.git
cd slide-deck
npm install
npm run build          # erzeugt main.js
cp main.js manifest.json styles.css /pfad/zum/vault/.obsidian/plugins/slide-deck/
```

## Verwendung

1. Eine Markdown-Notiz öffnen und Folien durch eine Zeile trennen, die nur `---` enthält.
2. **Präsentations-Vorschau öffnen** ausführen (Befehlspalette) — das Deck erscheint in einem Seitenpanel und aktualisiert sich beim Bearbeiten. Folien, die überlaufen, werden dort markiert statt still abgeschnitten.
3. Theme, Seitenverhältnis und Schrift-Untergrenze je Notiz im YAML-Frontmatter setzen:

```yaml
---
theme: kami
aspect: 16:9
minFontPx: 24
header: Mein Vortrag
paginate: true
---

# Erste Folie

---

# Zweite Folie
```

4. Mit **Präsentation als PDF exportieren**, **Präsentation als Bilderserie exportieren** oder **Präsentation als HTML exportieren** exportieren (auch über die Knöpfe **PDF**, **Bilder** und **HTML** der Vorschau-Werkzeugleiste). Auf dem Desktop wird das PDF ohne Dialog in den Export-Ordner geschrieben; auf Mobile geht eine fertige PDF-Datei mit einer Seite je Folie (Folien als Bilder) an das Teilen-Blatt.

Das Layout je Folie wählt eine Layout-Direktive — ein HTML-Kommentar in einer eigenen Zeile:

```markdown
<!-- layout: two-column compact -->

# Überschrift über beide Spalten

Inhalt der linken Spalte.

<!-- column -->

Inhalt der rechten Spalte.
```

Ohne Direktive wird das Layout aus der Form der Folie abgeleitet. Die vollständige Template- und Modifier-Referenz steht im [Layout-Leitfaden](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/layouts.de.md).

### Deck aus einer Notiz erzeugen

1. Die Notiz öffnen und **Präsentations-Erzeugung öffnen** ausführen (Tab **Erzeugen** des Seitenpanels).
2. Modell, **Ziel-Folien** und **Theme** wählen; ein Hinweis ist optional. **Erzeugen** drücken (oder Strg/Cmd+Enter). **Abbrechen** bricht den Lauf ab.
3. Das Ergebnis erscheint als Vorschau der Folien. Noch ist nichts geschrieben. Zum Nachschärfen eintippen, was sich ändern soll, und **Ändern** drücken; jedes Ergebnis bleibt als Runde erhalten, zu der du zurückkehren kannst.
4. **Deck-Notiz anlegen** schreibt `<Notizname> — Deck.md` neben die Notiz. Gibt es sie schon, wählst du **Deck-Notiz ersetzen** (abgelehnt, wenn sie seit dem Start des Laufs geändert wurde) oder **Als neue Notiz speichern**.

Der Befehl **Präsentation aus aktueller Notiz erzeugen** startet einen Lauf mit den Werten des Fensters; geschrieben wird erst auf einen der Knöpfe oben.

Aufträge und Ergebnisse bleiben in einem Verlauf, als `.json`-Dateien in deinem Vault (Ordner standardmäßig `Slide Deck/History`). Er behält 50 Einträge; ändern lässt sich das in den Einstellungen unter **Einträge aufbewahren**, `0` schaltet ihn aus.

### HTML-Präsentation und Schritte

Die HTML-Datei zeigt eine Folie nach der anderen. Pfeil rechts, Pfeil unten, Bild ab, Leertaste oder Enter gehen vorwärts; Pfeil links, Pfeil oben, Bild auf, Rücktaste oder Umschalt+Leertaste zurück; Pos1 und Ende springen zur ersten und letzten Folie. Ein Klick geht vorwärts, ein Klick ins linke Drittel des Fensters zurück. Ohne JavaScript und im Druck steht jede Folie vollständig da. Bilder aus dem Netz bleiben in der Datei leer (eine Meldung sagt es); lege sie vorher in den Vault.

Mit dem Modifier `steps` in der Layout-Direktive deckt sich eine Folie Stück für Stück auf: jeder Listenpunkt der obersten Ebene, jede Balkenzeile und jeder weitere Block ist ein Schritt, führende Überschriften und der erste Absatz stehen von Anfang an da.

```markdown
<!-- layout: default steps -->

# Plan

- Erstens
- Zweitens <!-- nodim -->
- Drittens
```

Frühere Schritte werden abgedimmt; `<!-- nodim -->` hält einen Punkt in voller Stärke, der Modifier `steps-nodim` (zusammen mit `steps`) die ganze Folie. Der Modifier `count` lässt Zahlen im Titel einer `stat`-Folie und fette Zahlen in Tabellenzellen hochzählen; die Balkenwerte eines ```` ```bars ````-Blocks tun das immer. Vorschau, PDF und PNG bleiben unberührt und zeigen den Endzustand.

## Bild-Slots

Braucht das Plugin [local-image-generator](https://github.com/johannes-kaindl/local-image-generator) (nur Desktop). **Bildplatz einfügen** ausführen (Befehlspalette), eine von sechs Bildfunktionen wählen (dokumentarisch, analytisch, metaphorisch, emotional, navigierend, dekorativ) — jede steuert den Prompt mit einem eigenen Stil-Suffix — und einen Prompt schreiben:

````markdown
```slide-image
funktion: metaphorical

A single lantern in fog, one clear light source
```
````

Der Block erscheint als Karte mit einem Knopf **Bild erzeugen**. Ein Klick fragt das Nachbar-Plugin nach einem Bild, speichert es nach dessen eigenen Einstellungen und ersetzt den Block durch ein schlichtes Embed samt Prompt-Kommentar (damit ein späteres Neu-Würfeln etwas hat, wovon es ausgehen kann):

```markdown
<!-- image: metaphorical | A single lantern in fog, one clear light source -->
![[lantern-fog.png]]
```

Ohne installiertes und aktiviertes `local-image-generator` zeigt die Karte einen Leerzustand statt eines Knopfs.

## Kommandozeile

Das Plugin ergänzt Befehle an Obsidians Kommandozeile (sie muss in Obsidians allgemeinen Einstellungen eingeschaltet sein; es gibt sie seit Obsidian 1.12.2, und dieses Plugin braucht ohnehin 1.16.2). Aufruf als `obsidian <befehl>`, gegen die laufende Desktop-App, die Antworten sind englisch. `vault=<name>` steht **vor** dem Befehl: Ein Plugin-Befehl in einem Vault, der nicht der Standard-Vault ist, wird nur so erreicht, ohne antwortet die Kommandozeile `Error: Command … not found`. Ihr Exit-Code ist auch bei Fehlern 0; für Skripte also `format=json` anhängen und am Feld `ok` ablesen, ob der Aufruf gelungen ist (`obsidian-shell run` macht aus einer Fehlerantwort den Exit-Code 20).

| Befehl | Parameter | Was er tut |
|---|---|---|
| `slide-deck:status` | | Nennt die Befehle und einige Einstellungen und Schalter (keine Endpunkt-Adresse, kein Schlüssel) |
| `slide-deck:themes` | | Liest: die Themes, die `theme=` annimmt, eingebaute und die aus dem Themes-Ordner |
| `slide-deck:check` | `path=` oder `file=`; ohne Angabe die aktive Notiz; `theme=` | Liest: Folienzahl, Theme und Lesbarkeitswarnungen, gebaut und gemessen wie in der Vorschau, dazu `wants_web_content` (würde das Deck etwas aus dem Netz laden?) |
| `slide-deck:set-theme` | genau eines von `path=`, `file=`; `theme=` (Pflicht); `dry-run` | Schreibt `theme:` in die Frontmatter einer Notiz, wie der Knopf **Setzen** der Vorschau |

`path=` ist der genaue Pfad ab der Vault-Wurzel, `file=` wird wie ein Wikilink aufgelöst (ein Name, der zu mehreren Dateien passt, wird von `set-theme` abgelehnt). `dry-run` schreibt nichts und nennt die Notiz, die der echte Aufruf änderte.

```text
$ obsidian slide-deck:check path=decks/Garden.md
decks/Garden.md: 2 slides, theme kami (default), 0 warnings.
```

```text
$ obsidian slide-deck:check path=decks/Gaps.md format=json
{"ok":true,"effect":"none","data":{"note":"decks/Gaps.md","slide_count":2,"theme":"kami","theme_source":"default","warning_counts":{"error":0,"warn":1,"info":0},"warnings":[{"slide":2,"severity":"warn","kind":"missing-embed","message":"Embed not found: nowhere.png","line":7}]}, …}

$ obsidian slide-deck:set-theme path=decks/Garden.md theme=sumi dry-run format=json
{"ok":true,"effect":"none","dry_run":true,"planned":{"effect":"changed","paths":["decks/Garden.md"]}, …}

$ obsidian slide-deck:set-theme path=decks/Garden.md theme=sumi format=json
{"ok":true,"effect":"changed","paths":["decks/Garden.md"],"data":{"note":"decks/Garden.md","theme":"sumi","previous_theme":null}, …}
```

- Ein unbekannter Theme-Name ist hier ein Fehler und fällt nicht still auf `kami` zurück. Ein alter Name wie `dark` steht für seinen Nachfolger (`kogane`), und der wird geschrieben.
- Ein zweites `set-theme` mit demselben Theme antwortet `unchanged`. Obsidian schreibt beim Setzen den ganzen Frontmatter-Block neu, wie beim Knopf.
- `set-theme` lehnt eine Notiz ab, deren Frontmatter-Block Obsidian nicht lesen kann; geschrieben wird nichts.
- Export und Deck-Erzeugung gibt es an der Kommandozeile nicht.

## Konfiguration

### Plugin-Einstellungen

| Einstellung | Schlüssel | Standard | Beschreibung |
|---|---|---|---|
| Standard-Theme | `defaultTheme` | `kami` | Preset, wenn eine Notiz keine `theme`-Frontmatter-Direktive hat |
| Mindest-Schriftgröße Body (px) | `minFontPx` | `24` | Lesbarkeits-Untergrenze — Folien, die kleineren Text bräuchten, werden als überlaufend markiert |
| Ordner für den Verlauf | `historyFolder` | *(leer: `Slide Deck/History`)* | Wohin Aufträge und Ergebnisse des Tabs Erzeugen als `.json` gespeichert werden |
| Einträge aufbewahren | `historyKeep` | `50` | Wie viele Verlaufseinträge bleiben, bis 500; `0` schaltet den Verlauf aus |
| Bild-Export-Skalierung | `imageScale` | `2` | Pixel-Multiplikator für PNG-Export (`2` = 2×, scharf auf HiDPI) |
| Eigenes CSS | `customCss` | *(leer)* | CSS, das in Vorschau und Exporten an die Deck-Styles angehängt wird, für Branding oder Anpassungen |
| Export-Ordner | `exportFolder` | `Slide-Deck-Export` | Vault-Ordner für PDF-, Bild- und HTML-Export; Bilder liegen darin in einem Unterordner mit dem Notiznamen |
| Themes-Ordner | `themesFolder` | `Slide-Deck-Themes` | Vault-Ordner, der nach eigenen `.css`-Themes durchsucht wird |
| Themes-Ordner im Datei-Explorer ausblenden | `hideThemesFolder` | `true` | Themes-Ordner im Obsidian-Datei-Explorer ausblenden |

### Frontmatter je Notiz

Ein YAML-Frontmatter-Block am Anfang der Notiz steuert präsentationsweite Einstellungen:

```yaml
---
theme: kogane
aspect: 16:9
minFontPx: 24
header: Mein Vortrag
footer: ACME GmbH
paginate: true
---
```

| Schlüssel | Werte | Beschreibung |
|---|---|---|
| `theme` | `kami` · `kogane` · `sumi` · `kairo` · `kurenai` · `crimson-dark` · `crimson-dark-lc` · `crimson-light` · `crimson-light-lc` · `swiss-grid` · `broadsheet` · `workshop` · `blueprint` · `stage` · `poster` · *eigener-Theme-Schlüssel* (alte Schlüssel `default`/`dark`/`serif`/`high-contrast` funktionieren weiterhin) | Visuelles Preset; eigener Theme-Schlüssel = Dateiname der `.css`-Datei ohne Erweiterung |
| `aspect` | `16:9` (Standard), `4:3` | Canvas-Größe: 1280×720 (16:9) oder 960×720 (4:3) |
| `minFontPx` | jede positive Zahl | Lesbarkeits-Untergrenze je Notiz; überschreibt die Plugin-Einstellung |
| `header` | beliebiger Text | Schwebender Header-Slot auf jeder Folie |
| `footer` | beliebiger Text | Schwebender Footer-Slot auf jeder Folie |
| `paginate` | `true` · `yes` · `on` | Seitenanzeige (`n / N`) auf jeder Folie einblenden |
| `sender` | beliebiger Text | Absenderzeile unten rechts auf jeder Folie |
| `modifiers` | Namen, durch Leerzeichen oder Komma getrennt | Modifier für jede Folie, etwa `compact` |

`theme`, `aspect`, `minFontPx`, `paginate` und `modifiers` **ohne Anführungszeichen** schreiben: Der Deck-Parser liest `aspect: "4:3"` als unbekannten Wert und bleibt bei 16:9. Um `header`, `footer` und `sender` sind Anführungszeichen erlaubt.

### Folien-Layout & Syntax

Zwölf Folien-Templates (`default`, `title`, `section`, `quote`, `image-focus`, `two-column`, `columns-3`, `stat`, `cover-image`, `agenda`, `threads`, `closing`), kombinierbare Dichte-Modifier (`compact`, `code-heavy`), die Layout- und Spalten-Direktiven sowie die automatische Layout-Erkennung sind im **[Folien-Layouts- & Syntax-Leitfaden](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/layouts.de.md)** dokumentiert.

### Folien-Trenner

Eine Zeile, die **nur `---`** enthält, trennt Folien:

```markdown
---
theme: kami
aspect: 16:9
---

# Folie 1

Inhalt hier.

---

# Folie 2

Weiterer Inhalt.
```

Hinweis: Das `---` im YAML-Frontmatter-Block ist der Standard-YAML-Begrenzer und kein Folien-Trenner.

## Wie es funktioniert

1. **Parsing** — das Markdown der aktiven Notiz wird an `---`-Zeilen in einzelne Folien-Körper aufgeteilt. Ein YAML-Frontmatter-Block (falls vorhanden) setzt Deck-weite Direktiven.
2. **Fester Canvas** — jede Folie wird auf einen festen Canvas gerendert: 1280×720 px (16:9) oder 960×720 px (4:3). Die Canvas-Größe ändert sich nicht mit der Fenstergröße.
3. **Theme-Isolation** — Folien werden in einem sandboxed iframe gerendert, in den die Styles des gewählten Themes direkt injiziert werden. Das aktive Obsidian-Theme dringt nicht in den iframe ein, sodass das Deck in Vorschau, PDF und PNG unabhängig vom Vault-Theme identisch aussieht.
4. **Fit-or-warn** — der Inhalt jeder Folie wird im DOM gemessen. Überschreitet er den Canvas, wird er gleichmäßig skaliert. Die Skalierung stoppt bei `minFontPx` (Lesbarkeits-Untergrenze). Würde der Inhalt bei dieser Skalierung immer noch überlaufen, wird die Folie in der Vorschau mit einer Warnung markiert statt weiter skaliert.
5. **Export** — dieselben theme-isolierten Folien speisen alle Export-Wege: die HTML-Präsentation, die Druck-Pipeline (PDF) und die folienweise `modern-screenshot`-Erfassung (`domToCanvas`) (PNG). Auf dem Desktop rendert das Druckmodul des Kits das PDF (ein verstecktes `<webview>`, `@page` in Foliengröße) und speichert es als Datei, als Rückfall dient der System-Druckdialog; auf Mobilgeräten baut das Plugin das PDF selbst: Jede Folie wird als Bild erfasst und ist eine Seite der Datei, die in einem versteckten Vault-Ordner entsteht und an das Teilen-Blatt geht, mit `openWithDefaultApp` als Rückfall.

## Netzwerknutzung (lokale KI)

Das Erzeugen einer Präsentation (Knopf **Erzeugen** im Panel **Präsentations-Erzeugung öffnen** oder Befehl **Präsentation aus aktueller Notiz erzeugen**) sendet Notiz-Inhalte an einen **von dir konfigurierten OpenAI-kompatiblen LLM-Endpoint** (Standard `http://localhost:1234`, also ein lokales LM Studio). Kein Cloud-Dienst ist beteiligt, solange du den Endpoint nicht auf einen richtest (oder der LLM Endpoint Manager dir einen **Claude**-Endpunkt liefert: dann geht der Notiz-Inhalt an Anthropic).

Der Tab **Erzeugen** trägt eine **Modellzeile** (die Modell-Liste des aktiven Endpunkts, *Automatisch*, eine Aktualisieren-Taste und die Denkstufe): Ein dort gewähltes Modell ist dieselbe Wahl wie in den Einstellungen, und während ein Deck entsteht, ist die Zeile gesperrt.

Ist das Plugin **LLM Endpoint Manager** installiert, kommen die Endpunkte (samt Schlüsseln) stattdessen von ihm: Der Einstellungs-Tab bietet dann eine Endpunkt- und Modellwahl, und deine lokale Liste bleibt als Rückfall erhalten, wenn der Manager aus ist. Der Manager kann auch **Claude** (native Messages-API) als Endpunkt liefern; Claude nimmt keine Temperatur, das Plugin sendet deshalb keine, und „Denken aus“ heißt dort die niedrigste Denkstufe. Mit einem Claude-Endpunkt geht der Inhalt der Notiz, aus der du erzeugst, an Anthropic.

Hat der Manager für das gewählte Modell ein **Modellprofil**, gelten dessen Sampling-Werte, Temperatur, Denkstufe und Antwortlänge für die Erzeugungs-Anfragen. Deine eigenen Werte unter **Anfrage** gehen vor; die Antwortlänge eines Profils gilt anstelle von **Max. Ausgabe-Tokens**. Die Einstellungszeile **Ins Modellprofil übernehmen** erscheint, sobald **Max. Ausgabe-Tokens** von der Vorgabe abweicht.

- **Erreichbarkeits-Pings, Modell-Listen und die Kontextlänge des Modells** werden abgefragt, wenn du den Tab **Erzeugen** (oder die Aktualisieren-Taste seiner Modellzeile) oder den Einstellungs-Tab öffnest (der Einstellungs-Tab zeigt die Kontextlänge unter jeder Endpunkt-Zeile mit Modell). Das sind automatische Requests an die konfigurierten Endpoints.
- **Notiz-Inhalte werden nur gesendet, wenn du einen Lauf startest** (**Erzeugen**, **Ändern** oder den Befehl **Präsentation aus aktueller Notiz erzeugen**; beim Ändern geht auch der vorige Entwurf mit). Geheimnisse im Text (private Schlüssel, Bearer-Token, API-Schlüssel) werden auf dem Weg hinaus durch Platzhalter ersetzt; das erzeugte Deck bekommt die Originale zurück.
- Keine Telemetrie, keine Analyse, keine Drittanbieter.
- **Netzinhalte eines Decks sind gesperrt, bis du sie erlaubst** (zum Beispiel `![](https://…)`, rohes HTML oder ein Mermaid-Diagramm mit einem Bild aus dem Netz). Die Vorschau meldet dann *Netzinhalte dieses Decks sind gesperrt.* und bietet **Für dieses Deck erlauben** an; **Sperren** nimmt es zurück. Ohne Erlaubnis laden weder die Vorschau noch der PNG-, PDF- oder HTML-Export etwas davon, und ein Mermaid-Diagramm, das etwas laden könnte, wird nicht gezeichnet. Die Erlaubnis gilt nur auf diesem Gerät, für den Pfad dieser Notiz. Ist sie erteilt, werden die Netzinhalte von ihrem Server angefragt, sobald die Folie angezeigt oder exportiert wird. Die HTML-Datei lässt Bilder aus dem Netz immer leer, und die Vorschau im Tab **Erzeugen** bleibt immer gesperrt. Eigenes CSS und Theme-Dateien, die etwas von außen laden würden, werden in jedem Fall weggelassen, mit einem Hinweis.

### Server-CORS

Das Streaming läuft über `XMLHttpRequest` unter der Obsidian-Origin; der Endpoint muss also Cross-Origin-Requests erlauben. LM Studios CORS-Schalter muss an sein; Ollama braucht `OLLAMA_ORIGINS=app://obsidian.md` (oder `*`). Beantwortet der Endpoint den Ping, verweigert aber den Stream, **fällt das Plugin automatisch auf einen Non-Streaming-Request zurück** (die Live-Token-Ansicht entfällt, das Deck entsteht trotzdem).

## Dokumentation

- [Dokumentations-Index](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/README.md) — alle Anleitungen an einem Ort (englisch).
- [Getting started](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/getting-started.md) — von der Installation bis zum ersten exportierten Deck (englisch).
- [Troubleshooting](https://github.com/johannes-kaindl/slide-deck/blob/main/docs/troubleshooting.md) — die genaue Meldung, ihre Ursache und die Abhilfe (englisch).

## Lizenz

Code: [AGPL-3.0-or-later](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSE) — eine kommerzielle Lizenz gibt es auf Anfrage, siehe [`LICENSING.md`](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSING.md).

Dokumentation: [CC BY-SA 4.0](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSE-DOCS).

Eingebettete Titelschriften von drei Themes: SIL Open Font License 1.1, siehe [`LICENSE-FONTS.md`](https://github.com/johannes-kaindl/slide-deck/blob/main/LICENSE-FONTS.md).

Autor: Johannes Kaindl — <https://jkaindl.de>
