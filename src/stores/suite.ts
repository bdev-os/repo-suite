import type { RepoContext, CatalogItem } from "@/lib/types";
import { buildCatalog, groupCatalog } from "@/lib/catalog";
import { detectTech } from "@/lib/detect-tech";

type Listener<T> = (value: T) => void;

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<Listener<T>>();

  return {
    get: () => value,
    set: (next: T) => {
      value = next;
      listeners.forEach((l) => l(value));
    },
    subscribe: (fn: Listener<T>) => {
      listeners.add(fn);
      fn(value);
      return () => listeners.delete(fn);
    },
  };
}

export const contextStore = createStore<RepoContext>({
  provider: "github",
  scope: "repo",
  tech: "unknown",
  hasPackageJson: false,
  hasComposerJson: false,
  hasPyproject: false,
  hasGoMod: false,
  hasCargoToml: false,
});

export const activeFileStore = createStore<string>("tree");
export const modifiedStore = createStore<Set<string>>(new Set());

export function getCatalog(): CatalogItem[] {
  return buildCatalog(contextStore.get());
}

export function getGroupedCatalog() {
  return groupCatalog(getCatalog());
}

export function getActiveMeta(): CatalogItem {
  const cat = getCatalog();
  return cat.find((i) => i.id === activeFileStore.get()) ?? cat[0];
}

export function setProvider(provider: RepoContext["provider"]) {
  contextStore.set({ ...contextStore.get(), provider });
}

export function setScope(scope: RepoContext["scope"]) {
  contextStore.set({ ...contextStore.get(), scope });
  const active = activeFileStore.get();
  if (scope !== "org" && scope !== "profile" && active === "profile_readme") {
    activeFileStore.set("readme");
  }
}

export function setTech(tech: RepoContext["tech"]) {
  contextStore.set({ ...contextStore.get(), tech });
}

export function markModified(id: string) {
  const s = new Set(modifiedStore.get());
  s.add(id);
  modifiedStore.set(s);
}

export function clearModified(id: string) {
  const s = new Set(modifiedStore.get());
  s.delete(id);
  modifiedStore.set(s);
}

export function selectFile(id: string) {
  activeFileStore.set(id);
}

export function hydrateFromDetection(detection: {
  primaryProvider: "github" | "gitlab" | null;
  scope: "org" | "profile" | "repo";
  files?: string[];
}) {
  const tech = detectTech(detection.files ?? []);
  contextStore.set({
    provider: detection.primaryProvider ?? "github",
    scope: detection.scope,
    ...tech,
  });
}

export function hydrateFromRepoResult(repo: {
  primaryProvider: "github" | "gitlab" | null;
  scope: "org" | "profile" | "repo";
  files?: string[];
}) {
  hydrateFromDetection(repo);
}

// En src/stores/suite.ts
function persistContextCookie(ctx: RepoContext) {
  if (typeof document !== "undefined") {
    document.cookie = `bdev_ctx=${encodeURIComponent(JSON.stringify(ctx))}; path=/; max-age=86400; SameSite=Lax`;
  }
}

// Actualiza tu contextStore.set o créalo con un listener automático:
contextStore.subscribe((ctx) => {
  persistContextCookie(ctx);
});