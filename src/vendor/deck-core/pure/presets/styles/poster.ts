// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/poster.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/poster.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB_DARK } from "../hljs-contrast";
import { POSTER_FONT_CSS } from "../fonts/poster";

export const posterPreset: Preset = {
  id: "poster", label: "Poster — loud capitals on yellow", baseFontPx: 28,
  fontCss: POSTER_FONT_CSS,
  tokens: {
    "--sd-bg": "#ffd400",
    "--sd-fg": "#0a0a0a",
    "--sd-accent": "#0a0a0a",
    "--sd-code-bg": "#0a0a0a",
    "--sd-font": '"Avenir Next","Helvetica Neue","Segoe UI",Roboto,Arial,sans-serif',
    "--sd-heading-font": '"Deck Poster", "Avenir Next Condensed",Bahnschrift,"DIN Condensed","Franklin Gothic Medium","Nimbus Sans Narrow",sans-serif-condensed,Impact,sans-serif',
    "--sd-mono": 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
    "--sd-muted": "#2b2400",
    "--sd-surface": "#ffd400",
    "--sd-callout-fg": "#0a0a0a",
    "--sd-display-weight": "900",
    "--sd-display-tracking": "-.02em",
    "--sd-size-h1": "2.7em",
    // 6em on a 16:9 slide; the narrower 4:3 slide gets 126 px, else a long title runs off the picture slide.
    "--sd-size-display": "min(6em, calc(var(--sd-w, 1280px) * .1313))",
    "--sd-lh-display": ".88",
    "--sd-eyebrow-font": "var(--sd-heading-font)",
    "--sd-eyebrow-tracking": ".02em",
    "--sd-size-eyebrow": "1.2em",
    "--sd-stat-size": "19em",
    "--sd-slot-font": "var(--sd-heading-font)",
    "--sd-slot-size": ".75em",
    "--sd-pad": "44px 52px 56px",
    "--sd-title-wrap": "balance",
    "--sd-title-transform": "uppercase",
    "--sd-eyebrow-weight": "800",
    "--sd-radius": "0px",
    "--sd-section-bg": "#0a0a0a",
    "--sd-section-fg": "#ffd400",
    "--sd-callout-tip-bg": "#ffffff",
    "--sd-callout-danger-bg": "#0a0a0a",
    "--sd-callout-danger-fg": "#ffd400",
    "--sd-bullet": '""',
    "--sd-title-align": "left",
    "--sd-bullet-nested": '"–"',
    "--sd-card-size": ".78em",
  },
  extraCss: `
${HLJS_FIX_GITHUB_DARK}
.sd-slide h2{ font-weight:800; }
.sd-layout-image-focus .sd-content,.sd-cover-empty .sd-content,.sd-cover-empty .sd-region{ text-align:left; }
.sd-cover-empty .sd-content{ align-items:flex-start; }
.sd-layout-title .sd-content,.sd-layout-section .sd-content{ align-items:flex-start; justify-content:flex-start; }
.sd-layout-title .sd-region,.sd-layout-section .sd-region{ text-align:left; max-width:100%; padding-bottom:0; }
.sd-layout-title .sd-region p{ font-weight:600; font-size:1.05em; max-width:26em; }
.sd-layout-section .sd-content{ justify-content:flex-end; }
.sd-layout-section h1{ letter-spacing:.005em; line-height:.92; }
.sd-layout-default h1,.sd-region-title h1{ letter-spacing:-.005em; line-height:.96; }
/* rules instead of bullets; a nested list keeps a dash */
.sd-region > ul{ padding-left:0; }
.sd-slide ul > li{ font-weight:600; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ul > li{ border-top:5px solid var(--sd-fg); padding-top:.4em; }
.sd-slide ul > li::before{ transform:none; }
.sd-layout-default .sd-region > ul > li > strong:first-child{ font-family:var(--sd-heading-font); font-weight:900; font-size:1.25em; text-transform:uppercase; }
.sd-layout-agenda .sd-region > h1{ font-size:4.4em; margin-bottom:.2em; }
.sd-layout-agenda ol{ border-bottom:5px solid var(--sd-fg); }
.sd-layout-agenda ol > li{ border-top:5px solid var(--sd-fg); padding:.12em 0; font-family:var(--sd-heading-font); font-size:1.75em; font-weight:800; }
.sd-layout-agenda ol > li > .sd-item-num{ font-family:var(--sd-heading-font); font-size:1em; font-weight:800; letter-spacing:0; width:1.6em; }
.sd-layout-agenda ol > li > code:last-child{ font-family:var(--sd-heading-font); font-size:.7em; font-weight:700; letter-spacing:0; }
.sd-layout-threads .sd-region > h1{ margin-bottom:.45em; }
.sd-layout-threads ol > li{ border:5px solid var(--sd-fg); font-weight:600; padding:.5em .8em .6em; line-height:1.35; }
.sd-layout-threads ol > li > .sd-item-num{ font-family:var(--sd-heading-font); font-size:1.2em; letter-spacing:0; }
.sd-layout-threads ol > li > .sd-item-num + strong,.sd-layout-threads ol > li > p > strong:first-child{ font-family:var(--sd-heading-font); font-size:1.7em; font-weight:900; text-transform:uppercase; margin:.1em 0 .15em; line-height:1.05; }
.sd-layout-closing ul > li{ font-family:var(--sd-font); font-size:.95em; }
.sd-layout-closing ul > li > strong:first-child{ font-family:var(--sd-heading-font); font-weight:900; text-transform:uppercase; }
.sd-layout-stat .sd-content{ justify-content:flex-start; }
.sd-layout-stat h1{ line-height:.74; letter-spacing:-.05em; margin-left:-.03em; padding-top:.06em; }
.sd-layout-stat .sd-region > p{ font-weight:700; font-size:1.15em; }
.sd-layout-stat .sd-region > h1 + p{ margin-top:1.3em; }
.sd-layout-quote .sd-content{ align-items:flex-start; }
.sd-layout-quote .sd-region{ font-family:var(--sd-heading-font); font-style:normal; font-weight:900; text-transform:uppercase; font-size:3.3em; line-height:1.04; max-width:100%; }
.sd-slide blockquote{ border-left:none; padding:0; font-style:normal; }
.sd-layout-quote .sd-region blockquote ~ p{ font-family:var(--sd-font); font-size:.3em; text-transform:none; letter-spacing:0; padding-left:0; font-weight:700; line-height:1.3; }
.sd-slide .sd-callout{ border:5px solid #0a0a0a; padding:.35em .6em; font-weight:600; }
.sd-slide .sd-callout-title{ font-family:var(--sd-heading-font); font-weight:900; font-size:1.2em; text-transform:uppercase; }
.sd-slide pre.hljs{ padding:1em 1.1em; }
.sd-slide :not(pre) > code{ color:#ffd400; padding:.08em .35em; }
.sd-layout-agenda ol > li > code:last-child{ color:var(--sd-muted); padding:0; }
.sd-slide thead th{ font-family:var(--sd-heading-font); font-weight:900; text-transform:uppercase; font-size:1.1em; border-bottom:5px solid var(--sd-fg); }
.sd-slide tbody td{ border-top:2px solid var(--sd-fg); font-weight:600; }
.sd-slide .sd-bar-track{ height:2em; border-radius:0; background:none; }
.sd-slide .sd-bar-label,.sd-slide .sd-bar-value{ font-family:var(--sd-heading-font); font-weight:800; font-size:1.4em; }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); --sd-size-display:8.2em; }
`,
  hljs: "github-dark", mermaid: "neutral",
};
