import { formatProviderLabel } from "@/config/remote-detect.helper";
import {
  createEmptySettingsSchema,
  hasProviderIdentityData,
} from "@/config/settings-schema.config";
import {
  detectLocalRepo,
  formatRepoScopeLabel,
  initializeLocalRepo,
  scaffoldBaseRepoFiles,
} from "@/services/repo-detect.service";
import type { InitRemotePayload } from "@/services/repo-detect.service";
import {
  loadSettingsBundle,
  saveSettingsScope,
} from "@/services/settings-storage.service";
import type {
  GitProvider,
  JsonSettingsSchema,
  RepoDetectionResult,
} from "@/types/settings.types";
import { hydrateFromRepoResult } from "@/stores/suite";

interface SettingsControllerState {
  local: JsonSettingsSchema;
  global: JsonSettingsSchema;
  hasLocal: boolean;
  hasGlobal: boolean;
  globalPath: string;
  source: "server" | "browser";
  repo: RepoDetectionResult;
  initRemoteRows: InitRemotePayload[];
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
    files: [], // ← NUEVO
  },
  initRemoteRows: [{ name: "origin", url: "" }],
};

/**
 * Inicializa la detección del repositorio, carga las configuraciones JSON plano y enlaza los controles.
 */
export async function initSettingsModule(): Promise<void> {
  const [bundle, detection] = await Promise.all([
    loadSettingsBundle(),
    detectLocalRepo(),
  ]);

  state.local = bundle.local;
  state.global = bundle.global;
  state.hasLocal = bundle.hasLocal;
  state.hasGlobal = bundle.hasGlobal;
  state.globalPath = bundle.globalPath;
  state.source = bundle.source;
  state.repo = detection;

  hydrateFromRepoResult(detection);

  bindEvents();
  renderHeaderDetection();
  renderSettingsView();
  updateLivePreview();

  if (!state.hasLocal && !state.hasGlobal) {
    openSettingsModal(true);
  }
}

/**
 * Abre el modal de edición de la configuración global.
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
      ? "Define tus valores por defecto para GitHub o GitLab antes de comenzar."
      : "Preferencias por defecto guardadas en tu equipo para nuevos repositorios.";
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

  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

/**
 * Cierra el modal de configuración global.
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
 * Abre el modal para inicializar el repositorio Git con uno o varios remotes.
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
 * Cierra el modal de inicialización del repositorio.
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
  const subtitle = document.getElementById("init-repo-modal-subtitle");
  if (subtitle) {
    subtitle.innerHTML = isScaffold
      ? "Opcionalmente genera los archivos iniciales del repositorio."
      : 'Ejecuta <span class="font-mono text-accentCyan">git init</span> y agrega uno o varios remotes.';
  }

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

  container.innerHTML = state.initRemoteRows
    .map(
      (row, index) => `
        <div class="grid grid-cols-12 gap-2 items-center" data-init-remote-index="${index}">
          <input
            type="text"
            value="${escapeAttribute(row.name)}"
            placeholder="origin"
            data-remote-field="name"
            data-remote-index="${index}"
            class="col-span-4 px-3 py-1.5 rounded-lg bg-bg border border-border font-mono text-xs text-accentCyan outline-none focus:border-accentCyan"
          />
          <input
            type="text"
            value="${escapeAttribute(row.url)}"
            placeholder="git@github.com:org/repo.git"
            data-remote-field="url"
            data-remote-index="${index}"
            class="col-span-6 px-3 py-1.5 rounded-lg bg-bg border border-border font-mono text-xs text-white outline-none focus:border-accentCyan"
          />
          <div class="col-span-2 flex items-center justify-end gap-1">
            <button
              type="button"
              data-remote-action="add"
              data-remote-index="${index}"
              class="w-7 h-7 rounded-lg bg-bg hover:bg-accentCyan/20 border border-border hover:border-accentCyan/40 text-xs font-bold text-accentCyan transition"
              title="Agregar remote"
            >+</button>
            <button
              type="button"
              data-remote-action="remove"
              data-remote-index="${index}"
              class="w-7 h-7 rounded-lg bg-bg hover:bg-semanticRed/20 border border-border hover:border-semanticRed/40 text-xs font-bold text-semanticRed transition"
              title="Quitar remote"
            >-</button>
          </div>
        </div>
      `,
    )
    .join("");

  container
    .querySelectorAll<HTMLInputElement>("input[data-remote-field]")
    .forEach((input) => {
      input.addEventListener("input", () => {
        const idx = Number(input.dataset.remoteIndex);
        const field = input.dataset.remoteField as "name" | "url";
        if (state.initRemoteRows[idx]) {
          state.initRemoteRows[idx][field] = input.value;
        }
      });
    });

  container
    .querySelectorAll<HTMLButtonElement>("button[data-remote-action]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const idx = Number(button.dataset.remoteIndex);
        const action = button.dataset.remoteAction;
        if (action === "add") {
          state.initRemoteRows.splice(idx + 1, 0, { name: "", url: "" });
          renderInitRemoteRows();
          return;
        }
        if (state.initRemoteRows.length <= 1) {
          state.initRemoteRows = [{ name: "origin", url: "" }];
        } else {
          state.initRemoteRows.splice(idx, 1);
        }
        renderInitRemoteRows();
      });
    });
}

function handleAddInitRemoteRow(): void {
  state.initRemoteRows.push({ name: "", url: "" });
  renderInitRemoteRows();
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
    hydrateFromRepoResult(state.repo); // ← NUEVO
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
  const provider = state.repo.primaryProvider;
  const holder = provider
    ? state.local[provider].username ||
      state.global[provider].username ||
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
  const activeProvider: GitProvider | null = state.repo.primaryProvider;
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

  const scopes: Array<"org" | "repo" | "profile"> = ["org", "repo", "profile"];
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

function renderSettingsView(): void {
  setTextContent("settings-global-path-label", state.globalPath);
  setTextContent(
    "settings-local-source-badge",
    state.source === "server" ? "archivo local" : "navegador",
  );

  const platformLabel =
    state.repo.providers.length > 0
      ? state.repo.providers
          .map((provider) => formatProviderLabel(provider))
          .join(" + ")
      : "Sin detectar";

  setTextContent("repo-detect-platform", platformLabel);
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

  const ghSection = document.getElementById("local-provider-section-github");
  const glSection = document.getElementById("local-provider-section-gitlab");
  const emptyWarning = document.getElementById("local-provider-empty-warning");

  ghSection?.classList.toggle("hidden", !state.repo.hasGitHub);
  glSection?.classList.toggle("hidden", !state.repo.hasGitLab);
  emptyWarning?.classList.toggle(
    "hidden",
    !state.repo.initialized || state.repo.hasGitHub || state.repo.hasGitLab,
  );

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

  renderAuditedReposList();
  renderOriginAutofillBanner();
}

function renderAuditedReposList(): void {
  const container = document.getElementById("global-ro-audited-list");
  if (!container) {
    return;
  }

  if (state.global.auditedRepos.length === 0) {
    container.innerHTML =
      "<p class='m-0 text-xs text-zinc-500'>Sin repositorios registrados en el historial.</p>";
    return;
  }

  container.innerHTML = state.global.auditedRepos
    .map(
      (entry) =>
        `<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-surface border border-border font-mono text-[11px]"><span class="text-zinc-200 truncate">${escapeHtml(entry.name)}</span><span class="text-accentCyan shrink-0">${formatProviderLabel(entry.provider)}</span></div>`,
    )
    .join("");
}

function renderOriginAutofillBanner(): void {
  const banner = document.getElementById("settings-origin-autofill-banner");
  const providerSpan = document.getElementById("settings-origin-provider-name");
  const button = document.getElementById("btn-autofill-from-global");
  if (!banner || !providerSpan || !button) {
    return;
  }

  const provider = state.repo.primaryProvider;
  if (!provider) {
    banner.classList.add("hidden");
    return;
  }

  const localEmpty = !hasProviderIdentityData(state.local[provider]);
  const globalHasData = hasProviderIdentityData(state.global[provider]);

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
  const provider = state.repo.primaryProvider;
  if (!provider) {
    return;
  }

  state.local[provider] = {
    username: state.global[provider].username,
    email: state.global[provider].email,
  };

  renderSettingsView();
  updateLivePreview();
  showToast(
    `Datos de ${formatProviderLabel(provider)} copiados desde global`,
    "success",
  );
}

async function handleSaveLocal(): Promise<void> {
  state.local = {
    github: state.repo.hasGitHub
      ? {
          username: getInputValue("local-gh-username"),
          email: getInputValue("local-gh-email"),
        }
      : state.local.github,
    gitlab: state.repo.hasGitLab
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
  state.hasLocal = true;
  state.source = savedSource;

  renderSettingsView();
  updateLivePreview();
  showToast("Configuración local guardada (.reposuiterc.json)", "success");
}

async function handleSaveGlobal(): Promise<void> {
  state.global = {
    github: {
      username: getInputValue("modal-global-gh-username"),
      email: getInputValue("modal-global-gh-email"),
    },
    gitlab: {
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
  output.textContent = JSON.stringify(state.local, null, 2);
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}
