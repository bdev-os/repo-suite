export type PackageManager = "pnpm" | "npm" | "yarn";

export type PackageJsonFieldKey = "name" | "version" | "description";

/**
 * Represents the editable subset of a `package.json` manifest in the suite.
 */
export interface PackageJsonData {
  name: string;
  version: string;
  description: string;
  license: string;
  packageManager: PackageManager;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}
