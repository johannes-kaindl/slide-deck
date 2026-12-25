# Fonts embedded in Slide Deck

Three built-in themes carry a subset (Latin, no hinting) of a free title font inside `main.js`, as a `data:` URL. Nothing is loaded from the web. All three fonts are licensed under the [SIL Open Font License 1.1](https://openfontlicense.org), and none declares a Reserved Font Name. Copyright and licence text also stay in the name table of each embedded font.

| Theme | Font | Copyright |
|---|---|---|
| `broadsheet` | Bodoni Moda (optical size 28, bold) | 2020 The Bodoni Moda Project Authors (https://github.com/indestructible-type/Bodoni) |
| `workshop` | Nunito (weight 400 to 900) | 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito) |
| `poster` | Barlow Condensed Black | 2017 The Barlow Project Authors (https://github.com/jpt/barlow) |

Files: `src/vendor/deck-core/pure/presets/fonts/`. The rest of the plugin is licensed as described in the README.
