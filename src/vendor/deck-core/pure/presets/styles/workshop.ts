// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/workshop.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/workshop.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB } from "../hljs-contrast";
import { WORKSHOP_FONT_CSS } from "../fonts/workshop";

export const workshopPreset: Preset = {
  id: "workshop", label: "Workshop — friendly rounded cards", baseFontPx: 27,
  fontCss: WORKSHOP_FONT_CSS,
  tokens: {
    "--sd-bg": "#dbe9fb",
    "--sd-fg": "#10244a",
    "--sd-accent": "#1b4fd6",
    "--sd-code-bg": "#ffffff",
    "--sd-font": '"Deck Workshop", ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Quicksand,Comfortaa,Manjari,"Arial Rounded MT Bold",Calibri,source-sans-pro,sans-serif',
    "--sd-heading-font": '"Deck Workshop", "Arial Rounded MT Bold",ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Quicksand,Comfortaa,Manjari,Calibri,source-sans-pro,sans-serif',
    "--sd-mono": 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
    "--sd-muted": "#3a4d75",
    "--sd-surface": "#ffffff",
    "--sd-callout-fg": "#10244a",
    "--sd-display-weight": "800",
    "--sd-display-tracking": "-.02em",
    "--sd-size-h1": "1.75em",
    "--sd-size-display": "3.3em",
    "--sd-lh-display": "1.04",
    "--sd-eyebrow-font": "var(--sd-font)",
    "--sd-eyebrow-fg": "#10244a",
    "--sd-eyebrow-tracking": "0",
    "--sd-size-eyebrow": ".85em",
    "--sd-stat-size": "6.2em",
    "--sd-stat-fg": "#10244a",
    "--sd-slot-font": "var(--sd-font)",
    "--sd-slot-size": ".6em",
    "--sd-pad": "52px 64px 60px",
    "--sd-title-wrap": "balance",
    "--sd-eyebrow-transform": "none",
    "--sd-eyebrow-weight": "700",
    "--sd-radius": "22px",
    "--sd-section-bg": "#1b4fd6",
    "--sd-section-fg": "#ffffff",
    "--sd-callout-warning-bg": "#ffcf33",
    "--sd-callout-warning-fg": "#10244a",
    "--sd-callout-danger-bg": "#10244a",
    "--sd-callout-danger-fg": "#ffffff",
    "--sd-diagram-font": '"Hiragino Maru Gothic ProN", Calibri, "Segoe UI", Roboto, sans-serif',
    "--sd-bullet-nested": '"–"',
    "--sd-card-size": ".74em",
  },
  extraCss: `
${HLJS_FIX_GITHUB}
/* every list item is its own card */
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul{ padding-left:0; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li{ background:#ffffff; border-radius:22px; padding:.6em .9em .6em 2.5em; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li + li{ margin-top:.45em; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li::before{ content:""; left:.85em; top:.72em; width:1.05em; height:1.05em; border-radius:50%; background:#ffcf33; transform:none; }
/* eyebrow as a pill */
:is(.sd-layout-title,.sd-layout-section,.sd-layout-agenda,.sd-layout-threads,.sd-layout-closing,.sd-cover-empty) .sd-region > h2{ color:#10244a; background:#ffcf33; border-radius:99px; padding:.35em 1em; width:fit-content; }
:is(.sd-layout-title,.sd-layout-section,.sd-cover-empty) .sd-region > h2{ align-self:center; }
.sd-layout-title .sd-region{ background:#ffffff; border-radius:44px; padding:1.9em 2.2em; }
.sd-layout-agenda ol{ display:grid; grid-template-columns:1fr 1fr; gap:.7em; border-bottom:none; }
.sd-layout-agenda ol > li{ background:#ffffff; border-top:none; border-radius:28px; padding:1.1em 1.1em; align-items:center; font-size:1em; font-weight:700; gap:.8em; }
.sd-layout-agenda ol > li > .sd-item-num{ width:2.3em; height:2.3em; line-height:2.3em; text-align:center; border-radius:50%; background:var(--sd-accent); color:#ffffff; font-family:var(--sd-font); font-size:.9em; font-weight:700; letter-spacing:0; }
.sd-layout-agenda ol > li > code:last-child{ font-family:var(--sd-font); font-size:.72em; letter-spacing:0; }
.sd-layout-threads ol > li{ border:none; padding:1em 1.2em; }
.sd-layout-threads ol > li > .sd-item-num{ font-family:var(--sd-font); font-weight:800; letter-spacing:0; }
.sd-layout-closing ul > li{ font-family:var(--sd-font); font-size:.85em; }
.sd-layout-closing ul > li > strong:first-child{ font-weight:700; }
.sd-layout-stat .sd-content{ align-items:center; }
.sd-layout-stat .sd-region{ text-align:center; }
.sd-layout-stat h1{ background:#ffcf33; border-radius:999px; width:fit-content; min-width:2em; height:2em; line-height:2em; padding-inline:.4em; box-sizing:border-box; margin-inline:auto; }
.sd-layout-quote .sd-region{ font-style:normal; background:#ffffff; border-radius:44px; padding:1.4em 1.6em; font-size:1.45em; font-weight:700; line-height:1.25; }
.sd-slide blockquote{ border-left:none; padding:0; font-style:normal; }
.sd-layout-quote .sd-region blockquote ~ p{ font-size:.55em; letter-spacing:0; padding-left:0; font-weight:500; }
.sd-slide .sd-callout{ border-left:none; padding:.6em .9em; }
.sd-slide pre.hljs{ padding:1em 1.2em; }
.sd-slide :not(pre) > code{ border-radius:9px; }
.sd-slide table{ background:#ffffff; border-radius:26px; padding:.4em 1.1em; }
.sd-slide thead th{ border-bottom:3px solid var(--sd-bg); color:var(--sd-accent); }
.sd-slide tbody td{ border-top:2px solid var(--sd-bg); }
.sd-slide .sd-bars{ background:#ffffff; border-radius:26px; padding:1.1em 1.2em; row-gap:.7em; }
.sd-slide .sd-bar-track{ height:1.25em; border-radius:99px; background:var(--sd-bg); }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); }
`,
  hljs: "github", mermaid: "default",
};
