import type { GitProvider, GitRemoteEntry } from "@/types/settings.types";

/**
 * Detecta el proveedor Git (GitHub o GitLab) inspeccionando el remoto origin.
 */
export function detectProviderFromRemotes(
  remotes: GitRemoteEntry[],
): GitProvider | null {
  const originRemote = remotes.find(
    (remote) => remote.name.toLowerCase() === "origin",
  );
  if (!originRemote) {
    return null;
  }

  const candidateUrl = (
    originRemote.fetchUrl ||
    originRemote.pushUrl ||
    ""
  ).toLowerCase();
  if (candidateUrl.includes("github.com")) {
    return "github";
  }
  if (candidateUrl.includes("gitlab.com") || candidateUrl.includes("gitlab")) {
    return "gitlab";
  }
  return null;
}

/**
 * Devuelve el nombre legible del proveedor para etiquetas de interfaz.
 */
export function formatProviderLabel(provider: GitProvider): string {
  return provider === "github" ? "GitHub" : "GitLab";
}
