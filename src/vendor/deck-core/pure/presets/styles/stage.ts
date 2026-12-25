// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/stage.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/stage.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB_DARK } from "../hljs-contrast";

export const stagePreset: Preset = {
  id: "stage", label: "Stage — large and calm, for an audience", baseFontPx: 28,
  tokens: {
    "--sd-bg": "#1c1030",
    "--sd-fg": "#ffffff",
    "--sd-accent": "#ffb84d",
    "--sd-code-bg": "#2a1a45",
    "--sd-font": 'Avenir,Montserrat,Corbel,"URW Gothic",source-sans-pro,sans-serif',
    "--sd-heading-font": 'Avenir,Montserrat,Corbel,"URW Gothic",source-sans-pro,sans-serif',
    "--sd-mono": 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
    "--sd-muted": "#cbbfe0",
    "--sd-surface": "#2a1a45",
    "--sd-callout-fg": "#ffffff",
    "--sd-display-weight": "300",
    "--sd-display-tracking": "-.03em",
    "--sd-size-h1": "2.05em",
    "--sd-size-display": "4.1em",
    "--sd-lh-display": "1.06",
    "--sd-eyebrow-font": "var(--sd-font)",
    "--sd-eyebrow-tracking": "0",
    "--sd-size-eyebrow": ".95em",
    "--sd-stat-size": "15em",
    "--sd-slot-font": "var(--sd-font)",
    "--sd-slot-size": ".55em",
    "--sd-pad": "56px 88px 64px",
    "--sd-title-wrap": "balance",
    "--sd-title-align": "center",
    "--sd-eyebrow-transform": "none",
    "--sd-eyebrow-weight": "500",
    "--sd-radius": "16px",
    "--sd-section-bg": "#ffb84d",
    "--sd-section-fg": "#1c1030",
    "--sd-callout-warning-bg": "#ffb84d",
    "--sd-callout-warning-fg": "#1c1030",
    "--sd-callout-danger-bg": "#ffffff",
    "--sd-callout-danger-fg": "#1c1030",
    "--sd-card-size": ".72em",
  },
  extraCss: `
${HLJS_FIX_GITHUB_DARK}
.sd-slide{ background-color:var(--sd-bg); background-image:radial-gradient(90% 75% at 50% 108%,#4a2a7a 0%,rgba(74,42,122,0) 70%); }
/* Mermaid paints the ground of its edge labels in --sd-bg, which would show on the glow */
.sd-slide:has(.sd-mermaid){ background-image:none; }
.sd-layout-title .sd-region p{ color:var(--sd-muted); font-size:1.1em; }
.sd-layout-section{ background-image:none; }
/* a list whose items lead with a bold phrase has no bullets: the phrase is bright, the rest recedes */
.sd-layout-default .sd-region > ul:has(> li > strong:first-child){ padding-left:0; width:fit-content; margin-inline:auto; }
.sd-layout-default .sd-region > ul:has(> li > strong:first-child) > li{ color:var(--sd-muted); }
.sd-layout-default .sd-region > ul > li > strong:first-child{ color:var(--sd-fg); font-weight:600; }
.sd-layout-default .sd-region > ul:has(> li > strong:first-child) > li::before{ content:none; }
.sd-layout-default .sd-region > ul:has(> li > strong:first-child) > li + li{ margin-top:.85em; }
.sd-layout-agenda ol{ border-bottom:none; width:fit-content; margin-inline:auto; }
.sd-layout-agenda ol > li{ border-top:none; font-weight:400; font-size:1.3em; padding:.32em 0; }
.sd-layout-agenda ol > li > .sd-item-num{ font-family:var(--sd-font); font-size:1em; letter-spacing:0; width:1.8em; }
.sd-layout-agenda ol > li > code:last-child{ font-family:var(--sd-font); font-size:.7em; letter-spacing:0; padding-left:3em; }
.sd-layout-threads ol > li{ border:none; padding:1em 1.2em; }
.sd-layout-threads ol > li > .sd-item-num{ font-family:var(--sd-font); letter-spacing:0; }
.sd-layout-closing .sd-region > h1{ max-width:none; }
.sd-layout-closing ul{ width:fit-content; margin-inline:auto; }
.sd-layout-closing ul > li{ font-family:var(--sd-font); font-size:.9em; }
.sd-layout-stat .sd-content{ align-items:center; }
.sd-layout-stat .sd-region{ text-align:center; }
.sd-layout-stat h1{ font-weight:300; letter-spacing:-.06em; line-height:.9; }
.sd-layout-quote .sd-region{ font-style:normal; font-weight:300; font-size:2.1em; line-height:1.2; letter-spacing:-.02em; text-align:center; }
.sd-slide blockquote{ border-left:none; padding:0; font-style:normal; }
.sd-layout-quote .sd-region blockquote ~ p{ font-size:.45em; letter-spacing:0; padding-left:0; font-weight:400; }
.sd-slide .sd-callout{ border-left:none; }
.sd-slide pre.hljs{ padding:1em 1.2em; }
.sd-slide thead th{ border-bottom:none; color:var(--sd-accent); font-weight:500; }
.sd-slide tbody td{ border-top:1px solid rgba(203,191,224,.35); }
.sd-slide .sd-bar-track{ height:.5em; border-radius:99px; background:rgba(203,191,224,.25); }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); }
`,
  hljs: "github-dark", mermaid: "dark",
};
