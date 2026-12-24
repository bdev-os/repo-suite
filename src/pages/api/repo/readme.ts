export const prerender = false;

import type { APIRoute } from "astro";
import fs from "node:fs/promises";
import path from "node:path";

function resolveSafeTarget(cwd: string, rawPath: string | null): string | null {
  const candidate = (rawPath || "README.md").replace(/^\/+/, "");
  const resolved = path.resolve(cwd, candidate);
  const normalizedCwd = path.resolve(cwd);

  if (
    resolved !== normalizedCwd &&
    !resolved.startsWith(`${normalizedCwd}${path.sep}`)
  ) {
    return null;
  }
  return resolved;
}

/**
 * Reads a Markdown README target safely inside the active repository workspace.
 */
export const GET: APIRoute = async ({ url }) => {
  const cwd = process.cwd();
  const rawPath = url.searchParams.get("path") || "README.md";
  const targetPath = resolveSafeTarget(cwd, rawPath);

  if (!targetPath) {
    return new Response(JSON.stringify({ error: "Ruta inválida" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const content = await fs.readFile(targetPath, "utf8");
    return new Response(
      JSON.stringify({ exists: true, filePath: rawPath, content }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch {
    return new Response(
      JSON.stringify({ exists: false, filePath: rawPath, content: "" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }
};

/**
 * Saves README Markdown content to the requested workspace path.
 */
export const PUT: APIRoute = async ({ request }) => {
  const cwd = process.cwd();
  const body = (await request.json().catch(() => null)) as {
    path?: string;
    content?: string;
  } | null;

  if (!body || typeof body.content !== "string") {
    return new Response(JSON.stringify({ error: "Payload inválido" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawPath = (body.path || "README.md").trim();
  const targetPath = resolveSafeTarget(cwd, rawPath);

  if (!targetPath) {
    return new Response(JSON.stringify({ error: "Ruta inválida" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, body.content, "utf8");

  return new Response(JSON.stringify({ ok: true, filePath: rawPath }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
