// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/render/callouts.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/render/callouts.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type MarkdownIt from "markdown-it";

const RE = /^\[!(\w+)\]([+-]?)\s*(.*)$/;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function calloutPlugin(md: MarkdownIt): void {
  md.core.ruler.after("block", "sd_callouts", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const open = tokens[i];
      if (open === undefined || open.type !== "blockquote_open") continue;
      // find first inline token inside the blockquote
      let j = i + 1;
      while (j < tokens.length && tokens[j]?.type !== "inline") j++;
      const inline = tokens[j];
      if (inline === undefined) continue;
      // match only against the first line of the inline content (content can be multi-line)
      const lines = inline.content.split("\n");
      const m = RE.exec(lines[0] ?? "");
      if (!m) continue;
      const [, typeRaw = "", , title = ""] = m;
      const type = typeRaw.toLowerCase();
      const label = title.trim() || cap(type);

      // Convert blockquote_open to callout opening HTML
      open.type = "html_block";
      open.content =
        `<div class="sd-callout sd-callout-${type}" role="note">` +
        `<div class="sd-callout-title">` +
        `<span class="sd-callout-icon" data-icon="${type}"></span>` +
        `<span class="sd-callout-label">${md.utils.escapeHtml(label)}</span>` +
        `</div>` +
        `<div class="sd-callout-body">`;
      open.tag = "";

      // Replace the inline token's content: drop the [!type] title line, keep body lines.
      // Leave `children` empty — markdown-it's "inline" core rule runs after this one and
      // parses `content` into `children`. Pre-parsing here too would make that rule APPEND a
      // second copy to the same array, rendering the body twice.
      const bodyLines = lines.slice(1);
      inline.content = bodyLines.join("\n").trim();
      inline.children = [];

      // Find matching blockquote_close and convert to closing HTML
      let depth = 0;
      for (let k = i + 1; k < tokens.length; k++) {
        const t = tokens[k];
        if (t === undefined) break;
        if (t.type === "blockquote_open") depth++;
        else if (t.type === "blockquote_close") {
          if (depth === 0) {
            t.type = "html_block";
            t.content = `</div></div>`;
            t.tag = "";
            break;
          }
          depth--;
        }
      }
    }
    return true;
  });
}
