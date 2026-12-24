import type { CatalogItem, RepoContext } from "@/lib/types";

export function buildCatalog(ctx: RepoContext): CatalogItem[] {
  const isGH = ctx.provider === "github";
  const items: CatalogItem[] = [];

  items.push({
    id: "tree",
    group: "Inicio",
    path: "Árbol Completo",
    icon: "folder-tree",
    mdi: "file-tree-outline",
    kind: "tree",
    desc: "Estructura completa según plataforma y alcance",
  });

  items.push({
    id: "readme",
    group: "Gobernanza",
    path: "README.md",
    icon: "file-text",
    mdi: "file-document-outline",
    kind: "markdown",
    desc: "README principal del repositorio",
  });

  if (ctx.scope === "profile" || ctx.scope === "org") {
    items.push({
      id: "profile_readme",
      group: "Gobernanza",
      path: isGH ? ".github/profile/README.md" : "gitlab-profile/README.md",
      icon: "sparkles",
      mdi: "account-star-outline",
      kind: "profile_blocks",
      desc: "Portada de org/perfil por bloques",
      highlightOrg: true,
    });
  }

  items.push(
    {
      id: "changelog",
      group: "Gobernanza",
      path: "CHANGELOG.md",
      icon: "history",
      mdi: "history",
      kind: "changelog",
      desc: "Keep a Changelog visual",
    },
    {
      id: "license",
      group: "Gobernanza",
      path: "LICENSE",
      icon: "scale",
      mdi: "scale-balance",
      kind: "license",
      desc: "Licencia y copyright",
    },
    {
      id: "code_of_conduct",
      group: "Gobernanza",
      path: "CODE_OF_CONDUCT.md",
      icon: "handshake",
      mdi: "handshake-outline",
      kind: "markdown",
      desc: "Código de conducta",
    },
    {
      id: "security",
      group: "Gobernanza",
      path: "SECURITY.md",
      icon: "shield-alert",
      mdi: "shield-alert-outline",
      kind: "markdown",
      desc: "Política de seguridad",
    },
    {
      id: "contributing",
      group: "Gobernanza",
      path: "CONTRIBUTING.md",
      icon: "book-open",
      mdi: "book-open-page-variant-outline",
      kind: "markdown",
      desc: "Guía de contribución",
    },
    {
      id: "codeowners",
      group: "Gobernanza",
      path: isGH ? "CODEOWNERS" : ".gitlab/CODEOWNERS",
      icon: "users",
      mdi: "account-group-outline",
      kind: "codeowners",
      desc: "Propietarios y revisores",
    },
    {
      id: "gitignore",
      group: "Gobernanza",
      path: ".gitignore",
      icon: "eye-off",
      mdi: "eye-off-outline",
      kind: "gitignore",
      desc: "Stacks, OS, IDE y seguridad",
    },
  );

  items.push(
    {
      id: "workflow",
      group: "Automatización & Plantillas",
      path: isGH ? ".github/workflows/ci-pages.yml" : ".gitlab-ci.yml",
      icon: "workflow",
      mdi: "sitemap-outline",
      kind: "workflow",
      desc: "Pipeline CI/CD por bloques",
    },
    {
      id: "issue_form",
      group: "Automatización & Plantillas",
      path: isGH
        ? ".github/ISSUE_TEMPLATE/bug_report.yml"
        : ".gitlab/issue_templates/bug_report.md",
      icon: "list-checks",
      mdi: "format-list-checks",
      kind: "issue_form",
      desc: "Issue Form con bloques de 1 clic",
    },
    {
      id: "pr_template",
      group: "Automatización & Plantillas",
      path: isGH
        ? ".github/pull_request_template.md"
        : ".gitlab/merge_request_templates/default.md",
      icon: "git-pull-request",
      mdi: "source-pull",
      kind: "markdown",
      desc: "Plantilla PR / MR",
    },
    {
      id: "funding",
      group: "Automatización & Plantillas",
      path: "FUNDING.yml",
      icon: "heart",
      mdi: "heart-outline",
      kind: "funding",
      desc: "Patrocinios",
    },
    {
      id: "dependabot",
      group: "Automatización & Plantillas",
      path: ".github/dependabot.yml",
      icon: "refresh-cw",
      mdi: "refresh",
      kind: "dependabot",
      desc: "Actualización de dependencias",
    },
  );

  if (ctx.tech === "node" || ctx.hasPackageJson) {
    items.push({
      id: "package_json",
      group: "Proyecto & Git",
      path: "package.json",
      icon: "package",
      mdi: "package-variant-closed",
      kind: "package_json",
      desc: "Visor y gestor pnpm / npm / yarn",
    });
  }
  if (ctx.tech === "php" || ctx.hasComposerJson) {
    items.push({
      id: "composer_json",
      group: "Proyecto & Git",
      path: "composer.json",
      icon: "package",
      mdi: "package-variant-closed",
      kind: "composer_json",
      desc: "Gestor de dependencias PHP (Composer)",
    });
  }
  if (ctx.tech === "python" || ctx.hasPyproject) {
    items.push({
      id: "pyproject",
      group: "Proyecto & Git",
      path: "pyproject.toml",
      icon: "file-cog",
      mdi: "language-python",
      kind: "pyproject",
      desc: "Configuración Python (pip/uv/poetry)",
    });
  }
  if (ctx.tech === "go" || ctx.hasGoMod) {
    items.push({
      id: "go_mod",
      group: "Proyecto & Git",
      path: "go.mod",
      icon: "file-cog",
      mdi: "language-go",
      kind: "package_json",
      desc: "Módulo Go",
    });
  }
  if (ctx.tech === "rust" || ctx.hasCargoToml) {
    items.push({
      id: "cargo_toml",
      group: "Proyecto & Git",
      path: "Cargo.toml",
      icon: "file-cog",
      mdi: "language-rust",
      kind: "package_json",
      desc: "Crate Rust",
    });
  }

  if (ctx.scope === "repo") {
    items.push(
      {
        id: "remotes",
        group: "Proyecto & Git",
        path: "Remotos Git",
        icon: "radio",
        mdi: "access-point",
        kind: "remotes",
        desc: "origin, gitlab, upstream",
      },
      {
        id: "git_status",
        group: "Proyecto & Git",
        path: "Estado Git & Push",
        icon: "git-commit-horizontal",
        mdi: "source-commit-horizontal",
        kind: "git_status",
        desc: "Staging, commits sin push y convenciones",
      },
    );
  }

  items.push(
    {
      id: "badges",
      group: "Utilidades Dev",
      path: "Generador Badges",
      icon: "award",
      mdi: "medal-outline",
      kind: "badges",
      desc: "Shields.io",
    },
    {
      id: "gh_cli",
      group: "Utilidades Dev",
      path: "Generador gh CLI",
      icon: "terminal",
      mdi: "console",
      kind: "gh_cli",
      desc: "gh repo edit",
    },
    {
      id: "settings",
      group: "Utilidades Dev",
      path: "Configuraciones",
      icon: "settings",
      mdi: "cog-outline",
      kind: "settings",
      desc: "Defaults, SQLite/Turso y plantillas",
    },
  );

  return items;
}

export function groupCatalog(items: CatalogItem[]) {
  const map = new Map<string, CatalogItem[]>();
  for (const it of items) {
    if (!map.has(it.group)) map.set(it.group, []);
    map.get(it.group)!.push(it);
  }
  return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
}
