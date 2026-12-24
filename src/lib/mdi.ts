// src/lib/mdi.ts
import {
  mdiFileTree,
  mdiFileDocumentOutline,
  mdiAccountCircleOutline,
  mdiHistory,
  mdiScaleBalance,
  mdiHandshakeOutline,
  mdiShieldAlertOutline,
  mdiBookOpenPageVariantOutline,
  mdiAccountMultipleOutline,
  mdiEyeOffOutline,
  mdiSourceBranch,
  mdiClipboardListOutline,
  mdiSourcePull,
  mdiHeartOutline,
  mdiAutorenew,
  mdiPackageVariant,
  mdiLanguagePhp,
  mdiLanguagePython,
  mdiLanguageGo,
  mdiLanguageRust,
  mdiSourceBranchPlus,
  mdiGit,
  mdiTrophyAward,
  mdiConsoleLine,
  mdiCogOutline,
} from "@mdi/js";

export const MDI_ICONS: Record<string, string> = {
  tree: mdiFileTree,
  markdown: mdiFileDocumentOutline,
  profile_blocks: mdiAccountCircleOutline,
  changelog: mdiHistory,
  license: mdiScaleBalance,
  code_of_conduct: mdiHandshakeOutline,
  security: mdiShieldAlertOutline,
  contributing: mdiBookOpenPageVariantOutline,
  codeowners: mdiAccountMultipleOutline,
  gitignore: mdiEyeOffOutline,
  workflow: mdiSourceBranch,
  issue_form: mdiClipboardListOutline,
  pr_template: mdiSourcePull,
  funding: mdiHeartOutline,
  dependabot: mdiAutorenew,
  package_json: mdiPackageVariant,
  composer_json: mdiLanguagePhp,
  pyproject: mdiLanguagePython,
  go_mod: mdiLanguageGo,
  cargo_toml: mdiLanguageRust,
  remotes: mdiSourceBranchPlus,
  git_status: mdiGit,
  badges: mdiTrophyAward,
  gh_cli: mdiConsoleLine,
  settings: mdiCogOutline,
};

/**
 * Convierte un nombre lógico de icono (o su id de catálogo) en un path MDI.
 * Si no hay match, devuelve el icono por defecto (file-tree).
 */
export function resolveMdiPath(idOrKind: string): string {
  return MDI_ICONS[idOrKind] ?? mdiFileTree;
}
