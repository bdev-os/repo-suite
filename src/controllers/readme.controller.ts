import { marked } from "marked";
import { createReadmePresetState } from "@/config/readme-presets.config";
import { detectLocalRepo } from "@/services/repo-detect.service";
import {
  fetchReadmeFromDisk,
  saveReadmeToDisk,
} from "@/services/readme.service";
import { hydrateFromRepoResult, markModified } from "@/stores/suite";
import type { ReadmePresetKey } from "@/types/readme.types";

type ReadmeViewMode = "edit" | "preview" | "split";
type MarkdownToken =
  | "h1"
  | "h2"
  | "h3"
  | "bold"
  | "italic"
  | "code"
  | "block"
  | "ul"
  | "check"
  | "link"
  | "quote";

interface ReadmeControllerOptions {
  target: "repo" | "profile";
  filePath: string;
}

const QUICK_EMOJIS = [
  "🚀",
  "✨",
  "📦",
  "🛠️",
  "⚡",
  "🔒",
  "📝",
  "🧪",
  "🐳",
  "🌐",
  "✅",
  "💡",
];

let activeTarget: "repo" | "profile" = "repo";
let activeFilePath = "README.md";
let activeMode: ReadmeViewMode = "split";
let markdownValue = "";

/**
 * Initializes the split-pane README editor, binds toolbar actions, and syncs live preview.
 */
export async function initReadmeModule(
  options: ReadmeControllerOptions,
): Promise<void> {
  activeTarget = options.target;
  activeFilePath = options.filePath;

  const detection = await detectLocalRepo();
  hydrateFromRepoResult(detection);

  const disk = await fetchReadmeFromDisk(activeFilePath);

  if (disk.exists && disk.content.trim()) {
    markdownValue = disk.content;
  } else {
    const preset: ReadmePresetKey =
      activeTarget === "profile" ? "org_profile" : "library";
    const starter = createReadmePresetState(preset, {
      target: activeTarget,
      filePath: activeFilePath,
      projectName: detection.repoName || "BDEV Repo Suite",
      owner: detection.owner || "bdev-os",
      packageManager: "pnpm",
    });
    markdownValue = starter.sections
      .map((section) => section.content.trim())
      .filter(Boolean)
      .join("\n\n")
      .concat("\n");
  }

  renderEmojiPopover();
  bindEvents();
  applyModeLayout();
  syncEditorAndPreview();
}

function bindEvents(): void {
  const textarea = document.getElementById(
    "readme-editor-textarea",
  ) as HTMLTextAreaElement | null;

  textarea?.addEventListener("input", () => {
    markdownValue = textarea.value;
    markModified(activeTarget === "profile" ? "profile_readme" : "readme");
    syncPreviewOnly();
    syncLiveOutput();
  });

  document
    .querySelectorAll<HTMLButtonElement>("#readme-toolbar [data-md-token]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const token = button.dataset.mdToken as MarkdownToken | undefined;
        if (!token || !textarea) {
          return;
        }
        markdownValue = applyMarkdownToken(textarea, token);
        markModified(activeTarget === "profile" ? "profile_readme" : "readme");
        syncPreviewOnly();
        syncLiveOutput();
      });
    });

  const emojiBtn = document.getElementById("btn-readme-emoji-picker");
  const emojiPopover = document.getElementById("readme-emoji-popover");
  emojiBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    emojiPopover?.classList.toggle("hidden");
  });

  document.addEventListener("click", (event) => {
    const target = event.target as Node | null;
    if (
      emojiPopover &&
      !emojiPopover.classList.contains("hidden") &&
      target &&
      !emojiPopover.contains(target) &&
      !emojiBtn?.contains(target)
    ) {
      emojiPopover.classList.add("hidden");
    }
  });

  document
    .querySelectorAll<HTMLButtonElement>("[data-mode]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const mode = button.dataset.mode as ReadmeViewMode | undefined;
        if (!mode) {
          return;
        }
        activeMode = mode;
        applyModeLayout();
      });
    });

  document
    .getElementById("btn-readme-save-disk")
    ?.addEventListener("click", handleSaveDisk);

  document.getElementById("btn-copy-code")?.addEventListener("click", () => {
    void navigator.clipboard?.writeText(markdownValue);
    showToast("Markdown copiado", "success");
  });
}

function renderEmojiPopover(): void {
  const container = document.getElementById("readme-emoji-popover");
  const textarea = document.getElementById(
    "readme-editor-textarea",
  ) as HTMLTextAreaElement | null;
  if (!container) {
    return;
  }

  const buttons = QUICK_EMOJIS.map((emoji) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = emoji;
    button.className =
      "w-8 h-8 rounded-lg hover:bg-surfaceHover flex items-center justify-center text-sm transition";
    button.addEventListener("click", () => {
      if (!textarea) {
        return;
      }
      markdownValue = insertTextAtCursor(textarea, emoji);
      markModified(activeTarget === "profile" ? "profile_readme" : "readme");
      syncPreviewOnly();
      syncLiveOutput();
      container.classList.add("hidden");
    });
    return button;
  });

  container.replaceChildren(...buttons);
}

function insertTextAtCursor(
  textarea: HTMLTextAreaElement,
  insertion: string,
): string {
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const next =
    textarea.value.slice(0, start) + insertion + textarea.value.slice(end);
  textarea.value = next;
  const cursor = start + insertion.length;
  textarea.setSelectionRange(cursor, cursor);
  textarea.focus();
  return next;
}

function applyMarkdownToken(
  textarea: HTMLTextAreaElement,
  token: MarkdownToken,
): string {
  const start = textarea.selectionStart ?? 0;
  const end = textarea.selectionEnd ?? 0;
  const selected = textarea.value.slice(start, end);

  const snippets: Record<MarkdownToken, string> = {
    h1: `# ${selected || "Título"}\n`,
    h2: `## ${selected || "Sección"}\n`,
    h3: `### ${selected || "Subsección"}\n`,
    bold: `**${selected || "texto"}**`,
    italic: `*${selected || "texto"}*`,
    code: `\`${selected || "código"}\``,
    block: `\n\`\`\`bash\n${selected || "pnpm build"}\n\`\`\`\n`,
    ul: `\n- ${selected || "Elemento"}\n`,
    check: `\n- [ ] ${selected || "Tarea"}\n`,
    link: `[${selected || "enlace"}](https://braco.dev)`,
    quote: `\n> ${selected || "Cita"}\n`,
  };

  const next =
    textarea.value.slice(0, start) +
    snippets[token] +
    textarea.value.slice(end);
  textarea.value = next;
  textarea.focus();
  return next;
}

function applyModeLayout(): void {
  const grid = document.getElementById("readme-editor-grid");
  const textarea = document.getElementById("readme-editor-textarea");
  const preview = document.getElementById("readme-markdown-preview");

  if (grid) {
    grid.className =
      activeMode === "split"
        ? "grid grid-cols-1 xl:grid-cols-2 gap-4"
        : "grid grid-cols-1 gap-4";
  }

  textarea?.classList.toggle("hidden", activeMode === "preview");
  preview?.classList.toggle("hidden", activeMode === "edit");

  const modes: ReadmeViewMode[] = ["edit", "preview", "split"];
  for (const mode of modes) {
    const button = document.getElementById(`btn-readme-mode-${mode}`);
    if (!button) {
      continue;
    }
    button.className =
      activeMode === mode
        ? "px-2.5 py-1 rounded text-[11px] bg-surface text-accentCyan border border-accentCyan/30"
        : "px-2.5 py-1 rounded text-[11px] text-zinc-400 hover:text-zinc-200";
  }
}

function syncEditorAndPreview(): void {
  const textarea = document.getElementById(
    "readme-editor-textarea",
  ) as HTMLTextAreaElement | null;
  if (textarea) {
    textarea.value = markdownValue;
  }
  syncPreviewOnly();
  syncLiveOutput();
}

function syncPreviewOnly(): void {
  const preview = document.getElementById("readme-markdown-preview");
  if (!preview) {
    return;
  }
  const parsed = marked.parse(markdownValue);
  if (typeof parsed === "string") {
    preview.innerHTML = parsed;
  }
}

function syncLiveOutput(): void {
  const liveOutput = document.getElementById("live-code-output");
  if (liveOutput) {
    liveOutput.textContent = markdownValue;
  }
}

async function handleSaveDisk(): Promise<void> {
  const saved = await saveReadmeToDisk(activeFilePath, markdownValue);
  showToast(
    saved ? `Guardado en ${activeFilePath}` : "No se pudo guardar en disco",
    saved ? "success" : "error",
  );
}

function showToast(message: string, variant: "success" | "error"): void {
  const toast = document.getElementById("toast");
  const label = document.getElementById("toast-msg");
  if (!toast || !label) {
    return;
  }
  label.textContent = message;
  toast.className =
    variant === "error"
      ? "fixed top-5 right-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-semanticRed/50 text-xs font-medium text-semanticRed shadow-2xl"
      : "fixed top-5 right-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-semanticEmerald/50 text-xs font-medium text-semanticEmerald shadow-2xl";
  window.setTimeout(() => {
    toast.classList.add("hidden");
    toast.classList.remove("flex");
  }, 2400);
}
