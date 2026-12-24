export const prerender = false;

import type { APIRoute } from "astro";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const LOCAL_FILE = ".reposuiterc.json";
const GLOBAL_PATH = path.join(
  os.homedir(),
  ".config",
  "bdev-repo-suite",
  "config.json",
);

interface PersistedRemoteEntry {
  name: string;
  url: string;
}

interface ProviderIdentityEntry {
  username: string;
  email: string;
}

async function readJsonSafe(
  filePath: string,
): Promise<{ exists: boolean; data: Record<string, unknown> | null }> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return { exists: true, data: JSON.parse(raw) as Record<string, unknown> };
  } catch {
    return { exists: false, data: null };
  }
}

function normalizeIdentity(value: unknown): ProviderIdentityEntry {
  const obj =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    username: typeof obj.username === "string" ? obj.username.trim() : "",
    email: typeof obj.email === "string" ? obj.email.trim() : "",
  };
}

function normalizeRemotes(value: unknown): PersistedRemoteEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => {
      const obj =
        entry && typeof entry === "object"
          ? (entry as Record<string, unknown>)
          : {};
      return {
        name: typeof obj.name === "string" ? obj.name.trim() : "",
        url: typeof obj.url === "string" ? obj.url.trim() : "",
      };
    })
    .filter((entry) => entry.name && entry.url);
}

function sanitizeLocalSettings(
  data: Record<string, unknown>,
): Record<string, unknown> {
  const provider =
    data.provider === "github" || data.provider === "gitlab"
      ? data.provider
      : null;
  const remotes = normalizeRemotes(data.remotes);
  const github = normalizeIdentity(data.github);
  const gitlab = normalizeIdentity(data.gitlab);

  return {
    provider,
    remotes,
    ...(provider === "github"
      ? { github }
      : provider === "gitlab"
        ? { gitlab }
        : { github, gitlab }),
    commitEmojis: Boolean(data.commitEmojis),
    defaultLicense:
      typeof data.defaultLicense === "string" && data.defaultLicense.trim()
        ? data.defaultLicense.trim()
        : "MIT",
    includeCopyright: Boolean(data.includeCopyright),
    copyrightYear:
      typeof data.copyrightYear === "string" && data.copyrightYear.trim()
        ? data.copyrightYear.trim()
        : "2026",
  };
}

/**
 * Loads local (`.reposuiterc.json`) and global (`config.json`) settings files.
 */
export const GET: APIRoute = async () => {
  const cwd = process.cwd();
  const localPath = path.join(cwd, LOCAL_FILE);
  const [local, globalCfg] = await Promise.all([
    readJsonSafe(localPath),
    readJsonSafe(GLOBAL_PATH),
  ]);

  return new Response(
    JSON.stringify({
      local: local.data,
      global: globalCfg.data,
      hasLocal: local.exists,
      hasGlobal: globalCfg.exists,
      localPath: LOCAL_FILE,
      globalPath: GLOBAL_PATH,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};

/**
 * Persists local or global settings, keeping `.reposuiterc.json` scoped to the active provider and remotes.
 */
export const PUT: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => null)) as {
    scope?: "local" | "global";
    data?: Record<string, unknown>;
  } | null;

  if (
    !body ||
    (body.scope !== "local" && body.scope !== "global") ||
    !body.data
  ) {
    return new Response(JSON.stringify({ error: "Payload inválido" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const targetPath =
    body.scope === "local" ? path.join(process.cwd(), LOCAL_FILE) : GLOBAL_PATH;
  const payloadToWrite =
    body.scope === "local" ? sanitizeLocalSettings(body.data) : body.data;

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(
    targetPath,
    `${JSON.stringify(payloadToWrite, null, 2)}\n`,
    "utf8",
  );

  return new Response(JSON.stringify({ ok: true, scope: body.scope }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
