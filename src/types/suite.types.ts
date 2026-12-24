export type Provider = "github" | "gitlab";

export type Scope = "org" | "repo" | "profile";

export type Tech = "node" | "php" | "python" | "go" | "rust" | "unknown";

export type FileKind =
  | "tree"
  | "markdown"
  | "profile_blocks"
  | "changelog"
  | "license"
  | "gitignore"
  | "codeowners"
  | "workflow"
  | "issue_form"
  | "funding"
  | "dependabot"
  | "package_json"
  | "composer_json"
  | "pyproject"
  | "remotes"
  | "git_status"
  | "badges"
  | "gh_cli"
  | "settings";

/**
 * Represents the detected repository context used for catalog filtering and UI state.
 */
export interface RepoContext {
  provider: Provider;
  scope: Scope;
  tech: Tech;
  hasPackageJson: boolean;
  hasComposerJson: boolean;
  hasPyproject: boolean;
  hasGoMod: boolean;
  hasCargoToml: boolean;
}

/**
 * Represents a single sidebar entry in the repository governance catalog.
 */
export interface CatalogItem {
  id: string;
  group: string;
  path: string;
  icon: string;
  mdi: string;
  kind: FileKind;
  desc: string;
  highlightOrg?: boolean;
}

/**
 * Represents a configured Git remote entry parsed from `git remote -v`.
 */
export interface GitRemoteEntry {
  name: string;
  fetchUrl: string;
  pushUrl: string;
}

/**
 * Represents the server-side Git repository detection result.
 */
export interface RepoDetectionResult {
  initialized: boolean;
  repoRoot: string;
  branch: string;
  owner: string;
  repoName: string;
  remotes: GitRemoteEntry[];
  primaryProvider: Provider | null;
  providers: Provider[];
  hasGitHub: boolean;
  hasGitLab: boolean;
  scope: Scope;
  files: string[];
}
