---
plugin: slide-deck
bereich: how-to
summary: "Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do."
---

# Troubleshooting

Each entry starts with what you see — the wording is the plugin's own English text — then the cause and what to do. If yours is not here, see [Getting help](#getting-help).

## The preview is empty

> No slides. Separate slides with a line containing only --- Open a Markdown note, then click Refresh.

**Cause:** no Markdown note is active, or the note has no `---` separators, so there is nothing to split.

**Fix:** open the note you want to present, put a line with only `---` between slides, and press **Refresh**. The `---` pair at the top of a note is the frontmatter, not a separator.

## Pictures from the web are missing

> Web content in this deck is blocked.

**Cause:** a deck loads nothing from the web until you allow it for that deck on this device. A Mermaid diagram that may load something shows *Diagram not drawn: it may load content from the web.* instead.

**Fix:** press **Allow for this deck** in the preview, then export again. Renaming the note removes the permission, so allow it again. In the HTML file, images from the web stay empty even then: save them in the vault first.

## A generated deck was not saved, or a slide became plain text

> The deck was not saved: it contains a remote source that could not be neutralised (slide 2). Slide(s) 2 contained a remote source and were saved as plain text.

**Cause:** the model wrote something a browser would load from the internet without a click (a remote image, a `<style>` with `url(…)`, a Mermaid diagram with `img: "https://…"`, a `click … href`, or an HTML attribute such as `src=` inside a label). Because secrets in your note are put back into the answer, such a source could leak them, so the plugin checks every generated slide a second time before it saves the deck.

**Fix:** nothing, for the first message; the slide is readable as text and you can rewrite it. For the second, run the generation again. Decks you write yourself are not touched.

## Slide Deck does not start

> Slide Deck has not started, because its settings file cannot be read (…).

**Cause:** the plugin's `data.json` is damaged, only half synced or held by another program. Until it can be read, the sidebar, the commands, the settings tab and the image slots are missing. The file stays as it is. If you closed the notice, **Slide Deck: Check settings file** in the command palette shows it again.

**Fix:** if a sync is still running or another program is using the file, let it finish. Otherwise restore the file from a backup or from the version history of Obsidian Sync. Slide Deck then starts by itself.

If there is no good version, press **Start over with default settings** in the notice. All settings go back to their defaults. Your synced devices get the new settings too. The damaged file stays in the plugin folder as `data-unreadable-….json`. It can contain passwords or tokens, so delete it when you no longer need it.

> Slide Deck: The damaged settings file could not be renamed, so nothing was changed (…).

**Fix:** check whether the file is write-protected or in use by another program, then run **Slide Deck: Check settings file** and try again.

## A slide is flagged as overflowing

> Slide 2: content overflows — condense it

**Cause:** the slide's content does not fit the canvas (1280×720 for 16:9, 960×720 for 4:3) even after scaling down to the font floor (**Minimum body font size**, default 24 px). Text is never shrunk below that floor.

**Fix:** shorten the slide, split it in two, or lower `minFontPx` in the note's frontmatter or in the settings if you accept smaller text.

## An embed is missing

> Slide 3: embed not found

**Cause:** the slide embeds an image or note (`![[…]]`) that does not resolve in the vault.

**Fix:** check the file name and that the file still exists.

## Export failed

> Export failed: {reason} No active note.

**Cause:** an export needs an active note. Beyond that the reason names what went wrong, for example the export folder could not be written.

**Fix:** open the note first; check the **Export folder** setting and that the vault can write there.

## PDF: nothing is saved

> Saving the PDF failed ({reason}); opening the print dialog instead. Print failed. The export could not be shared.

**Cause:** on desktop the PDF is written into your export folder without a dialog. If that fails, the system print dialog opens instead, and "Print failed." appears if the dialog is dismissed or the system refuses. On mobile the export hands a finished PDF to the share sheet ("The export could not be shared." if writing or sharing it fails).

**Fix:** check that the vault can write to the **Export folder**; in the print dialog, choose "Save as PDF". On mobile pick a target for the PDF in the share sheet. For files without a PDF step use **Export presentation to image series**.

## The theme is not applied

**Cause:** a `theme:` key that matches no theme falls back to `kami` without a warning; a user theme's key is its file name without `.css`, and it is only found in the **Themes folder** (default `Slide-Deck-Themes`).

**Fix:** open **Settings → Slide Deck → Available themes** — it lists every valid key live. See [Write your own theme](themes/THEMING-GUIDE.md).

## Generate: no endpoint reachable

> No endpoint reachable — check the AI settings.

**Cause:** none of the endpoints answers, or no model is chosen. Under **Settings → Slide Deck → AI (local)** each row shows its own status:

| Row status | Meaning |
|---|---|
| Connection refused — server not running or wrong port. | The server is off, or the port in the address is wrong. |
| Timed out — network unreachable. | The machine is not reachable from here (wrong network, VPN off?). |
| Access denied — API key missing or invalid. | The server wants an API key. Enter it on that row. |
| Not reachable — {reason} | Nothing answers at that address; the reason names what went wrong. |

**Fix:** start the server, load a model, press **Test connection**, and choose the model in the **Model** row of the Generate tab (its refresh button re-reads the list) or in the endpoint row's dropdown.

## Generate: the stream is refused

> The endpoint answered the ping but refused the stream (likely CORS). Enable CORS on the server (e.g. OLLAMA_ORIGINS); it fell back to non-streaming.

**Cause:** the live stream comes from the origin `app://obsidian.md` and the server refuses it. The deck is still generated, only without the live token view.

**Fix:** enable CORS — in LM Studio the CORS toggle in the server settings; for Ollama `OLLAMA_ORIGINS=app://obsidian.md`.

## Generate: the deck is invalid or incomplete

> The model did not return a valid deck ({reason}). Deck written but may be incomplete — token limit reached. Server error: {reason}. Load the model or raise its context length, then retry.
>
> Server error: no answer from the endpoint (no data for 120s). Load the model or raise its context length, then retry. The note may exceed the model context (~N tokens vs M). Consider shortening it.

**Cause:** the model returned something that is not a deck, hit its output limit, or the note is larger than the model's context window. The text after “Server error:” is the server's own message (for example an unknown model or a full context); “no answer from the endpoint” means the server sent nothing for two minutes during a running answer, or for ten minutes before the first byte.

**Fix:** use a larger model, raise **Max output tokens** in the AI settings, or shorten the note. If the note already looks like a deck ("This note already looks like a deck.") choose **New copy** rather than replacing it.

## The image slot has no Generate button

> Local Image Generator is not available.

**Cause:** image slots need the **Local Image Generator** plugin (desktop only), installed and enabled.

**Fix:** install and enable it (the card links to how). Other messages come from that plugin: "No image server configured. Set an endpoint in Local Image Generator." or "The image server does not answer."

## Getting help

Still stuck? [Open an issue](https://github.com/johannes-kaindl/slide-deck/issues) with your Obsidian version, the plugin version (Settings → Community plugins), your platform (desktop or mobile) and the exact message you saw.
