// Die ganze App liegt in obsidian-kit (`src/apps/slide-deck/`), hier vendort unter `src/vendor/kit-app/slide-deck/`; Änderungen gehören ins Kit, danach `sh tools/sync-kit.sh`.
import { Plugin } from "obsidian";
import { mountSlideDeck } from "./vendor/kit-app/slide-deck";

export default class SlideDeckPlugin extends Plugin {
  async onload(): Promise<void> {
    await mountSlideDeck(this);
  }
}
