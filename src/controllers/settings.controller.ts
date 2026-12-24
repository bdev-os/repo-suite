import { formatProviderLabel } from "@/config/remote-detect.helper";
import {
  createEmptySettingsSchema,
  hasProviderIdentityData,
  normalizeLocalSettingsSchema,
} from "@/config/settings-schema.config";
import {
  detectLocalRepo,
  formatRepoScopeLabel,
  initializeLocalRepo,
  scaffoldBaseRepoFiles,
  updateRepoRemotes,
} from "@/services/repo-detect.service";
import {
  loadSettingsBundle,
  saveSettingsScope,
} from "@/services/settings-storage.service";
import { hydrateFromRepoResult } from "@/stores/suite";
import type {
  GitProvider,
  InitRemotePayload,
  JsonSettingsSchema,
  PersistedRemoteEntry,
  ProviderIdentity,
} from "@/types/settings.types";
import type { RepoDetectionResult, Scope } from "@/types/suite.types";

interface SettingsControllerState {
  local: JsonSettingsSchema;
  global: JsonSettingsSchema;
  rawLocalJson: string | null;
  hasLocal: boolean;
  hasGlobal: boolean;
  globalPath: string;
  source: "server" | "browser";
  repo: RepoDetectionResult;
  initRemoteRows: InitRemotePayload[];
  repoRemoteRows: InitRemotePayload[];
}

const state: SettingsControllerState = {
  local: createEmptySettingsSchema(),
  global: createEmptySettingsSchema(),
  hasLocal: false,
  hasGlobal: false,
  globalPath: "~/.config/bdev-repo-suite/config.json",
  source: "browser",
  repo: {
    initialized: false,
    repoRoot: "",
    branch: "",
    owner: "",
    repoName: "",
    remotes: [],
    primaryProvider: null,
    providers: [],
    hasGitHub: false,
    hasGitLab: false,
    scope: "repo",
    files: [],
  },
  initRemoteRows: [{ name: "origin", url: "" }],
  repoRemoteRows: [{ name: "origin", url: "" }],
  rawLocalJson: null
};

/**
 * Initializes repository detection, loads flat JSON settings, and binds module event handlers.
 */
export async function initSettingsModule(): Promise<void> {
  const [bundle, detection, rawLocal] = await Promise.all([
    loadSettingsBundle(),
    detectLocalRepo(),
    fetchRawLocalSettingsJson(),
  ]);

  state.local = bundle.local;
  state.global = bundle.global;
  state.rawLocalJson = rawLocal;
  state.hasLocal = bundle.hasLocal;
  state.hasGlobal = bundle.hasGlobal;
  state.globalPath = bundle.globalPath;
  state.source = bundle.source;
  state.repo = detection;
  syncRepoRemoteRowsFromDetection(detection);

  hydrateFromRepoResult(detection);

  bindEvents();
  renderHeaderDetection();
  renderSettingsView();
  updateLivePreview();

  if (!state.hasLocal && !state.hasGlobal) {
    openSettingsModal(true);
  }
}

async function fetchRawLocalSettingsJson(): Promise<string | null> {
  try {
    const response = await fetch("/api/settings", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      hasLocal?: boolean;
      local?: unknown;
    };
    if (!payload.hasLocal || !payload.local) {
      return null;
    }
    return JSON.stringify(payload.local, null, 2);
  } catch {
    return null;
  }
}

/**
 * Opens the global settings modal showing only the anchored provider when one is detected.
 */
export function openSettingsModal(isOnboarding = false): void {
  const modal = document.getElementById("settings-global-modal");
  if (!modal) {
    return;
  }

  const title = document.getElementById("settings-modal-title");
  const subtitle = document.getElementById("settings-modal-subtitle");
  if (title && subtitle) {
    title.textContent = isOnboarding
      ? "Configuración inicial"
      : "Configuración global";
    subtitle.textContent = isOnboarding
      ? "Define tus valores por defecto para tu proveedor Git antes de comenzar."
      : "Preferencias por defecto guardadas para el proveedor de este repositorio.";
  }

  setInputValue("modal-global-gh-username", state.global.github.username);
  setInputValue("modal-global-gh-email", state.global.github.email);
  setInputValue("modal-global-gl-username", state.global.gitlab.username);
  setInputValue("modal-global-gl-email", state.global.gitlab.email);
  setInputValue("modal-global-license", state.global.defaultLicense);
  setInputValue("modal-global-copyright-year", state.global.copyrightYear);
  setCheckboxValue("modal-global-commit-emojis", state.global.commitEmojis);
  setCheckboxValue(
    "modal-global-include-copyright",
    state.global.includeCopyright,
  );

  syncProviderVisibility();
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

/**
 * Closes the global settings modal.
 */
export function closeSettingsModal(): void {
  const modal = document.getElementById("settings-global-modal");
  if (!modal) {
    return;
  }
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

/**
 * Opens the repository initialization modal and renders remote rows.
 */
export function openInitRepoModal(): void {
  const modal = document.getElementById("init-repo-modal");
  if (!modal) {
    return;
  }

  if (state.initRemoteRows.length === 0) {
    state.initRemoteRows = [{ name: "origin", url: "" }];
  }

  setInitModalStep("remotes");
  renderInitRemoteRows();
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

/**
 * Closes the repository initialization modal and resets its step.
 */
export function closeInitRepoModal(): void {
  const modal = document.getElementById("init-repo-modal");
  if (!modal) {
    return;
  }
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  setInitModalStep("remotes");
}

function getAnchoredProvider(): GitProvider | null {
  if (state.repo.primaryProvider) {
    return state.repo.primaryProvider;
  }
  if (state.repo.providers.length > 0) {
    return state.repo.providers[0] ?? null;
  }
  return null;
}

function getCleanRemotes(): PersistedRemoteEntry[] {
  return state.repoRemoteRows
    .map((entry) => ({ name: entry.name.trim(), url: entry.url.trim() }))
    .filter((entry) => entry.name && entry.url);
}

function syncProviderVisibility(): void {
  const anchored = getAnchoredProvider();
  const showGithub = anchored ? anchored === "github" : true;
  const showGitlab = anchored ? anchored === "gitlab" : true;

  document
    .getElementById("local-provider-section-github")
    ?.classList.toggle("hidden", !showGithub);
  document
    .getElementById("local-provider-section-gitlab")
    ?.classList.toggle("hidden", !showGitlab);

  document
    .querySelectorAll<HTMLElement>('[data-provider-section="github"]')
    .forEach((el) => el.classList.toggle("hidden", !showGithub));
  document
    .querySelectorAll<HTMLElement>('[data-provider-section="gitlab"]')
    .forEach((el) => el.classList.toggle("hidden", !showGitlab));

  document
    .querySelectorAll<HTMLElement>('[data-modal-provider="github"]')
    .forEach((el) => el.classList.toggle("hidden", !showGithub));
  document
    .querySelectorAll<HTMLElement>('[data-modal-provider="gitlab"]')
    .forEach((el) => el.classList.toggle("hidden", !showGitlab));

  document
    .getElementById("local-provider-empty-warning")
    ?.classList.toggle("hidden", !state.repo.initialized || Boolean(anchored));
}

function syncRepoRemoteRowsFromDetection(detection: RepoDetectionResult): void {
  const rows = detection.remotes.map((remote) => ({
    name: remote.name,
    url: remote.fetchUrl || remote.pushUrl || "",
  }));
  state.repoRemoteRows = rows.length > 0 ? rows : [{ name: "origin", url: "" }];
}

function getProviderIdentity(
  schema: JsonSettingsSchema,
  provider: GitProvider,
): ProviderIdentity {
  return provider === "github" ? schema.github : schema.gitlab;
}

function setProviderIdentity(
  schema: JsonSettingsSchema,
  provider: GitProvider,
  identity: ProviderIdentity,
): void {
  if (provider === "github") {
    schema.github = identity;
    return;
  }
  schema.gitlab = identity;
}

function setInitModalStep(step: "remotes" | "scaffold"): void {
  const isScaffold = step === "scaffold";
  document
    .getElementById("init-repo-step-remotes")
    ?.classList.toggle("hidden", isScaffold);
  document
    .getElementById("init-repo-footer-remotes")
    ?.classList.toggle("hidden", isScaffold);
  document
    .getElementById("init-repo-step-scaffold")
    ?.classList.toggle("hidden", !isScaffold);
  document
    .getElementById("init-repo-footer-scaffold")
    ?.classList.toggle("hidden", !isScaffold);

  setTextContent(
    "init-repo-modal-title",
    isScaffold ? "Crear archivos base" : "Inicializar repositorio Git",
  );
  setTextContent(
    "init-repo-modal-subtitle",
    isScaffold
      ? "Opcionalmente genera los archivos iniciales del repositorio."
      : "Ejecuta git init y agrega uno o varios remotes.",
  );

  if (isScaffold) {
    const activeLicense =
      state.local.defaultLicense || state.global.defaultLicense || "MIT";
    setTextContent(
      "scaffold-preview-readme",
      `# ${state.repo.repoName || "repo"}`,
    );
    setTextContent("scaffold-preview-license", activeLicense);
  }
}

function bindEvents(): void {
  document
    .getElementById("btn-save-local-settings")
    ?.addEventListener("click", handleSaveLocal);
  document
    .getElementById("btn-save-global-settings")
    ?.addEventListener("click", handleSaveGlobal);
  document
    .getElementById("btn-open-global-settings-modal")
    ?.addEventListener("click", () => openSettingsModal(false));
  document
    .getElementById("btn-close-settings-modal")
    ?.addEventListener("click", closeSettingsModal);
  document
    .getElementById("btn-cancel-settings-modal")
    ?.addEventListener("click", closeSettingsModal);
  document
    .getElementById("btn-autofill-from-global")
    ?.addEventListener("click", handleAutofillFromGlobal);
  document
    .getElementById("btn-export-settings-json")
    ?.addEventListener("click", handleExportJson);
  document
    .getElementById("btn-add-settings-remote")
    ?.addEventListener("click", handleAddSettingsRemoteRow);
  document
    .getElementById("btn-save-repo-remotes")
    ?.addEventListener("click", handleSaveRepoRemotes);

  document
    .getElementById("btn-header-init-repo")
    ?.addEventListener("click", openInitRepoModal);
  document
    .getElementById("btn-close-init-repo-modal")
    ?.addEventListener("click", closeInitRepoModal);
  document
    .getElementById("btn-cancel-init-repo-modal")
    ?.addEventListener("click", closeInitRepoModal);
  document
    .getElementById("btn-add-init-remote-row")
    ?.addEventListener("click", handleAddInitRemoteRow);
  document
    .getElementById("btn-confirm-init-repo")
    ?.addEventListener("click", handleConfirmInitRepo);
  document
    .getElementById("btn-skip-scaffold-files")
    ?.addEventListener("click", closeInitRepoModal);
  document
    .getElementById("btn-confirm-scaffold-files")
    ?.addEventListener("click", handleConfirmScaffoldFiles);
}

function renderInitRemoteRows(): void {
  const container = document.getElementById("init-repo-remotes-list");
  if (!container) {
    return;
  }

  const rows = buildRemoteRows(state.initRemoteRows, () =>
    renderInitRemoteRows(),
  );
  container.replaceChildren(...rows);
}

function renderRepoRemotesList(): void {
  const container = document.getElementById("settings-remotes-list");
  if (!container) {
    return;
  }

  const rows = buildRemoteRows(state.repoRemoteRows, () =>
    renderRepoRemotesList(),
  );
  container.replaceChildren(...rows);
}

function buildRemoteRows(
  targetRows: InitRemotePayload[],
  onRerender: () => void,
): HTMLDivElement[] {
  return targetRows.map((row, index) => {
    const rowElement = document.createElement("div");
    rowElement.className = "grid grid-cols-12 gap-2 items-center";
    rowElement.dataset.remoteIndex = String(index);

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = row.name;
    nameInput.placeholder = "origin";
    nameInput.className =
      "col-span-4 px-3 py-1.5 rounded-lg bg-bg border border-border font-mono text-xs text-accentCyan outline-none focus:border-accentCyan";
    nameInput.addEventListener("input", () => {
      if (targetRows[index]) {
        targetRows[index].name = nameInput.value;
      }
    });

    const urlInput = document.createElement("input");
    urlInput.type = "text";
    urlInput.value = row.url;
    urlInput.placeholder = "git@github.com:org/repo.git";
    urlInput.className =
      "col-span-6 px-3 py-1.5 rounded-lg bg-bg border border-border font-mono text-xs text-white outline-none focus:border-accentCyan";
    urlInput.addEventListener("input", () => {
      if (targetRows[index]) {
        targetRows[index].url = urlInput.value;
      }
    });

    const actions = document.createElement("div");
    actions.className = "col-span-2 flex items-center justify-end gap-1";

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.textContent = "+";
    addButton.title = "Agregar remote";
    addButton.className =
      "w-7 h-7 rounded-lg bg-bg hover:bg-accentCyan/20 border border-border hover:border-accentCyan/40 text-xs font-bold text-accentCyan transition";
    addButton.addEventListener("click", () => {
      targetRows.splice(index + 1, 0, { name: "", url: "" });
      onRerender();
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "-";
    removeButton.title = "Quitar remote";
    removeButton.className =
      "w-7 h-7 rounded-lg bg-bg hover:bg-semanticRed/20 border border-border hover:border-semanticRed/40 text-xs font-bold text-semanticRed transition";
    removeButton.addEventListener("click", () => {
      if (targetRows.length <= 1) {
        targetRows[0] = { name: "origin", url: "" };
      } else {
        targetRows.splice(index, 1);
      }
      onRerender();
    });

    actions.append(addButton, removeButton);
    rowElement.append(nameInput, urlInput, actions);
    return rowElement;
  });
}

function handleAddInitRemoteRow(): void {
  state.initRemoteRows.push({ name: "", url: "" });
  renderInitRemoteRows();
}

function handleAddSettingsRemoteRow(): void {
  state.repoRemoteRows.push({ name: "", url: "" });
  renderRepoRemotesList();
}

async function handleSaveRepoRemotes(): Promise<void> {
  const saveButton = document.getElementById(
    "btn-save-repo-remotes",
  ) as HTMLButtonElement | null;
  const remotes = getCleanRemotes();

  if (saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = "Guardando...";
  }

  try {
    state.repo = await updateRepoRemotes(remotes);
    syncRepoRemoteRowsFromDetection(state.repo);
    hydrateFromRepoResult(state.repo);
    renderHeaderDetection();
    renderSettingsView();
    showToast("Remotos Git actualizados", "success");
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudieron guardar los remotes";
    showToast(message, "error");
  } finally {
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = "Guardar remotes";
    }
  }
}

async function handleConfirmInitRepo(): Promise<void> {
  const confirmButton = document.getElementById(
    "btn-confirm-init-repo",
  ) as HTMLButtonElement | null;
  const remotes = state.initRemoteRows
    .map((entry) => ({ name: entry.name.trim(), url: entry.url.trim() }))
    .filter((entry) => entry.name && entry.url);

  if (confirmButton) {
    confirmButton.disabled = true;
    confirmButton.textContent = "Inicializando...";
  }

  try {
    state.repo = await initializeLocalRepo(remotes);
    syncRepoRemoteRowsFromDetection(state.repo);
    hydrateFromRepoResult(state.repo);
    renderHeaderDetection();
    renderSettingsView();
    showToast("Repositorio inicializado correctamente", "success");
    setInitModalStep("scaffold");
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo inicializar el repositorio";
    showToast(message, "error");
  } finally {
    if (confirmButton) {
      confirmButton.disabled = false;
      confirmButton.textContent = "Inicializar y guardar";
    }
  }
}

async function handleConfirmScaffoldFiles(): Promise<void> {
  const confirmButton = document.getElementById(
    "btn-confirm-scaffold-files",
  ) as HTMLButtonElement | null;
  const provider = getAnchoredProvider();
  const holder = provider
    ? getProviderIdentity(state.local, provider).username ||
      getProviderIdentity(state.global, provider).username ||
      state.repo.owner
    : state.repo.owner;

  if (confirmButton) {
    confirmButton.disabled = true;
    confirmButton.textContent = "Creando...";
  }

  try {
    const createdFiles = await scaffoldBaseRepoFiles({
      repoName: state.repo.repoName || "repo",
      licenseType:
        state.local.defaultLicense || state.global.defaultLicense || "MIT",
      includeCopyright: state.local.includeCopyright,
      copyrightYear:
        state.local.copyrightYear || state.global.copyrightYear || "2026",
      holder,
    });
    closeInitRepoModal();
    showToast(`Archivos creados: ${createdFiles.join(" y ")}`, "success");
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudieron crear README.md y LICENSE";
    showToast(message, "error");
  } finally {
    if (confirmButton) {
      confirmButton.disabled = false;
      confirmButton.textContent = "Sí, crear archivos";
    }
  }
}

function renderHeaderDetection(): void {
  const activeProvider = getAnchoredProvider();
  const ghButton = document.getElementById("btn-provider-github");
  const glButton = document.getElementById("btn-provider-gitlab");

  if (ghButton) {
    ghButton.className =
      activeProvider === "github"
        ? "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-accentCyan/15 text-accentCyan border border-accentCyan/30 transition"
        : "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-400 hover:text-zinc-200 transition";
  }

  if (glButton) {
    glButton.className =
      activeProvider === "gitlab"
        ? "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-accentPurple/15 text-accentPurple border border-accentPurple/30 transition"
        : "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-400 hover:text-zinc-200 transition";
  }

  const scopes: Scope[] = ["org", "repo", "profile"];
  for (const scope of scopes) {
    const button = document.getElementById(`btn-scope-${scope}`);
    if (!button) {
      continue;
    }
    button.className =
      state.repo.scope === scope
        ? "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-bg text-white border border-border transition"
        : "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-zinc-400 hover:text-zinc-200 transition";
  }

  setTextContent("pr-label", activeProvider === "gitlab" ? "MR" : "PR");
  setTextContent(
    "header-branch-name",
    state.repo.initialized && state.repo.branch ? state.repo.branch : "sin git",
  );

  const repoLabel =
    state.repo.owner && state.repo.repoName
      ? `${state.repo.owner}/${state.repo.repoName}`
      : state.repo.repoName || "Conectar Repo";
  setTextContent("connect-btn-label", repoLabel);

  const initBadge = document.getElementById("header-repo-init-badge");
  const headerInitButton = document.getElementById("btn-header-init-repo");
  if (initBadge) {
    if (state.repo.initialized) {
      initBadge.textContent = "Inicializado";
      initBadge.className =
        "px-2 py-1 rounded-lg bg-semanticEmerald/15 border border-semanticEmerald/35 text-[10px] font-mono uppercase tracking-wider text-semanticEmerald";
    } else {
      initBadge.textContent = "No inicializado";
      initBadge.className =
        "px-2 py-1 rounded-lg bg-semanticAmber/15 border border-semanticAmber/35 text-[10px] font-mono uppercase tracking-wider text-semanticAmber";
    }
  }

  if (headerInitButton) {
    headerInitButton.classList.toggle("hidden", state.repo.initialized);
    headerInitButton.classList.toggle("flex", !state.repo.initialized);
  }
}

function renderPlatformBadge(anchoredProvider: GitProvider | null): void {
  const iconEl = document.getElementById("repo-detect-platform-icon");
  const labelEl = document.getElementById("repo-detect-platform");

  if (anchoredProvider === "github") {
    if (iconEl) {
      iconEl.className = "mdi mdi-github text-sm text-accentCyan";
    }
    if (labelEl) {
      labelEl.className = "text-accentCyan";
      labelEl.textContent = formatProviderLabel("github");
    }
    return;
  }

  if (anchoredProvider === "gitlab") {
    if (iconEl) {
      iconEl.className = "mdi mdi-gitlab text-sm text-accentPurple";
    }
    if (labelEl) {
      labelEl.className = "text-accentPurple";
      labelEl.textContent = formatProviderLabel("gitlab");
    }
    return;
  }

  if (iconEl) {
    iconEl.className = "mdi mdi-source-branch text-sm text-zinc-400";
  }
  if (labelEl) {
    labelEl.className = "text-zinc-400";
    labelEl.textContent = "Sin detectar";
  }
}

function renderSettingsView(): void {
  setTextContent("settings-global-path-label", state.globalPath);
  setTextContent(
    "settings-local-source-badge",
    state.source === "server" ? "archivo local" : "navegador",
  );

  const anchoredProvider = getAnchoredProvider();
  renderPlatformBadge(anchoredProvider);

  setTextContent(
    "repo-detect-initialized",
    state.repo.initialized ? "Inicializado" : "No inicializado",
  );
  setTextContent("repo-detect-scope", formatRepoScopeLabel(state.repo.scope));

  const initElement = document.getElementById("repo-detect-initialized");
  if (initElement) {
    initElement.className = state.repo.initialized
      ? "text-semanticEmerald"
      : "text-semanticAmber";
  }

  syncProviderVisibility();

  setInputValue("local-gh-username", state.local.github.username);
  setInputValue("local-gh-email", state.local.github.email);
  setInputValue("local-gl-username", state.local.gitlab.username);
  setInputValue("local-gl-email", state.local.gitlab.email);
  setInputValue("local-default-license", state.local.defaultLicense);
  setInputValue("local-copyright-year", state.local.copyrightYear);
  setCheckboxValue("local-commit-emojis", state.local.commitEmojis);
  setCheckboxValue("local-include-copyright", state.local.includeCopyright);

  setTextContent("global-ro-gh-username", state.global.github.username || "—");
  setTextContent("global-ro-gh-email", state.global.github.email || "—");
  setTextContent("global-ro-gl-username", state.global.gitlab.username || "—");
  setTextContent("global-ro-gl-email", state.global.gitlab.email || "—");
  setTextContent("global-ro-license", state.global.defaultLicense);
  setTextContent("global-ro-emojis", state.global.commitEmojis ? "Sí" : "No");
  setTextContent(
    "global-ro-copyright",
    state.global.includeCopyright ? state.global.copyrightYear : "Desactivado",
  );
  setTextContent(
    "global-ro-audited-count",
    String(state.global.auditedRepos.length),
  );

  renderRepoRemotesList();
  renderAuditedReposList();
  renderOriginAutofillBanner();
}

function renderAuditedReposList(): void {
  const container = document.getElementById("global-ro-audited-list");
  if (!container) {
    return;
  }

  container.replaceChildren();

  if (state.global.auditedRepos.length === 0) {
    const empty = document.createElement("p");
    empty.className = "m-0 text-xs text-zinc-500";
    empty.textContent = "Sin repositorios registrados en el historial.";
    container.appendChild(empty);
    return;
  }

  for (const entry of state.global.auditedRepos) {
    const row = document.createElement("div");
    row.className =
      "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-surface border border-border font-mono text-[11px]";

    const nameSpan = document.createElement("span");
    nameSpan.className = "text-zinc-200 truncate";
    nameSpan.textContent = entry.name;

    const providerSpan = document.createElement("span");
    providerSpan.className = "text-accentCyan shrink-0";
    providerSpan.textContent = formatProviderLabel(entry.provider);

    row.append(nameSpan, providerSpan);
    container.appendChild(row);
  }
}

function renderOriginAutofillBanner(): void {
  const banner = document.getElementById("settings-origin-autofill-banner");
  const providerSpan = document.getElementById("settings-origin-provider-name");
  const button = document.getElementById("btn-autofill-from-global");
  if (!banner || !providerSpan || !button) {
    return;
  }

  const provider = getAnchoredProvider();
  if (!provider) {
    banner.classList.add("hidden");
    return;
  }

  const localIdentity = getProviderIdentity(state.local, provider);
  const globalIdentity = getProviderIdentity(state.global, provider);
  const localEmpty = !hasProviderIdentityData(localIdentity);
  const globalHasData = hasProviderIdentityData(globalIdentity);

  if (localEmpty && globalHasData) {
    const label = formatProviderLabel(provider);
    providerSpan.textContent = label;
    button.textContent = `Rellenar desde global (${label})`;
    banner.classList.remove("hidden");
    return;
  }

  banner.classList.add("hidden");
}

function handleAutofillFromGlobal(): void {
  const provider = getAnchoredProvider();
  if (!provider) {
    return;
  }

  const globalIdentity = getProviderIdentity(state.global, provider);
  setProviderIdentity(state.local, provider, {
    username: globalIdentity.username,
    email: globalIdentity.email,
  });

  renderSettingsView();
  updateLivePreview();
  showToast(
    `Datos de ${formatProviderLabel(provider)} copiados desde global`,
    "success",
  );
}

async function handleSaveLocal(): Promise<void> {
  const anchoredProvider = getAnchoredProvider();
  const cleanRemotes = getCleanRemotes();

  state.local = {
    provider: anchoredProvider,
    remotes: cleanRemotes,
    github:
      anchoredProvider === "github" || !state.repo.initialized
        ? {
            username: getInputValue("local-gh-username"),
            email: getInputValue("local-gh-email"),
          }
        : state.local.github,
    gitlab:
      anchoredProvider === "gitlab" || !state.repo.initialized
        ? {
            username: getInputValue("local-gl-username"),
            email: getInputValue("local-gl-email"),
          }
        : state.local.gitlab,
    defaultLicense: getInputValue("local-default-license") || "MIT",
    copyrightYear: getInputValue("local-copyright-year") || "2026",
    commitEmojis: getCheckboxValue("local-commit-emojis"),
    includeCopyright: getCheckboxValue("local-include-copyright"),
    auditedRepos: state.local.auditedRepos,
  };

  const savedSource = await saveSettingsScope("local", state.local);
  state.rawLocalJson = await fetchRawLocalSettingsJson();
  state.hasLocal = true;
  state.source = savedSource;

  renderSettingsView();
  updateLivePreview();
  showToast("Configuración local guardada (.reposuiterc.json)", "success");
}

async function handleSaveGlobal(): Promise<void> {
  const anchoredProvider = getAnchoredProvider();
  state.global = {
    github:
      anchoredProvider === "gitlab"
        ? state.global.github
        : {
            username: getInputValue("modal-global-gh-username"),
            email: getInputValue("modal-global-gh-email"),
          },
    gitlab:
      anchoredProvider === "github"
        ? state.global.gitlab
        : {
            username: getInputValue("modal-global-gl-username"),
            email: getInputValue("modal-global-gl-email"),
          },
    defaultLicense: getInputValue("modal-global-license") || "MIT",
    copyrightYear: getInputValue("modal-global-copyright-year") || "2026",
    commitEmojis: getCheckboxValue("modal-global-commit-emojis"),
    includeCopyright: getCheckboxValue("modal-global-include-copyright"),
    auditedRepos: state.global.auditedRepos,
  };

  const savedSource = await saveSettingsScope("global", state.global);
  state.hasGlobal = true;
  state.source = savedSource;

  closeSettingsModal();
  renderSettingsView();
  showToast("Configuración global guardada", "success");
}

function handleExportJson(): void {
  const payload = JSON.stringify(
    {
      local: state.local,
      global: state.global,
    },
    null,
    2,
  );
  const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "bdev-repo-suite-config.json";
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("Configuraciones exportadas en JSON", "success");
}

function updateLivePreview(): void {
  const output = document.getElementById("live-code-output");
  if (!output) {
    return;
  }

  if (state.rawLocalJson) {
    output.textContent = state.rawLocalJson;
    return;
  }

  output.textContent = JSON.stringify(
    normalizeLocalSettingsSchema(state.local),
    null,
    2,
  );
}

function showToast(
  message: string,
  variant: "success" | "error" = "success",
): void {
  const toast = document.getElementById("toast");
  const msg = document.getElementById("toast-msg");
  if (!toast || !msg) {
    return;
  }
  msg.textContent = message;
  toast.className =
    variant === "error"
      ? "fixed top-5 right-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-semanticRed/50 text-xs font-medium text-semanticRed shadow-2xl"
      : "fixed top-5 right-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-semanticEmerald/50 text-xs font-medium text-semanticEmerald shadow-2xl";
  window.setTimeout(() => {
    toast.classList.add("hidden");
    toast.classList.remove("flex");
  }, 2600);
}

function getInputValue(id: string): string {
  const element = document.getElementById(id) as
    | HTMLInputElement
    | HTMLSelectElement
    | null;
  return element ? element.value.trim() : "";
}

function setInputValue(id: string, value: string): void {
  const element = document.getElementById(id) as
    | HTMLInputElement
    | HTMLSelectElement
    | null;
  if (element) {
    element.value = value;
  }
}

function getCheckboxValue(id: string): boolean {
  const element = document.getElementById(id) as HTMLInputElement | null;
  return Boolean(element?.checked);
}

function setCheckboxValue(id: string, checked: boolean): void {
  const element = document.getElementById(id) as HTMLInputElement | null;
  if (element) {
    element.checked = checked;
  }
}

function setTextContent(id: string, value: string): void {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}
