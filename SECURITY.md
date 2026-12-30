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

- **The renderer is local, your note's web resources are not.** markdown-it, KaTeX, highlight.js and Mermaid run inside the Obsidian process and the plugin sends nothing to render a deck. A note that points at a web resource (for example `![](https://…)` or raw HTML) makes Obsidian load it from that server when the slide is shown or exported. Custom CSS and theme files that would load something from outside are left out, with a notice. While you type, the preview holds back a web address that was not there a moment ago and loads it once it stays unchanged (about 1.5 seconds), so half-typed addresses are not requested on short pauses; this is no protection against the content of a note.
- **One optional network use: "Generate presentation from note".** Only when you press *Generate* does the plugin send the note's text (secrets such as private keys, bearer tokens and API keys replaced by placeholders) to the LLM endpoint you configured. That endpoint is a local server by default; it can also be a hosted provider you entered or, through the LLM Endpoint Manager, Claude at Anthropic. For the last two the note's content leaves your device. Opening the generation dialog or the settings tab additionally asks the configured endpoints for reachability, model lists and the model's context length. Nothing is sent in the background otherwise.
- **API keys** entered in the plugin's own endpoint list are kept in Obsidian's secret storage, not in `data.json`. A key goes only over `https` or to your own computer, unless you allow plain `http` for that endpoint. Each device remembers the server a key was entered for; if the address of an entry changes to another server, the key is used there only after you allow it or enter a new one.
- **No telemetry.** The plugin does not collect usage data or phone home.
- **No analytics, no remote logging.**
- **Export writes into your vault.** On desktop, PDF export writes `<export folder>/<note name>.pdf` without a print dialog (the system print dialog opens only if saving fails). On mobile, the PDF is written to the hidden folder `.slide-deck-export/` and handed to the share sheet. PNG export writes numbered images to `<export folder>/<note name>/`. The export folder is a vault folder you set (default `Slide-Deck-Export`); a file of the same name is replaced. The export itself transmits nothing.
- **Embedded vault images are resolved locally.** The plugin reads `![[…]]` image files from your vault and embeds them as data-URLs; it uploads no image data.

If you have questions about the plugin's data handling beyond what is described here, the same private contact above applies.
