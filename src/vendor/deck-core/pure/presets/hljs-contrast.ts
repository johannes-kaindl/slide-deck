// vendored from obsidian-kit@0.167.0, src/vendor/deck-core/pure/presets/hljs-contrast.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.19.0, src/pure/presets/hljs-contrast.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
/** Ersatzfarben für die Code-Hervorhebung: die mitgelieferten highlight.js-Themes setzen einzelne
 *  Farben unter 4,5:1 auf dem Codegrund der Vorlagen (gemessen, `tests/pure/preset-contrast.test.ts`).
 *  Die Selektoren tragen `.sd-slide` davor und schlagen so das Theme. */
const rule = (classes: string[], color: string): string => `${classes.map((c) => `.sd-slide ${c}`).join(",")}{ color:${color}; }`;

/** Zum Theme `github` (helle Vorlagen): Schlüsselwörter, eingebaute Namen, Kommentare, Tag-Namen. */
export const HLJS_FIX_GITHUB = [
  rule([".hljs-doctag", ".hljs-keyword", ".hljs-meta .hljs-keyword", ".hljs-template-tag", ".hljs-template-variable", ".hljs-type", ".hljs-variable.language_"], "#b31d28"),
  rule([".hljs-built_in", ".hljs-symbol"], "#953800"),
  rule([".hljs-code", ".hljs-comment", ".hljs-formula"], "#57606a"),
  rule([".hljs-name", ".hljs-quote", ".hljs-selector-pseudo", ".hljs-selector-tag"], "#116329"),
].join("\n");

/** Zum Theme `github-dark`: Abschnittsüberschriften. */
export const HLJS_FIX_GITHUB_DARK = rule([".hljs-section"], "#58a6ff");

/** Zum Theme `gruvbox-dark-hard`: Kommentare. */
export const HLJS_FIX_GRUVBOX = rule([".hljs-comment"], "#928374");
