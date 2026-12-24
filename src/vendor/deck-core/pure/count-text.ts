// vendored from obsidian-kit@0.167.0, src/vendor/deck-core/pure/count-text.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.19.0, src/pure/count-text.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
// The number inside a short text ("1.234,5 %", "€ 12"), for the presentation export that counts it up.
// Read the German way like the bars block (`parseBarValue`); the marks are recorded so the running value
// is written the way the author wrote the final one.
import { parseBarValue } from "./render/bars";

export interface CountText {
  prefix: string;
  value: number;
  suffix: string;
  decimals: number;
  /** Decimal mark, `""` for an integer. */
  mark: string;
  /** Thousands mark, `""` when the text is not grouped. */
  group: string;
}

/** Exactly ONE number in the text, else null: "3 → 5" has no single target. A sign stays in the prefix. */
export function parseCountText(text: string): CountText | null {
  const m = /^(\D*)(\d(?:[\d.,]*\d)?)(\D*)$/.exec(text);
  if (!m) return null;
  const [, prefix = "", num = "", suffix = ""] = m;
  const parsed = parseBarValue(num);
  if (!parsed.ok) return null;
  const lastDot = num.lastIndexOf(".");
  const lastComma = num.lastIndexOf(",");
  let mark = "";
  let group = "";
  if (lastDot >= 0 && lastComma >= 0) {
    mark = lastDot > lastComma ? "." : ",";
    group = mark === "." ? "," : ".";
  } else if (lastComma >= 0) {
    mark = ",";
  } else if (lastDot >= 0) {
    if (num.indexOf(".") !== lastDot || num.length - lastDot === 4) group = ".";
    else mark = ".";
  }
  const decimals = mark === "" ? 0 : num.length - num.lastIndexOf(mark) - 1;
  return { prefix, value: parsed.value, suffix, decimals, mark, group };
}
