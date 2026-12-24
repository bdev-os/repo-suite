import type {
  ReadmeDocumentState,
  ReadmePresetKey,
  ReadmeSection,
  ReadmeSectionKind,
} from "@/types/readme.types";

/**
 * Builds a reusable README section definition for the visual builder.
 */
export function createReadmeSection(
  kind: ReadmeSectionKind,
  title: string,
  content: string,
  enabled = true,
): ReadmeSection {
  const seed = `${kind}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id: seed,
    kind,
    title,
    content,
    enabled,
  };
}

/**
 * Builds a starter README document state tailored to the selected preset and repository metadata.
 */
export function createReadmePresetState(
  preset: ReadmePresetKey,
  options: {
    target: "repo" | "profile";
    filePath: string;
    projectName: string;
    owner: string;
    packageManager: "pnpm" | "npm" | "yarn";
  },
): ReadmeDocumentState {
  const pm = options.packageManager;
  const repoSlug = `${options.owner || "bdev-os"}/${options.projectName || "repo"}`;

  if (preset === "org_profile") {
    return {
      target: "profile",
      filePath: options.filePath,
      projectName: options.projectName,
      tagline:
        "Arquitectura modular, automatización y herramientas open source.",
      preset,
      packageManager: pm,
      updatedAt: new Date().toISOString(),
      sections: [
        createReadmeSection(
          "header",
          "Encabezado",
          `# ${options.projectName}\n\nHerramientas, automatización y gobernanza para repositorios en GitHub y GitLab.`,
        ),
        createReadmeSection(
          "badges",
          "Badges",
          `![Astro](https://img.shields.io/badge/Astro-SSR-22d3ee?style=for-the-badge)\n![TypeScript](https://img.shields.io/badge/TypeScript-Strict-a855f7?style=for-the-badge)`,
        ),
        createReadmeSection(
          "features",
          "Líneas principales",
          `- **Gobernanza:** plantillas, licencias y políticas consistentes.\n- **CI/CD:** flujos reproducibles y auditoría previa.\n- **Persistencia local:** configuración JSON sin dependencias externas.`,
        ),
        createReadmeSection(
          "governance",
          "Contacto",
          `## Contacto\n\n- Organización: \`${options.owner || "bdev-os"}\`\n- Alcance: \`${options.filePath}\``,
        ),
      ],
    };
  }

  const installCommand =
    pm === "pnpm"
      ? "pnpm install"
      : pm === "yarn"
        ? "yarn install"
        : "npm install";

  const runCommand =
    pm === "pnpm" ? "pnpm dev" : pm === "yarn" ? "yarn dev" : "npm run dev";

  const usageBlock =
    preset === "cli"
      ? `## Uso CLI\n\n\`\`\`bash\n${pm === "pnpm" ? "pnpm exec" : "npx"} ${options.projectName} --help\n\`\`\``
      : preset === "service"
        ? `## Ejecución del servicio\n\n\`\`\`bash\n${runCommand}\n\`\`\``
        : `## Uso rápido\n\n\`\`\`ts\nimport { init } from "${repoSlug}";\n\ninit();\n\`\`\``;

  return {
    target: options.target,
    filePath: options.filePath,
    projectName: options.projectName,
    tagline: "Documentación estructurada generada desde BDEV Repo Suite.",
    preset,
    packageManager: pm,
    updatedAt: new Date().toISOString(),
    sections: [
      createReadmeSection(
        "header",
        "Encabezado",
        `# ${options.projectName}\n\nDocumentación estructurada generada desde BDEV Repo Suite.`,
      ),
      createReadmeSection(
        "badges",
        "Badges",
        `![License](https://img.shields.io/badge/License-MIT-34d399?style=for-the-badge)\n![Status](https://img.shields.io/badge/Status-Active-22d3ee?style=for-the-badge)`,
      ),
      createReadmeSection(
        "overview",
        "Descripción",
        `## Descripción\n\nRepositorio \`${repoSlug}\` configurado con estándares de mantenimiento y automatización.`,
      ),
      createReadmeSection(
        "install",
        "Instalación",
        `## Instalación\n\n\`\`\`bash\n${installCommand}\n\`\`\``,
      ),
      createReadmeSection("usage", "Uso", usageBlock),
      createReadmeSection(
        "structure",
        "Estructura",
        `## Estructura\n\n\`\`\`text\n.\n├── src/\n├── package.json\n└── README.md\n\`\`\``,
      ),
      createReadmeSection(
        "governance",
        "Gobernanza",
        `## Contribución y licencia\n\nConsulta \`CONTRIBUTING.md\`, \`SECURITY.md\` y \`LICENSE\` antes de enviar cambios.`,
      ),
    ],
  };
}

/**
 * Serializes enabled README sections into a clean Markdown document.
 */
export function renderReadmeMarkdown(state: ReadmeDocumentState): string {
  const blocks = state.sections
    .filter((section) => section.enabled)
    .map((section) => section.content.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return `# ${state.projectName || "README"}\n`;
  }

  return `${blocks.join("\n\n")}\n`;
}
