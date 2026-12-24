export type GitProvider = "github" | "gitlab";

export type RepoScope = "org" | "repo" | "profile";

export interface ProviderIdentity {
  username: string;
  email: string;
}

export interface AuditedRepoEntry {
  name: string;
  path: string;
  provider: GitProvider;
  auditedAt: string;
}

export interface GitRemoteEntry {
  name: string;
  fetchUrl: string;
  pushUrl: string;
}

export interface RepoDetectionResult {
  initialized: boolean;
  repoRoot: string;
  branch: string;
  owner: string;
  repoName: string;
  remotes: Array<{ name: string; fetchUrl: string; pushUrl: string }>;
  primaryProvider: "github" | "gitlab" | null;
  providers: Array<"github" | "gitlab">;
  hasGitHub: boolean;
  hasGitLab: boolean;
  scope: RepoScope;
  /** Archivos en la raíz del repo (para detectar stack) */
  files: string[]; // ← NUEVO
}

export interface JsonSettingsSchema {
  github: ProviderIdentity;
  gitlab: ProviderIdentity;
  commitEmojis: boolean;
  defaultLicense: string;
  includeCopyright: boolean;
  copyrightYear: string;
  auditedRepos: AuditedRepoEntry[];
}

export interface LoadedSettingsBundle {
  local: JsonSettingsSchema;
  global: JsonSettingsSchema;
  hasLocal: boolean;
  hasGlobal: boolean;
  globalPath: string;
  localPath: string;
  source: "server" | "browser";
}

export interface SettingsApiPayload {
  scope: "local" | "global";
  data: JsonSettingsSchema;
}
