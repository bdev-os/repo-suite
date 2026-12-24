import type { GitRemoteEntry, Provider, Scope } from "@/types/suite.types";

/**
 * Represents identity credentials for a Git hosting provider.
 */
export interface ProviderIdentity {
  username: string;
  email: string;
}

/**
 * Represents a repository entry recorded in the global audit history.
 */
export interface AuditedRepoEntry {
  name: string;
  path: string;
  provider: Provider;
  auditedAt: string;
}

/**
 * Represents a configured remote persisted inside `.reposuiterc.json`.
 */
export interface PersistedRemoteEntry {
  name: string;
  url: string;
}

/**
 * Represents the flat JSON schema persisted for local and global settings.
 */
export interface JsonSettingsSchema {
  provider?: Provider | null;
  remotes?: PersistedRemoteEntry[];
  github: ProviderIdentity;
  gitlab: ProviderIdentity;
  commitEmojis: boolean;
  defaultLicense: string;
  includeCopyright: boolean;
  copyrightYear: string;
  auditedRepos: AuditedRepoEntry[];
}

/**
 * Represents both settings scopes loaded from the backend or browser fallback.
 */
export interface LoadedSettingsBundle {
  local: JsonSettingsSchema;
  global: JsonSettingsSchema;
  hasLocal: boolean;
  hasGlobal: boolean;
  globalPath: string;
  localPath: string;
  source: "server" | "browser";
}

/**
 * Represents the payload sent to `PUT /api/settings`.
 */
export interface SettingsApiPayload {
  scope: "local" | "global";
  data: JsonSettingsSchema;
}

/**
 * Represents a remote name and URL pair submitted during `git init`.
 */
export interface InitRemotePayload {
  name: string;
  url: string;
}

/**
 * Represents options used to scaffold initial repository files.
 */
export interface ScaffoldFilesPayload {
  repoName: string;
  licenseType: string;
  includeCopyright: boolean;
  copyrightYear: string;
  holder: string;
}

export type { GitRemoteEntry, Provider as GitProvider, Scope as RepoScope };
