// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/swiss-grid.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/swiss-grid.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB } from "../hljs-contrast";

export const swissGridPreset: Preset = {
  id: "swiss-grid", label: "Swiss Grid — strict columns on white", baseFontPx: 26,
  tokens: {
    "--sd-bg": "#ffffff",
    "--sd-fg": "#111111",
    "--sd-accent": "#c8102e",
    "--sd-code-bg": "#f0f0ee",
    "--sd-font": '"Helvetica Neue","Arial Nova","Nimbus Sans",Arial,sans-serif',
    "--sd-heading-font": '"Helvetica Neue","Arial Nova","Nimbus Sans",Arial,sans-serif',
    "--sd-mono": 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
    "--sd-muted": "#4d4d4d",
    "--sd-surface": "#f0f0ee",
    "--sd-callout-fg": "#111111",
    "--sd-display-weight": "700",
    "--sd-display-tracking": "-.035em",
    "--sd-size-h1": "1.55em",
    "--sd-size-display": "4.1em",
    "--sd-lh-display": ".98",
    "--sd-eyebrow-fg": "#111111",
    "--sd-eyebrow-tracking": "0",
    "--sd-size-eyebrow": ".85em",
    "--sd-stat-size": "12em",
    "--sd-slot-font": "var(--sd-font)",
    "--sd-slot-size": ".55em",
    "--sd-title-wrap": "balance",
    "--sd-eyebrow-transform": "none",
    "--sd-eyebrow-weight": "700",
    "--sd-radius": "0px",
    "--sd-section-bg": "#c8102e",
    "--sd-section-fg": "#ffffff",
    "--sd-callout-warning-bg": "#111111",
    "--sd-callout-warning-fg": "#ffffff",
    "--sd-callout-danger-bg": "#c8102e",
    "--sd-callout-danger-fg": "#ffffff",
    "--sd-bullet": '""',
    "--sd-title-align": "left",
    "--sd-bullet-nested": '""',
    "--sd-card-size": ".72em",
  },
  extraCss: `
${HLJS_FIX_GITHUB}
/* the bar every slide hangs from: a background layer, because the PNG export drops a border on the slide itself */
.sd-slide{ padding-top:calc(var(--sd-pad,64px) + 14px); background-color:var(--sd-bg); background-image:linear-gradient(#111111,#111111); background-size:100% 14px; background-repeat:no-repeat; }
.sd-slide-header{ top:38px; }
.sd-cover-media,.sd-cover-scrim{ top:14px; height:calc(100% - 14px); }
/* title in the left third, content in the right two thirds; code needs the full width and keeps its title above */
.sd-layout-default .sd-region:has(> h1):not(:has(> pre)){ display:grid; grid-template-columns:minmax(0,1fr) minmax(0,2fr); column-gap:56px; align-content:start; }
.sd-layout-default .sd-region:has(> h1):not(:has(> pre)) > *{ grid-column:2; }
.sd-layout-default .sd-region:has(> h1):not(:has(> pre)) > h1{ grid-column:1; grid-row:1 / span 12; hyphens:auto; hyphenate-limit-chars:14 6 5; }
.sd-layout-default .sd-region:not(:has(> pre)) > h1 + *{ margin-top:0; }
.sd-layout-image-focus .sd-content,.sd-cover-empty .sd-content,.sd-cover-empty .sd-region{ text-align:left; }
.sd-cover-empty .sd-content{ align-items:flex-start; }
.sd-slide ul{ padding-left:0; }
.sd-slide ul > li{ padding-left:1.2em; }
.sd-slide ul > li::before{ width:.42em; height:.42em; left:0; top:.46em; background:var(--sd-accent); transform:none; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li{ border-top:1px solid var(--sd-fg); padding-top:.5em; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li::before{ top:.96em; }
.sd-layout-title .sd-content,.sd-layout-section .sd-content{ align-items:flex-start; justify-content:flex-end; }
.sd-layout-title .sd-region,.sd-layout-section .sd-region{ text-align:left; max-width:100%; padding-bottom:.6em; }
.sd-layout-agenda .sd-region > h1{ font-size:var(--sd-size-display); margin-bottom:.45em; }
.sd-layout-agenda ol > li{ border-top:1px solid var(--sd-fg); padding:.55em 0; font-weight:700; }
.sd-layout-agenda ol{ border-bottom:1px solid var(--sd-fg); }
.sd-layout-agenda ol > li > .sd-item-num{ font-family:var(--sd-font); font-size:1em; font-weight:700; letter-spacing:0; width:33.4%; }
.sd-layout-agenda ol > li > code:last-child{ font-family:var(--sd-font); font-size:.8em; }
.sd-layout-threads ol{ column-gap:56px; row-gap:1.1em; }
.sd-layout-threads ol > li{ background:none; border:none; border-top:6px solid var(--sd-fg); padding:.7em 0 0; }
.sd-layout-threads ol > li > .sd-item-num{ font-family:var(--sd-font); font-weight:700; letter-spacing:0; }
.sd-layout-closing ul > li{ font-family:var(--sd-font); font-size:.85em; padding-left:0; }
.sd-layout-stat .sd-content{ justify-content:flex-end; }
.sd-layout-stat h1{ letter-spacing:-.06em; line-height:.8; margin-left:-.04em; }
.sd-layout-quote .sd-content{ align-items:flex-start; justify-content:flex-start; }
.sd-layout-quote .sd-region{ font-style:normal; font-weight:700; font-size:2em; line-height:1.12; letter-spacing:-.025em; }
.sd-slide blockquote{ border-left:none; padding-left:0; font-style:normal; }
.sd-layout-quote .sd-region blockquote ~ p{ font-size:.45em; letter-spacing:0; padding-left:0; font-weight:400; margin-top:1.4em; }
.sd-slide .sd-callout{ border-left:none; border-top:6px solid #111111; }
.sd-slide .sd-callout-danger{ border-top-color:var(--sd-accent); }
.sd-slide th:first-child,.sd-slide td:first-child{ width:28%; }
.sd-slide thead th{ border-bottom:6px solid var(--sd-fg); }
.sd-slide tbody td{ border-top-color:var(--sd-fg); }
.sd-slide .sd-bar-track{ height:1.5em; border-radius:0; background:none; }
.sd-slide .sd-bar-fill{ background:var(--sd-fg); }
.sd-slide .sd-bar-row:first-child .sd-bar-fill{ background:var(--sd-accent); }
.sd-slide .sd-bar-value{ font-weight:700; }
.sd-slide pre.hljs{ background:#ffffff; border-top:1px solid var(--sd-fg); border-bottom:1px solid var(--sd-fg); padding-inline:0; }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); }
`,
  hljs: "github", mermaid: "neutral",
};
