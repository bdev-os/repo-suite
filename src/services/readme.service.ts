import type {
  ReadmeApiResponse,
  ReadmeDocumentState,
} from "@/types/readme.types";

const STORAGE_KEY_PREFIX = "bdev_repo_suite_readme_";

/**
 * Loads an existing README file from the local API when available.
 */
export async function fetchReadmeFromDisk(
  filePath: string,
): Promise<ReadmeApiResponse> {
  const query = encodeURIComponent(filePath);
  const response = await fetch(`/api/repo/readme?path=${query}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    return { exists: false, filePath, content: "" };
  }

  return (await response.json()) as ReadmeApiResponse;
}

/**
 * Writes the generated README Markdown to disk through the local API.
 */
export async function saveReadmeToDisk(
  filePath: string,
  content: string,
): Promise<boolean> {
  const response = await fetch("/api/repo/readme", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: filePath, content }),
  });

  return response.ok;
}

/**
 * Reads a cached README builder state from browser storage.
 */
export function loadReadmeDraft(filePath: string): ReadmeDocumentState | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${filePath}`);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as ReadmeDocumentState;
  } catch {
    return null;
  }
}

/**
 * Persists a README builder draft in browser storage.
 */
export function saveReadmeDraft(state: ReadmeDocumentState): void {
  try {
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${state.filePath}`,
      JSON.stringify(state),
    );
  } catch {}
}
