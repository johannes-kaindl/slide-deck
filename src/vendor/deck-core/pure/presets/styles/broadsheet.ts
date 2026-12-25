// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/broadsheet.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/broadsheet.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB } from "../hljs-contrast";
import { BROADSHEET_FONT_CSS } from "../fonts/broadsheet";

export const broadsheetPreset: Preset = {
  id: "broadsheet", label: "Broadsheet — a newspaper page", baseFontPx: 26,
  fontCss: BROADSHEET_FONT_CSS,
  tokens: {
    "--sd-bg": "#f9e4d4",
    "--sd-fg": "#1c1713",
    "--sd-accent": "#0b5563",
    "--sd-code-bg": "#f1d5c1",
    "--sd-font": 'Charter,"Bitstream Charter","Sitka Text",Cambria,"Noto Serif",serif',
    "--sd-heading-font": '"Deck Broadsheet", Didot,"Bodoni 72","Bodoni MT","Noto Serif Display","URW Palladio L",P052,Sylfaen,serif',
    "--sd-mono": 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
    "--sd-muted": "#4f443c",
    "--sd-surface": "#f9e4d4",
    "--sd-callout-fg": "#1c1713",
    "--sd-display-weight": "700",
    "--sd-display-tracking": "-.015em",
    "--sd-size-h1": "2.15em",
    "--sd-size-display": "4.2em",
    "--sd-lh-display": "1",
    "--sd-eyebrow-font": "var(--sd-font)",
    "--sd-eyebrow-fg": "#1c1713",
    "--sd-eyebrow-tracking": ".02em",
    "--sd-size-eyebrow": ".8em",
    "--sd-stat-size": "11em",
    "--sd-slot-font": "var(--sd-font)",
    "--sd-slot-size": ".6em",
    "--sd-pad": "56px 72px 64px",
    "--sd-title-wrap": "balance",
    "--sd-eyebrow-transform": "none",
    "--sd-eyebrow-style": "italic",
    "--sd-eyebrow-weight": "400",
    "--sd-radius": "0px",
    "--sd-section-bg": "#0b5563",
    "--sd-section-fg": "#fdf1e7",
    "--sd-callout-danger-bg": "#1c1713",
    "--sd-callout-danger-fg": "#fdf1e7",
    "--sd-bullet": '"–"',
    "--sd-bullet-fg": "#1c1713",
    "--sd-title-align": "center",
    "--sd-card-size": ".78em",
  },
  extraCss: `
${HLJS_FIX_GITHUB}
/* masthead: the headline sits centred between a double and a single rule */
.sd-layout-default .sd-region > h1:first-child,.sd-region-title > h1,:is(.sd-layout-agenda,.sd-layout-threads,.sd-layout-image-focus) .sd-region > h1{
  border-top:5px double var(--sd-fg); border-bottom:1px solid var(--sd-fg); padding:.22em 0 .3em; }
.sd-layout-title .sd-region{ border-top:7px double var(--sd-fg); border-bottom:7px double var(--sd-fg); padding:.9em 0 1.1em; width:100%; max-width:100%; }
.sd-layout-title .sd-region p{ font-size:1.05em; }
/* a list whose items lead with a bold phrase is set in two newspaper columns, each phrase as a small headline */
.sd-layout-default .sd-region > ul:has(> li > strong:first-child){ columns:2; column-gap:64px; column-rule:1px solid var(--sd-fg); padding-left:0; }
.sd-layout-default .sd-region > ul:has(> li > strong:first-child) > li{ break-inside:avoid; padding-bottom:.55em; }
.sd-layout-default .sd-region > ul:has(> li > strong:first-child) > li::before{ content:none; }
.sd-layout-default .sd-region > ul > li > strong:first-child{ display:block; font-family:var(--sd-heading-font); font-size:1.35em; line-height:1.15; margin-bottom:.15em; }
.sd-layout-two-column .sd-region:last-child:not(.sd-region-title){ border-left:1px solid var(--sd-fg); padding-left:32px; }
.sd-layout-columns-3 .sd-region:not(.sd-region-title) + .sd-region{ border-left:1px solid var(--sd-fg); padding-left:24px; }
/* the paragraph holds its initial: a one-line paragraph would let it reach into the list or code block below */
.sd-layout-two-column .sd-region > p:has(.sd-initial){ display:flow-root; }
.sd-layout-two-column .sd-initial{ font-family:var(--sd-heading-font); font-size:3.3em; line-height:.8; float:left; padding:.06em .08em 0 0; font-weight:700; }
.sd-slide ul > li::before{ transform:none; }
.sd-layout-agenda ol > li{ font-weight:400; font-size:1.05em; border-top-color:rgba(28,23,19,.35); }
.sd-layout-agenda ol > li:first-child{ border-top:none; }
.sd-layout-agenda ol{ border-bottom-color:var(--sd-fg); }
.sd-layout-agenda ol > li > .sd-item-num{ font-family:var(--sd-heading-font); font-size:1.4em; letter-spacing:0; }
.sd-layout-agenda ol > li > code:last-child{ font-family:var(--sd-font); font-style:italic; font-size:.8em; letter-spacing:0; }
.sd-layout-threads ol{ column-gap:64px; row-gap:1em; }
.sd-layout-threads ol > li{ border:none; border-top:1px solid var(--sd-fg); padding:.7em 0 0; }
.sd-layout-threads ol > li > .sd-item-num{ font-family:var(--sd-heading-font); letter-spacing:0; font-size:1.1em; }
.sd-layout-threads ol > li > .sd-item-num + strong,.sd-layout-threads ol > li > p > strong:first-child{ font-family:var(--sd-heading-font); font-weight:700; }
.sd-layout-closing .sd-region > h1{ max-width:none; }
.sd-layout-closing ul{ width:fit-content; margin-inline:auto; border-top:1px solid var(--sd-fg); padding-top:1em; }
.sd-layout-closing ul > li{ font-family:var(--sd-font); font-size:.85em; }
.sd-layout-closing ul > li > strong:first-child{ font-style:italic; }
.sd-layout-stat .sd-content{ align-items:center; }
.sd-layout-stat .sd-region{ text-align:center; }
.sd-layout-quote .sd-region{ font-family:var(--sd-heading-font); font-size:2.2em; line-height:1.12; font-style:italic; text-align:center; }
.sd-slide blockquote{ border-left:none; padding:0; }
.sd-layout-quote .sd-region blockquote::before{ content:"“"; display:block; height:.52em; font-size:3em; line-height:1; font-style:normal; color:var(--sd-accent); }
.sd-layout-quote .sd-region blockquote ~ p{ font-size:.42em; letter-spacing:0; padding-left:0; border-top:1px solid var(--sd-fg); padding-top:.7em; width:fit-content; margin-inline:auto; }
.sd-slide .sd-callout{ border-left:none; border-top:3px solid var(--sd-fg); border-bottom:1px solid var(--sd-fg); padding-inline:0; }
.sd-slide .sd-callout-title{ font-family:var(--sd-heading-font); font-size:1.15em; font-weight:700; }
.sd-slide .sd-callout-danger{ padding-inline:.7em; border-color:var(--sd-callout-danger-bg); }
.sd-slide .sd-callout-tip .sd-callout-title{ color:var(--sd-accent); }
.sd-slide thead th{ border-bottom:1px solid var(--sd-fg); border-top:5px double var(--sd-fg); font-style:italic; font-weight:400; }
.sd-slide tbody td{ border-top-color:rgba(28,23,19,.35); }
.sd-slide .sd-bar-track{ height:1.1em; border-radius:0; background:repeating-linear-gradient(90deg,rgba(28,23,19,.22) 0 1px,transparent 1px 10%); }
.sd-slide pre.hljs{ background:#ffffff; border-top:3px solid var(--sd-fg); border-bottom:1px solid var(--sd-fg); }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); }
`,
  hljs: "github", mermaid: "neutral",
};
