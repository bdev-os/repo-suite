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

export function renderPkg() {
  const editor = document.getElementById("pkg-editor")!;
  const preview = document.getElementById("pkg-preview")!;

  editor.innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div><label class="block text-[10px] font-mono text-zinc-400 mb-1">name</label>
        <input data-pkg="name" value="${pkgStore.name}" class="w-full px-2.5 py-1.5 rounded bg-bg border border-border font-mono text-xs text-accentCyan" /></div>
      <div><label class="block text-[10px] font-mono text-zinc-400 mb-1">version</label>
        <input data-pkg="version" value="${pkgStore.version}" class="w-full px-2.5 py-1.5 rounded bg-bg border border-border font-mono text-xs text-semanticEmerald" /></div>
      <div class="sm:col-span-2"><label class="block text-[10px] font-mono text-zinc-400 mb-1">description</label>
        <input data-pkg="description" value="${pkgStore.description}" class="w-full px-2.5 py-1.5 rounded bg-bg border border-border text-xs text-white" /></div>
    </div>
  `;

  preview.textContent = JSON.stringify(pkgStore, null, 2);

  editor
    .querySelectorAll<HTMLInputElement>("input[data-pkg]")
    .forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.pkg as keyof typeof pkgStore;
        (pkgStore as any)[key] = input.value;
        preview.textContent = JSON.stringify(pkgStore, null, 2);
      });
    });
}

renderPkg();
