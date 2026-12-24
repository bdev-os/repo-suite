import {
  GLOBAL_CONFIG_DEFAULT_LABEL,
  LOCAL_CONFIG_FILENAME,
  createEmptySettingsSchema,
  hasAnySettingsData,
  normalizeSettingsSchema,
  normalizeLocalSettingsSchema,
} from "@/config/settings-schema.config";
import type {
  JsonSettingsSchema,
  LoadedSettingsBundle,
} from "@/types/settings.types";

const BROWSER_LOCAL_STORAGE_KEY = "bdev_repo_suite_local_rc_json";
const BROWSER_GLOBAL_STORAGE_KEY = "bdev_repo_suite_global_config_json";

/**
 * Carga la configuración local (.reposuiterc.json) y global (config.json) desde el servidor local o el navegador.
 */
export async function loadSettingsBundle(): Promise<LoadedSettingsBundle> {
  try {
    const response = await fetch("/api/settings", {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (response.ok) {
      const payload = await response.json();
      const localData = normalizeSettingsSchema(payload.local);
      const globalData = normalizeSettingsSchema(payload.global);

      return {
        local: localData,
        global: globalData,
        hasLocal: Boolean(payload.hasLocal) || hasAnySettingsData(localData),
        hasGlobal: Boolean(payload.hasGlobal) || hasAnySettingsData(globalData),
        globalPath:
          typeof payload.globalPath === "string"
            ? payload.globalPath
            : GLOBAL_CONFIG_DEFAULT_LABEL,
        localPath:
          typeof payload.localPath === "string"
            ? payload.localPath
            : LOCAL_CONFIG_FILENAME,
        source: "server",
      };
    }
  } catch {}

  const localStored = readBrowserStorage(BROWSER_LOCAL_STORAGE_KEY);
  const globalStored = readBrowserStorage(BROWSER_GLOBAL_STORAGE_KEY);

  return {
    local: localStored
      ? normalizeSettingsSchema(localStored)
      : createEmptySettingsSchema(),
    global: globalStored
      ? normalizeSettingsSchema(globalStored)
      : createEmptySettingsSchema(),
    hasLocal: Boolean(localStored),
    hasGlobal: Boolean(globalStored),
    globalPath: GLOBAL_CONFIG_DEFAULT_LABEL,
    localPath: LOCAL_CONFIG_FILENAME,
    source: "browser",
  };
}

/**
 * Persiste la configuración local o global en el servidor local o en localStorage como respaldo.
 */
export async function saveSettingsScope(
  scope: "local" | "global",
  data: JsonSettingsSchema,
): Promise<"server" | "browser"> {
  const payload =
    scope === "local"
      ? normalizeLocalSettingsSchema(data)
      : normalizeSettingsSchema(data);

  try {
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, data: payload }),
    });

    if (response.ok) {
      return "server";
    }
  } catch {}

  const key =
    scope === "local" ? BROWSER_LOCAL_STORAGE_KEY : BROWSER_GLOBAL_STORAGE_KEY;
  localStorage.setItem(key, JSON.stringify(payload));
  return "browser";
}

function readBrowserStorage(key: string): unknown {
  const raw = localStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
