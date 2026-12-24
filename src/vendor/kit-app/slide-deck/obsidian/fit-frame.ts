// vendored from obsidian-kit@0.167.0, src/apps/slide-deck/obsidian/fit-frame.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { Platform } from "obsidian";

/** Passt einen Deck-Rahmen an die Breite `avail` an (Vorschau-Tab und Ergebnis-Vorschau im Auftrags-Fenster). */
export function fitDeckFrame(frame: HTMLIFrameElement, host: HTMLElement, deckWidth: number, avail: number): void {
  if (avail <= 0) return;
  const factor = Math.min(1, avail / deckWidth);
  if (Platform.isDesktopApp) {
    // Chromium honours `zoom` and reflows, so the scrollbar stays correct.
    frame.style.setProperty("zoom", String(factor));
    return;
  }
  // iOS/iPadOS WebView ignores `zoom` on the iframe element → the 1280px deck
  // overflows the pane. Use transform:scale and size the host to the scaled box
  // so the parent lays out + scrolls correctly.
  const h = frame.contentDocument?.documentElement.scrollHeight ?? 0;
  // transform-origin is static (.sd-deck-iframe in styles.css); overflow:hidden is the
  // .sd-deck-host-scaled modifier. Only the per-render scale + box size are inline.
  frame.style.setProperty("transform", `scale(${factor})`);
  host.style.setProperty("width", `${deckWidth * factor}px`);
  host.style.setProperty("height", `${h * factor}px`);
  host.classList.add("sd-deck-host-scaled");
}
