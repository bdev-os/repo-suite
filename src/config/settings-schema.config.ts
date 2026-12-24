import type {
  JsonSettingsSchema,
  ProviderIdentity,
} from "@/types/settings.types";

export const LOCAL_CONFIG_FILENAME = ".reposuiterc.json";
export const GLOBAL_CONFIG_DEFAULT_LABEL =
  "~/.config/bdev-repo-suite/config.json";

export const DEFAULT_JSON_SETTINGS_SCHEMA: JsonSettingsSchema = {
  github: {
    username: "",
    email: "",
  },
  gitlab: {
    username: "",
    email: "",
  },
  commitEmojis: true,
  defaultLicense: "MIT",
  includeCopyright: true,
  copyrightYear: "2026",
  auditedRepos: [],
};

/**
 * Crea una copia limpia del esquema base de configuraciones JSON.
 */
export function createEmptySettingsSchema(): JsonSettingsSchema {
  return {
    github: {
      username: "",
      email: "",
    },
    gitlab: {
      username: "",
      email: "",
    },
    commitEmojis: DEFAULT_JSON_SETTINGS_SCHEMA.commitEmojis,
    defaultLicense: DEFAULT_JSON_SETTINGS_SCHEMA.defaultLicense,
    includeCopyright: DEFAULT_JSON_SETTINGS_SCHEMA.includeCopyright,
    copyrightYear: DEFAULT_JSON_SETTINGS_SCHEMA.copyrightYear,
    auditedRepos: [],
  };
}

/**
 * Normaliza cualquier objeto parcial para asegurar compatibilidad con el esquema JSON plano.
 */
export function normalizeSettingsSchema(raw: unknown): JsonSettingsSchema {
  const base = createEmptySettingsSchema();
  if (!raw || typeof raw !== "object") {
    return base;
  }

  const candidate = raw as Partial<JsonSettingsSchema>;

  return {
    github: normalizeProviderIdentity(candidate.github),
    gitlab: normalizeProviderIdentity(candidate.gitlab),
    commitEmojis:
      typeof candidate.commitEmojis === "boolean"
        ? candidate.commitEmojis
        : base.commitEmojis,
    defaultLicense:
      typeof candidate.defaultLicense === "string" &&
      candidate.defaultLicense.trim()
        ? candidate.defaultLicense.trim()
        : base.defaultLicense,
    includeCopyright:
      typeof candidate.includeCopyright === "boolean"
        ? candidate.includeCopyright
        : base.includeCopyright,
    copyrightYear:
      typeof candidate.copyrightYear === "string" &&
      candidate.copyrightYear.trim()
        ? candidate.copyrightYear.trim()
        : base.copyrightYear,
    auditedRepos: Array.isArray(candidate.auditedRepos)
      ? candidate.auditedRepos.filter((entry) =>
          Boolean(entry && typeof entry === "object" && entry.name),
        )
      : [],
  };
}

function normalizeProviderIdentity(raw: unknown): ProviderIdentity {
  if (!raw || typeof raw !== "object") {
    return { username: "", email: "" };
  }
  const identity = raw as Partial<ProviderIdentity>;
  return {
    username:
      typeof identity.username === "string" ? identity.username.trim() : "",
    email: typeof identity.email === "string" ? identity.email.trim() : "",
  };
}

/**
 * Determina si una identidad de proveedor contiene al menos un dato configurado.
 */
export function hasProviderIdentityData(identity: ProviderIdentity): boolean {
  return Boolean(identity.username.trim() || identity.email.trim());
}

/**
 * Determina si un esquema de configuraciones tiene datos útiles guardados.
 */
export function hasAnySettingsData(settings: JsonSettingsSchema): boolean {
  return (
    hasProviderIdentityData(settings.github) ||
    hasProviderIdentityData(settings.gitlab) ||
    settings.auditedRepos.length > 0
  );
}
