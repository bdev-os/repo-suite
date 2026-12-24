export const prerender = false;

import type { APIRoute } from "astro";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function runGit(args: string[], cwd: string): Promise<string> {
  const { stdout } = await execFileAsync("git", args, { cwd });
  return stdout.trim();
}

export const GET: APIRoute = async () => {
  const cwd = process.cwd();
  let files: string[] = [];

  try {
    const entries = await fs.readdir(cwd, { withFileTypes: true });
    files = entries.filter((e) => e.isFile()).map((e) => e.name);
  } catch {
    files = [];
  }

  let initialized = false;
  let repoRoot = cwd;
  let branch = "";
  const remotesMap = new Map<
    string,
    { name: string; fetchUrl: string; pushUrl: string }
  >();

  try {
    repoRoot = await runGit(["rev-parse", "--show-toplevel"], cwd);
    initialized = true;
    branch = await runGit(
      ["rev-parse", "--abbrev-ref", "HEAD"],
      repoRoot,
    ).catch(() => "");

    const remoteLines = await runGit(["remote", "-v"], repoRoot).catch(
      () => "",
    );
    for (const line of remoteLines.split("\n").filter(Boolean)) {
      const [name, url, kind] = line.split(/\s+/);
      if (!name || !url) continue;
      const current = remotesMap.get(name) ?? {
        name,
        fetchUrl: "",
        pushUrl: "",
      };
      if (kind === "(push)") current.pushUrl = url;
      else current.fetchUrl = url;
      remotesMap.set(name, current);
    }
  } catch {
    initialized = false;
  }

  const remotes = Array.from(remotesMap.values());
  const providers = new Set<"github" | "gitlab">();

  for (const remote of remotes) {
    const lower = `${remote.fetchUrl} ${remote.pushUrl}`.toLowerCase();
    if (lower.includes("github.com")) providers.add("github");
    if (lower.includes("gitlab")) providers.add("gitlab");
  }

  const providerList = Array.from(providers);
  const origin = remotes.find((r) => r.name === "origin");
  const originLower =
    `${origin?.fetchUrl ?? ""} ${origin?.pushUrl ?? ""}`.toLowerCase();

  const primaryProvider: "github" | "gitlab" | null = originLower.includes(
    "gitlab",
  )
    ? "gitlab"
    : originLower.includes("github.com")
      ? "github"
      : (providerList[0] ?? null);

  const repoName = path.basename(repoRoot || cwd);

  return new Response(
    JSON.stringify({
      initialized,
      repoRoot,
      branch,
      owner: "",
      repoName,
      remotes,
      primaryProvider,
      providers: providerList,
      hasGitHub: providers.has("github"),
      hasGitLab: providers.has("gitlab"),
      scope: "repo",
      files,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};
