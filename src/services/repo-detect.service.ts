import type {
  InitRemotePayload,
  ScaffoldFilesPayload,
} from "@/types/settings.types";
import type { RepoDetectionResult, Scope } from "@/types/suite.types";

export type { InitRemotePayload, ScaffoldFilesPayload };

const FALLBACK_DETECTION: RepoDetectionResult = {
  initialized: false,
  repoRoot: "",
  branch: "",
  owner: "",
  repoName: "sin-detectar",
  remotes: [],
  primaryProvider: null,
  providers: [],
  hasGitHub: false,
  hasGitLab: false,
  scope: "repo",
  files: [],
};

/**
 * Queries `/api/repo/detect` to resolve repository initialization status, remotes, and provider.
 */
export async function detectLocalRepo(): Promise<RepoDetectionResult> {
  try {
    const response = await fetch("/api/repo/detect", {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return FALLBACK_DETECTION;
    }

    const payload = await response.json();
    return mapDetectionPayload(payload);
  } catch {
    return FALLBACK_DETECTION;
  }
}

/**
 * Initializes the local Git repository and configures the requested remotes.
 */
export async function initializeLocalRepo(
  remotes: InitRemotePayload[],
): Promise<RepoDetectionResult> {
  const response = await fetch("/api/repo/init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ remotes }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMessage =
      typeof payload.error === "string"
        ? payload.error
        : "No se pudo inicializar el repositorio";
    throw new Error(errorMessage);
  }

  return mapDetectionPayload(payload.repo);
}

/**
 * Updates Git remotes on the local repository and returns the refreshed detection state.
 */
export async function updateRepoRemotes(
  remotes: InitRemotePayload[],
): Promise<RepoDetectionResult> {
  const response = await fetch("/api/repo/remotes", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ remotes }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMessage =
      typeof payload.error === "string"
        ? payload.error
        : "No se pudieron guardar los remotes";
    throw new Error(errorMessage);
  }

  return mapDetectionPayload(payload.repo);
}

/**
 * Scaffolds base `README.md` and `LICENSE` files when missing.
 */
export async function scaffoldBaseRepoFiles(
  data: ScaffoldFilesPayload,
): Promise<string[]> {
  const response = await fetch("/api/repo/scaffold", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const rawText = await response.text();
  let payload: { error?: string; createdFiles?: string[] } = {};

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = {};
    }
  }

  if (!response.ok) {
    const errorMessage =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : `Error ${response.status} al crear README.md y LICENSE`;
    throw new Error(errorMessage);
  }

  return Array.isArray(payload.createdFiles)
    ? payload.createdFiles
    : ["README.md", "LICENSE"];
}

/**
 * Formats a repository scope identifier into its Spanish UI label.
 */
export function formatRepoScopeLabel(scope: Scope): string {
  if (scope === "org") {
    return "Org / Grupo";
  }
  if (scope === "profile") {
    return "Perfil";
  }
  return "Repo / Proyecto";
}

function mapDetectionPayload(
  payload: Record<string, unknown> | null | undefined,
): RepoDetectionResult {
  if (!payload || typeof payload !== "object") {
    return FALLBACK_DETECTION;
  }

  return {
    initialized: Boolean(payload.initialized),
    repoRoot: typeof payload.repoRoot === "string" ? payload.repoRoot : "",
    branch: typeof payload.branch === "string" ? payload.branch : "",
    owner: typeof payload.owner === "string" ? payload.owner : "",
    repoName:
      typeof payload.repoName === "string" ? payload.repoName : "sin-detectar",
    remotes: Array.isArray(payload.remotes)
      ? (payload.remotes as RepoDetectionResult["remotes"])
      : [],
    primaryProvider:
      payload.primaryProvider === "github" ||
      payload.primaryProvider === "gitlab"
        ? payload.primaryProvider
        : null,
    providers: Array.isArray(payload.providers)
      ? (payload.providers as RepoDetectionResult["providers"])
      : [],
    hasGitHub: Boolean(payload.hasGitHub),
    hasGitLab: Boolean(payload.hasGitLab),
    scope: normalizeScope(payload.scope),
    files: Array.isArray(payload.files)
      ? payload.files.filter((file): file is string => typeof file === "string")
      : [],
  };
}

function normalizeScope(value: unknown): Scope {
  if (value === "org" || value === "profile" || value === "repo") {
    return value;
  }
  return "repo";
}
