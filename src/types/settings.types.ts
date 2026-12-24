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
  remotes: GitRemoteEntry[];
  primaryProvider: GitProvider | null;
  providers: GitProvider[];
  hasGitHub: boolean;
  hasGitLab: boolean;
  scope: RepoScope;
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
