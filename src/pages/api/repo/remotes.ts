export const prerender = false;

import type { APIRoute } from "astro";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { GET as detectRepoGet } from "@/pages/api/repo/detect";

const execFileAsync = promisify(execFile);

interface RemoteInput {
  name?: string;
  url?: string;
}

/**
 * Synchronizes local Git remotes with the submitted list and returns the refreshed detection result.
 */
export const PUT: APIRoute = async (context) => {
  const cwd = process.cwd();
  const body = (await context.request.json().catch(() => null)) as {
    remotes?: RemoteInput[];
  } | null;

  if (!body || !Array.isArray(body.remotes)) {
    return new Response(JSON.stringify({ error: "Payload inválido" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const desired = new Map<string, string>();
    for (const entry of body.remotes) {
      const name = entry.name?.trim();
      const url = entry.url?.trim();
      if (name && url) {
        desired.set(name, url);
      }
    }

    const currentOutput = await execFileAsync("git", ["remote"], { cwd })
      .then((res) => res.stdout.trim())
      .catch(() => "");

    const currentNames = currentOutput
      .split("\n")
      .map((name) => name.trim())
      .filter(Boolean);

    for (const existingName of currentNames) {
      if (!desired.has(existingName)) {
        await execFileAsync("git", ["remote", "remove", existingName], { cwd });
      }
    }

    for (const [name, url] of desired.entries()) {
      if (currentNames.includes(name)) {
        await execFileAsync("git", ["remote", "set-url", name, url], { cwd });
      } else {
        await execFileAsync("git", ["remote", "add", name, url], { cwd });
      }
    }

    const detectResponse = await detectRepoGet(context);
    const repo = await detectResponse.json();

    return new Response(JSON.stringify({ ok: true, repo }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudieron actualizar los remotes";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
