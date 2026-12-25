// vendored from obsidian-kit@0.168.0, src/vendor/deck-core/pure/presets/styles/blueprint.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// vendored from deck-core@0.20.2, src/pure/presets/styles/blueprint.ts — do not hand-edit; re-vendor via tools/sync-deck-core.sh
import type { Preset } from "../index";
import { HLJS_FIX_GITHUB_DARK } from "../hljs-contrast";

export const blueprintPreset: Preset = {
  id: "blueprint", label: "Blueprint — a technical drawing", baseFontPx: 24,
  tokens: {
    "--sd-bg": "#0d3a6b",
    "--sd-fg": "#eef5ff",
    "--sd-accent": "#ffd76a",
    "--sd-code-bg": "#0a2f58",
    "--sd-font": 'ui-monospace,"Cascadia Code","Source Code Pro",Menlo,Consolas,"DejaVu Sans Mono",monospace',
    "--sd-heading-font": 'ui-monospace,"Cascadia Code","Source Code Pro",Menlo,Consolas,"DejaVu Sans Mono",monospace',
    "--sd-mono": 'ui-monospace,"Cascadia Code","Source Code Pro",Menlo,Consolas,"DejaVu Sans Mono",monospace',
    "--sd-muted": "#bcd4f2",
    "--sd-surface": "#0d3a6b",
    "--sd-callout-fg": "#eef5ff",
    "--sd-display-weight": "500",
    "--sd-display-tracking": ".01em",
    "--sd-size-h1": "1.4em",
    "--sd-size-display": "2.7em",
    "--sd-lh-display": "1.15",
    "--sd-size-eyebrow": ".75em",
    "--sd-stat-size": "12em",
    "--sd-stat-fg": "#eef5ff",
    "--sd-pad": "76px 84px 84px",
    "--sd-slot-size": ".62em",
    "--sd-title-wrap": "balance",
    "--sd-title-transform": "uppercase",
    "--sd-radius": "0px",
    "--sd-section-bg": "#eef5ff",
    "--sd-section-fg": "#0d3a6b",
    "--sd-bullet": '"+"',
    "--sd-callout-danger-bg": "#eef5ff",
    "--sd-callout-danger-fg": "#0d3a6b",
    "--sd-title-align": "left",
    "--sd-card-size": ".74em",
  },
  extraCss: `
${HLJS_FIX_GITHUB_DARK}
/* graph paper and a drawing frame, both as background layers */
.sd-slide{ --bp-line:var(--sd-fg); --bp-grid:rgba(238,245,255,.10); background-color:var(--sd-bg);
  background-image:
    linear-gradient(var(--bp-line),var(--bp-line)),linear-gradient(var(--bp-line),var(--bp-line)),linear-gradient(var(--bp-line),var(--bp-line)),linear-gradient(var(--bp-line),var(--bp-line)),
    repeating-linear-gradient(0deg,var(--bp-grid) 0 1px,transparent 1px 32px),
    repeating-linear-gradient(90deg,var(--bp-grid) 0 1px,transparent 1px 32px);
  background-size:calc(100% - 64px) 2px,calc(100% - 64px) 2px,2px calc(100% - 64px),2px calc(100% - 64px),100% 100%,100% 100%;
  background-position:32px 32px,32px calc(100% - 32px),32px 32px,calc(100% - 32px) 32px,0 0,0 0;
  background-repeat:no-repeat; }
.sd-layout-default .sd-region > h1:first-child,.sd-region-title > h1,:is(.sd-layout-agenda,.sd-layout-threads,.sd-layout-image-focus) .sd-region > h1{ border-bottom:2px dashed var(--sd-muted); padding-bottom:.45em; }
.sd-layout-image-focus .sd-content,.sd-cover-empty .sd-content,.sd-cover-empty .sd-region{ text-align:left; }
.sd-cover-empty .sd-content{ align-items:flex-start; }
.sd-layout-title .sd-content,.sd-layout-section .sd-content{ align-items:flex-start; }
.sd-layout-title .sd-region,.sd-layout-section .sd-region{ text-align:left; max-width:100%; }
.sd-layout-title h1,.sd-layout-section h1{ border-left:2px solid var(--sd-accent); padding-left:.5em; }
/* title block: the four slots are boxes on the frame, header top right, the others along the bottom edge */
.sd-slide-header,.sd-slide-footer,.sd-slide-pagination,.sd-slide-sender{ box-sizing:border-box; line-height:1.4; background:var(--sd-bg); border:2px solid var(--bp-line); padding:.55em 1.1em; color:var(--bp-line); }
.sd-slide-header{ top:32px; right:32px; }
.sd-slide-footer{ bottom:32px; left:32px; }
.sd-slide-pagination{ bottom:32px; right:32px; }
.sd-slide-sender{ bottom:32px; right:0; left:0; margin-inline:auto; width:fit-content; }
.sd-slide.sd-layout-cover-image:not(.sd-cover-empty) .sd-slide-header{ background:var(--sd-bg); padding:.55em 1.1em; }
.sd-slide ul > li::before{ transform:none; font-weight:700; }
:is(.sd-layout-default,.sd-layout-two-column,.sd-layout-columns-3) .sd-region > ol{ padding-left:1.9em; }
.sd-layout-agenda ol > li{ font-weight:400; border-top:none; padding:.45em 0; font-size:1em; }
.sd-layout-agenda ol{ border-bottom:none; }
.sd-layout-agenda ol > li > .sd-item-num{ font-size:1em; border:2px solid var(--sd-accent); width:2.6em; text-align:center; letter-spacing:0; padding:.15em 0; }
.sd-layout-agenda ol > li > code:last-child{ font-size:.8em; }
.sd-layout-threads ol > li{ border:2px solid var(--bp-line); }
.sd-layout-closing ul > li{ font-size:.85em; }
.sd-layout-stat .sd-region{ width:100%; }
.sd-layout-stat h1{ width:fit-content; border-bottom:2px solid var(--sd-accent); font-weight:300; padding:0 .15em .08em 0; }
.sd-layout-quote .sd-region{ font-style:normal; font-size:1.35em; border:2px solid var(--bp-line); padding:1.2em 1.4em; background:var(--sd-bg); }
.sd-slide blockquote{ border-left:none; padding:0; font-style:normal; }
.sd-layout-quote .sd-region blockquote ~ p{ padding-left:0; font-size:.68em; }
.sd-slide .sd-callout{ border:2px solid var(--bp-line); padding:.45em .7em; }
.sd-slide .sd-callout-warning{ border:2px dashed var(--sd-accent); }
.sd-slide .sd-callout-warning .sd-callout-title{ color:var(--sd-accent); }
.sd-slide pre.hljs{ border:2px solid var(--sd-muted); }
.sd-slide .hljs-comment,.sd-slide .hljs-code,.sd-slide .hljs-formula{ color:#a9bdd6; }
.sd-slide :not(pre) > code{ color:var(--sd-accent); }
.sd-layout-agenda ol > li > code:last-child{ color:var(--sd-muted); }
.sd-slide table{ border:2px solid var(--bp-line); background:var(--sd-bg); }
.sd-slide th,.sd-slide td,.sd-slide th:first-child,.sd-slide td:first-child{ padding-inline:.8em; }
.sd-slide th:first-child,.sd-slide td:first-child{ width:27%; }
.sd-slide thead th{ border-bottom:2px solid var(--bp-line); font-weight:500; color:var(--sd-accent); }
.sd-slide tbody td{ border-top:1px dashed var(--sd-muted); }
.sd-slide th + th,.sd-slide td + td{ border-left:1px dashed var(--sd-muted); }
.sd-slide .sd-bar-track{ height:1.3em; border-radius:0; background:none; border:2px solid var(--bp-line); box-sizing:border-box; }
.sd-slide .sd-bar-fill{ background:repeating-linear-gradient(135deg,var(--bp-line) 0 2px,transparent 2px 9px); }
.sd-slide .sd-bar-row:first-child .sd-bar-fill{ background:var(--sd-accent); }
/* divider slide: everything on it follows the two section colours */
.sd-layout-section{ --sd-bg:var(--sd-section-bg); --sd-fg:var(--sd-section-fg); --sd-accent:var(--sd-section-fg); --sd-muted:var(--sd-section-fg); --bp-grid:rgba(13,58,107,.12); --sd-size-display:3.6em; }
`,
  hljs: "github-dark", mermaid: "dark",
};
