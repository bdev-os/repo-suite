export interface PackageJsonStore {
  name: string;
  version: string;
  description: string;
  license: string;
  packageManager: "pnpm" | "npm" | "yarn";
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

export const pkgStore: PackageJsonStore = {
  name: "@bdev-os/repo-suite",
  version: "6.0.0",
  description: "Suite visual para gobernanza, CI/CD y flujos Git",
  license: "MIT",
  packageManager: "pnpm",
  scripts: {
    dev: "vite",
    build: "vite build",
    lint: "eslint .",
    test: "vitest run",
  },
  dependencies: { zod: "^3.24.0", marked: "^15.0.0" },
  devDependencies: { typescript: "^5.7.0", vitest: "^3.0.0" },
};
