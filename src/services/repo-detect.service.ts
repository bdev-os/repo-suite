import type { RepoDetectionResult, RepoScope } from "@/types/settings.types";

export interface InitRemotePayload {
  name: string;
  url: string;
}

export interface ScaffoldFilesPayload {
  repoName: string;
  licenseType: string;
  includeCopyright: boolean;
  copyrightYear: string;
  holder: string;
}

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
  files: [], // ← NUEVO
};

/**
 * Consulta /api/repo/detect en el servidor local para obtener plataforma, estado Git y tipo de repositorio.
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
 * Inicializa el repositorio Git local y configura los remotos indicados esperando la respuesta del servidor.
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
 * Devuelve la etiqueta legible en español del tipo de repositorio.
 */
export function formatRepoScopeLabel(scope: RepoScope): string {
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
    remotes: Array.isArray(payload.remotes) ? payload.remotes : [],
    primaryProvider:
      payload.primaryProvider === "github" ||
      payload.primaryProvider === "gitlab"
        ? payload.primaryProvider
        : null,
    providers: Array.isArray(payload.providers) ? payload.providers : [],
    hasGitHub: Boolean(payload.hasGitHub),
    hasGitLab: Boolean(payload.hasGitLab),
    scope: normalizeScope(payload.scope),
    files: Array.isArray(payload.files)
      ? payload.files.filter((f): f is string => typeof f === "string")
      : [], // ← NUEVO
  };
}

function normalizeScope(value: unknown): RepoScope {
  if (value === "org" || value === "profile" || value === "repo") {
    return value;
  }
  return "repo";
}
