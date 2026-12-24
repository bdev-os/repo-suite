export type Provider = "github" | "gitlab";
export type Scope = "profile" | "org" | "repo";
export type Tech = "node" | "php" | "python" | "go" | "rust" | "unknown";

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

export interface CatalogItem {
  id: string;
  group: string;
  path: string;
  icon: string; // nombre Lucide (legacy)
  mdi: string; // clase MDI sin prefijo, ej: "folder-tree-outline"
  kind: FileKind;
  desc: string;
  highlightOrg?: boolean;
}
