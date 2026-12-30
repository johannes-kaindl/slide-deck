# Security Policy

## Supported Versions

Security updates are provided for the most recently released version of Slide Deck. Older versions do not receive backported fixes — please update to the latest release.

| Version | Supported          |
| ------- | ------------------ |
| latest release | :white_check_mark: |

## Reporting a Vulnerability

Please do **not** report security vulnerabilities through public issues.

Instead, report them privately by email to **code@jkaindl.de** (PGP-encrypted mail is welcome). You will receive a prompt acknowledgement, and we will keep you informed as the fix progresses.

## Data Handling / Scope

Slide Deck renders and exports on your device; the only network endpoint it calls itself is the one for the optional AI generation:

- **The renderer is local, and web content of a deck is blocked until you allow it.** markdown-it, KaTeX, highlight.js and Mermaid run inside the Obsidian process and the plugin sends nothing to render a deck. A note can point at a web resource (for example `![](https://…)`, raw HTML or a Mermaid diagram). The preview, the exports and the CLI check do not load it until you allow it for that deck with **Allow for this deck** in the preview; a Mermaid diagram that may load something is not drawn until then. Once allowed, the content is requested from its server when the slide is shown or exported. The HTML file never loads images from the web, and the preview of a generated deck always stays blocked. Custom CSS and theme files that would load something from outside are left out in any case, with a notice.
- **What the permission covers.** It is stored on this device only, never in the note or in the plugin's settings file, and belongs to the file path. Renaming or deleting the note in Obsidian removes it. **It stays when the content at that path is replaced**, for example by sync or git: whatever the file contains then may load web content as well. Press **Block** in the preview to take the permission back. While you type in an allowed deck, the preview holds back a web address that was not there a moment ago and loads it once it stays unchanged (about 1.5 seconds), so half-typed addresses are not requested on short pauses; this is no protection against the content of a note.
- **One optional network use: "Generate presentation from note".** Only when you press *Generate* does the plugin send the note's text (secrets such as private keys, bearer tokens and API keys replaced by placeholders) to the LLM endpoint you configured. That endpoint is a local server by default; it can also be a hosted provider you entered or, through the LLM Endpoint Manager, Claude at Anthropic. For the last two the note's content leaves your device. Opening the generation dialog or the settings tab additionally asks the configured endpoints for reachability, model lists and the model's context length. Nothing is sent in the background otherwise.
- **API keys** entered in the plugin's own endpoint list are kept in Obsidian's secret storage, not in `data.json`. A key goes only over `https` or to your own computer, unless you allow plain `http` for that endpoint. Each device remembers the server a key was entered for; if the address of an entry changes to another server, the key is used there only after you allow it or enter a new one.
- **No telemetry.** The plugin does not collect usage data or phone home.
- **No analytics, no remote logging.**
- **Request history is on by default.** The **Generate** tab saves your requests and the results as `.json` files in your vault (default `Slide Deck/History`, 50 entries), so they are synced and backed up like any other file there. **Entries to keep** `0` turns the history off; files that already exist stay.
- **Export writes into your vault.** On desktop, PDF export writes `<export folder>/<note name>.pdf` without a print dialog (the system print dialog opens only if saving fails). On mobile, the PDF is written to the hidden folder `.slide-deck-export/` and handed to the share sheet. PNG export writes numbered images to `<export folder>/<note name>/`. The export folder is a vault folder you set (default `Slide-Deck-Export`); a file of the same name is replaced. The export itself transmits nothing.
- **Embedded vault images are resolved locally.** The plugin reads `![[…]]` image files from your vault and embeds them as data-URLs; it uploads no image data.

If you have questions about the plugin's data handling beyond what is described here, the same private contact above applies.
