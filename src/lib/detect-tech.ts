// src/lib/detect-tech.ts
import type { Tech } from "@/lib/types";

export interface TechDetection {
  tech: Tech;
  hasPackageJson: boolean;
  hasComposerJson: boolean;
  hasPyproject: boolean;
  hasGoMod: boolean;
  hasCargoToml: boolean;
}

const EMPTY: TechDetection = {
  tech: "unknown",
  hasPackageJson: false,
  hasComposerJson: false,
  hasPyproject: false,
  hasGoMod: false,
  hasCargoToml: false,
};

/**
 * Detecta el stack a partir de una lista de archivos (rutas relativas o nombres).
 * Si el endpoint /api/repo/detect no devuelve `files`, puedes pasar una lista
 * construida desde el filesystem local o desde un endpoint adicional.
 */
export function detectTech(files: string[] = []): TechDetection {
  const has = (name: string) =>
    files.some((f) => f === name || f.endsWith(`/${name}`));

  const hasPackageJson = has("package.json");
  const hasComposerJson = has("composer.json");
  const hasPyproject = has("pyproject.toml") || has("requirements.txt");
  const hasGoMod = has("go.mod");
  const hasCargoToml = has("Cargo.toml");

  let tech: Tech = "unknown";
  if (hasPackageJson) tech = "node";
  else if (hasComposerJson) tech = "php";
  else if (hasPyproject) tech = "python";
  else if (hasGoMod) tech = "go";
  else if (hasCargoToml) tech = "rust";

  return {
    tech,
    hasPackageJson,
    hasComposerJson,
    hasPyproject,
    hasGoMod,
    hasCargoToml,
  };
}

export function mergeTechIntoContext(
  base: Omit<TechDetection, "tech"> & { tech?: Tech },
  files: string[],
): TechDetection {
  const detected = detectTech(files);
  return {
    ...EMPTY,
    ...base,
    ...detected,
    // Si el backend ya manda tech explícito, respétalo
    tech: base.tech && base.tech !== "unknown" ? base.tech : detected.tech,
  };
}
