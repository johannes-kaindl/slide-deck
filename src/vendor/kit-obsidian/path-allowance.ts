// vendored from obsidian-kit@0.173.0, src/obsidian/path-allowance.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Eine Erlaubnis je Datei, die nur auf diesem Gerät gilt (`app.loadLocalStorage`, je Vault): nie in data.json oder in der Notiz, sie reist also mit keiner Datei mit.
// Der Verbraucher räumt sie beim Löschen und Umbenennen (`set(app, path, false)`), damit sie nicht an einem Pfad für eine andere Datei stehen bleibt.

import { createDeviceStore, deviceFlag, type DeviceStorageApp, type DeviceValue, type DeviceWriteResult } from "./device-store";

export interface PathAllowance {
  /** Ohne Pfad (keine Datei) nie erlaubt. */
  allowed(app: DeviceStorageApp, path: string | undefined): boolean;
  set(app: DeviceStorageApp, path: string, allowed: boolean): DeviceWriteResult;
}

/** Der Schlüssel ist `<namespace>-<name>:<path>`. */
export function pathAllowance(namespace: string, name: string): PathAllowance {
  const value = (app: DeviceStorageApp, path: string): DeviceValue<boolean> => createDeviceStore(app, namespace).value(`${name}:${path}`, deviceFlag(false));
  return {
    allowed: (app, path) => path !== undefined && value(app, path).get(),
    set: (app, path, allowed) => (allowed ? value(app, path).set(true) : value(app, path).clear()),
  };
}
