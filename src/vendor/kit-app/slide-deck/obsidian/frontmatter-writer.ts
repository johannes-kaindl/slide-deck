// vendored from obsidian-kit@0.172.0, src/apps/slide-deck/obsidian/frontmatter-writer.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { themePropertyToSet } from "./theme-registry";
import { type App, type TFile } from "obsidian";
import { editFrontmatter } from "../../../kit-obsidian/edit-frontmatter";

/** Surgically set the note's theme in the frontmatter (creates the YAML block if absent). Goes through the open editor; throws, naming the note, when the change is not on the disk. */
export async function setNoteTheme(app: App, file: TFile, key: string): Promise<void> {
  await editFrontmatter(app, file, (props) => { props[themePropertyToSet(props)] = key; });
}
