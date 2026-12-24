import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LOCAL_CONFIG_FILENAME = ".reposuiterc.json";
const GLOBAL_CONFIG_DIR_NAME = "bdev-repo-suite";
const GLOBAL_CONFIG_FILENAME = "config.json";
const SETTINGS_API_PATH = "/api/settings";
const REPO_DETECT_API_PATH = "/api/repo/detect";
const REPO_INIT_API_PATH = "/api/repo/init";
const REPO_SCAFFOLD_API_PATH = "/api/repo/scaffold";

/**
 * Resuelve la ruta absoluta del archivo de configuración global según el sistema operativo.
 */
export function resolveGlobalConfigPath() {
  const platform = process.platform;
  if (platform === "win32") {
    const appData =
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, GLOBAL_CONFIG_DIR_NAME, GLOBAL_CONFIG_FILENAME);
  }
  if (platform === "darwin") {
    return path.join(
      os.homedir(),
      "Library",
      "Application Support",
      GLOBAL_CONFIG_DIR_NAME,
      GLOBAL_CONFIG_FILENAME,
    );
  }
  const xdgConfigHome =
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(
    xdgConfigHome,
    GLOBAL_CONFIG_DIR_NAME,
    GLOBAL_CONFIG_FILENAME,
  );
}

/**
 * Plugin de Vite para exponer los endpoints de configuración y repositorio en dev y preview de Astro.
 */
export function createSettingsApiPlugin() {
  const repoRoot = process.cwd();
  const localConfigPath = path.resolve(repoRoot, LOCAL_CONFIG_FILENAME);
  const globalConfigPath = resolveGlobalConfigPath();

  const attachMiddleware = (server) => {
    server.middlewares.use((req, res, next) => {
      const requestPath = (req.url || "").split("?")[0];

      if (requestPath === REPO_DETECT_API_PATH) {
        if (req.method === "GET") {
          sendJson(res, 200, detectLocalRepository(repoRoot));
          return;
        }
        sendJson(res, 405, { error: "Método no permitido" });
        return;
      }

      if (requestPath === REPO_INIT_API_PATH) {
        if (req.method === "POST") {
          handleInitRepo(req, res, repoRoot);
          return;
        }
        sendJson(res, 405, { error: "Método no permitido" });
        return;
      }

      if (requestPath === REPO_SCAFFOLD_API_PATH) {
        if (req.method === "POST") {
          handleScaffoldFiles(req, res, repoRoot);
          return;
        }
        sendJson(res, 405, { error: "Método no permitido" });
        return;
      }

      if (requestPath !== SETTINGS_API_PATH) {
        next();
        return;
      }

      if (req.method === "GET") {
        handleGetSettings(res, localConfigPath, globalConfigPath);
        return;
      }

      if (req.method === "PUT") {
        handlePutSettings(req, res, localConfigPath, globalConfigPath);
        return;
      }

      sendJson(res, 405, { error: "Método no permitido" });
    });
  };

  return {
    name: "bdev-settings-api",
    enforce: "pre",
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
  };
}

function handleInitRepo(req, res, repoRoot) {
  let rawBody = "";

  req.on("data", (chunk) => {
    rawBody += String(chunk);
  });

  req.on("end", () => {
    try {
      const payload = JSON.parse(rawBody || "{}");
      const rawRemotes = Array.isArray(payload.remotes) ? payload.remotes : [];
      const validRemotes = rawRemotes
        .map((entry) => ({
          name: typeof entry?.name === "string" ? entry.name.trim() : "",
          url: typeof entry?.url === "string" ? entry.url.trim() : "",
        }))
        .filter((entry) => entry.name && entry.url);

      const hasGitDir = fs.existsSync(path.join(repoRoot, ".git"));
      if (!hasGitDir) {
        execFileSync("git", ["init"], {
          cwd: repoRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
      }

      const existingRemotesOutput = runGitCommand(repoRoot, ["remote"]);
      const existingNames = new Set(
        existingRemotesOutput
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      );

      for (const remote of validRemotes) {
        if (existingNames.has(remote.name)) {
          execFileSync("git", ["remote", "set-url", remote.name, remote.url], {
            cwd: repoRoot,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          });
        } else {
          execFileSync("git", ["remote", "add", remote.name, remote.url], {
            cwd: repoRoot,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          });
          existingNames.add(remote.name);
        }
      }

      sendJson(res, 200, {
        ok: true,
        repo: detectLocalRepository(repoRoot),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo inicializar el repositorio Git";
      sendJson(res, 500, { error: message });
    }
  });
}

function handleScaffoldFiles(req, res, repoRoot) {
  let rawBody = "";

  req.on("data", (chunk) => {
    rawBody += String(chunk);
  });

  req.on("end", () => {
    try {
      const payload = JSON.parse(rawBody || "{}");
      const repoName =
        typeof payload.repoName === "string" && payload.repoName.trim()
          ? payload.repoName.trim()
          : path.basename(repoRoot);
      const licenseType =
        typeof payload.licenseType === "string" && payload.licenseType.trim()
          ? payload.licenseType.trim()
          : "MIT";
      const includeCopyright = Boolean(payload.includeCopyright);
      const copyrightYear =
        typeof payload.copyrightYear === "string" &&
        payload.copyrightYear.trim()
          ? payload.copyrightYear.trim()
          : String(new Date().getFullYear());
      const holder =
        typeof payload.holder === "string" && payload.holder.trim()
          ? payload.holder.trim()
          : "";

      const createdFiles = [];

      const readmePath = path.join(repoRoot, "README.md");
      fs.writeFileSync(readmePath, `# ${repoName}\n`, "utf8");
      createdFiles.push("README.md");

      const licensePath = path.join(repoRoot, "LICENSE");
      const copyrightHeader = includeCopyright
        ? `Copyright (c) ${copyrightYear}${holder ? ` ${holder}` : ""}\n\n`
        : "";
      fs.writeFileSync(
        licensePath,
        `${licenseType} License\n\n${copyrightHeader}Licensed under ${licenseType}.\n`,
        "utf8",
      );
      createdFiles.push("LICENSE");

      sendJson(res, 200, {
        ok: true,
        createdFiles,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudieron crear README.md y LICENSE";
      sendJson(res, 500, { error: message });
    }
  });
}

function detectLocalRepository(repoRoot) {
  const folderName = path.basename(repoRoot);
  const hasGitDir = fs.existsSync(path.join(repoRoot, ".git"));
  const initialized =
    hasGitDir ||
    runGitCommand(repoRoot, ["rev-parse", "--is-inside-work-tree"]) === "true";

  const rootFiles = safeReadRootFiles(repoRoot);

  if (!initialized) {
    return {
      initialized: false,
      repoRoot,
      branch: "",
      owner: "",
      repoName: folderName,
      remotes: [],
      primaryProvider: null,
      providers: [],
      hasGitHub: false,
      hasGitLab: false,
      scope: "repo",
      files: rootFiles,
    };
  }

  const branch =
    runGitCommand(repoRoot, ["rev-parse", "--abbrev-ref", "HEAD"]) || "main";
  const remotesOutput = runGitCommand(repoRoot, ["remote", "-v"]);
  const remotes = parseGitRemotes(remotesOutput);
  const originRemote =
    remotes.find((remote) => remote.name.toLowerCase() === "origin") ||
    remotes[0] ||
    null;
  const parsedOrigin = originRemote
    ? parseRemoteIdentity(originRemote.fetchUrl || originRemote.pushUrl)
    : null;

  const detectedSet = new Set();
  for (const remote of remotes) {
    const provider = detectProviderFromUrl(remote.fetchUrl || remote.pushUrl);
    if (provider) {
      detectedSet.add(provider);
    }
  }

  const providers = Array.from(detectedSet);
  const primaryProvider = parsedOrigin?.provider || providers[0] || null;
  const owner = parsedOrigin?.owner || "";
  const repoName = parsedOrigin?.repoName || folderName;
  const scope = inferRepoScope(owner, repoName);

  return {
    initialized: true,
    repoRoot,
    branch,
    owner,
    repoName,
    remotes,
    primaryProvider,
    providers,
    hasGitHub: detectedSet.has("github"),
    hasGitLab: detectedSet.has("gitlab"),
    scope,
    files: rootFiles,
  };
}

function safeReadRootFiles(repoRoot) {
  try {
    return fs.readdirSync(repoRoot).filter((entry) => {
      if (
        entry === "node_modules" ||
        entry === ".git" ||
        entry === "dist" ||
        entry === ".astro" ||
        entry === "vendor"
      ) {
        return false;
      }
      try {
        return fs.statSync(path.join(repoRoot, entry)).isFile();
      } catch {
        return false;
      }
    });
  } catch {
    return [];
  }
}


function runGitCommand(cwd, args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function parseGitRemotes(rawOutput) {
  if (!rawOutput) {
    return [];
  }
  const map = new Map();
  const lines = rawOutput.split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(/^(\S+)\s+(\S+)\s+\((fetch|push)\)$/);
    if (!match) {
      continue;
    }
    const [, name, url, kind] = match;
    if (!map.has(name)) {
      map.set(name, { name, fetchUrl: "", pushUrl: "" });
    }
    const entry = map.get(name);
    if (kind === "fetch") {
      entry.fetchUrl = url;
    } else {
      entry.pushUrl = url;
    }
  }

  return Array.from(map.values());
}

function detectProviderFromUrl(rawUrl) {
  const url = (rawUrl || "").toLowerCase();
  if (url.includes("github.com")) {
    return "github";
  }
  if (url.includes("gitlab.com") || url.includes("gitlab")) {
    return "gitlab";
  }
  return null;
}

function parseRemoteIdentity(rawUrl) {
  if (!rawUrl) {
    return null;
  }

  const provider = detectProviderFromUrl(rawUrl);
  const sshMatch = rawUrl.match(/^git@[^:]+:([^/]+)\/(.+?)(?:\.git)?$/);
  if (sshMatch) {
    return {
      provider,
      owner: sshMatch[1],
      repoName: sshMatch[2],
    };
  }

  const httpMatch = rawUrl.match(
    /^https?:\/\/[^/]+\/([^/]+)\/(.+?)(?:\.git)?\/?$/,
  );
  if (httpMatch) {
    return {
      provider,
      owner: httpMatch[1],
      repoName: httpMatch[2],
    };
  }

  return { provider, owner: "", repoName: "" };
}

function inferRepoScope(owner, repoName) {
  const normalizedRepo = (repoName || "").toLowerCase();
  const normalizedOwner = (owner || "").toLowerCase();

  if (normalizedRepo === ".github" || normalizedRepo === "gitlab-profile") {
    return "org";
  }
  if (normalizedOwner && normalizedRepo === normalizedOwner) {
    return "profile";
  }
  return "repo";
}

function handleGetSettings(res, localConfigPath, globalConfigPath) {
  const localResult = readJsonFile(localConfigPath);
  const globalResult = readJsonFile(globalConfigPath);

  sendJson(res, 200, {
    local: localResult.data,
    global: globalResult.data,
    hasLocal: localResult.exists,
    hasGlobal: globalResult.exists,
    localPath: localConfigPath,
    globalPath: globalConfigPath,
  });
}

function handlePutSettings(req, res, localConfigPath, globalConfigPath) {
  let rawBody = "";

  req.on("data", (chunk) => {
    rawBody += String(chunk);
  });

  req.on("end", () => {
    try {
      const payload = JSON.parse(rawBody || "{}");
      const targetPath =
        payload.scope === "global" ? globalConfigPath : localConfigPath;

      if (!payload.data || typeof payload.data !== "object") {
        sendJson(res, 400, { error: "Payload de configuración inválido" });
        return;
      }

      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(
        targetPath,
        `${JSON.stringify(payload.data, null, 2)}\n`,
        "utf8",
      );

      sendJson(res, 200, {
        ok: true,
        scope: payload.scope === "global" ? "global" : "local",
        path: targetPath,
      });
    } catch {
      sendJson(res, 500, { error: "No se pudo guardar la configuración JSON" });
    }
  });
}

function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, data: null };
  }
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return { exists: true, data: JSON.parse(content) };
  } catch {
    return { exists: false, data: null };
  }
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}
