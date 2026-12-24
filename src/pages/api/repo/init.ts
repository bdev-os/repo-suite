export const prerender = false;

import type { APIRoute } from "astro";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { GET as detectRepoGet } from "@/pages/api/repo/detect";

const execFileAsync = promisify(execFile);

/**
 * Initializes Git in the working directory, applies remotes, and returns the updated repository detection payload.
 */
export const POST: APIRoute = async (context) => {
  const cwd = process.cwd();
  const body = (await context.request.json().catch(() => ({}))) as {
    remotes?: Array<{ name?: string; url?: string }>;
  };

  try {
    await execFileAsync("git", ["init"], { cwd });

    for (const remote of body.remotes ?? []) {
      const name = remote.name?.trim();
      const url = remote.url?.trim();
      if (!name || !url) {
        continue;
      }
      await execFileAsync("git", ["remote", "add", name, url], { cwd }).catch(
        async () => {
          await execFileAsync("git", ["remote", "set-url", name, url], { cwd });
        },
      );
    }

    const detectResponse = await detectRepoGet(context);
    const repo = await detectResponse.json();

    return new Response(JSON.stringify({ ok: true, repo }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al inicializar Git";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
