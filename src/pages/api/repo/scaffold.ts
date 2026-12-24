export const prerender = false;

import type { APIRoute } from "astro";
import fs from "node:fs/promises";
import path from "node:path";

export const POST: APIRoute = async ({ request }) => {
  const cwd = process.cwd();
  const body = (await request.json().catch(() => ({}))) as {
    repoName?: string;
    licenseType?: string;
    includeCopyright?: boolean;
    copyrightYear?: string;
    holder?: string;
  };

  const repoName = body.repoName?.trim() || path.basename(cwd);
  const licenseType = body.licenseType?.trim() || "MIT";
  const year = body.copyrightYear?.trim() || "2026";
  const holder = body.holder?.trim() || repoName;
  const createdFiles: string[] = [];

  const readmePath = path.join(cwd, "README.md");
  try {
    await fs.access(readmePath);
  } catch {
    await fs.writeFile(readmePath, `# ${repoName}\n`, "utf8");
    createdFiles.push("README.md");
  }

  const licensePath = path.join(cwd, "LICENSE");
  try {
    await fs.access(licensePath);
  } catch {
    const licenseBody = body.includeCopyright
      ? `${licenseType} License — Copyright (c) ${year} ${holder}\n`
      : `${licenseType} License\n`;
    await fs.writeFile(licensePath, licenseBody, "utf8");
    createdFiles.push("LICENSE");
  }

  return new Response(JSON.stringify({ ok: true, createdFiles }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
