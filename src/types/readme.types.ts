export type ReadmeSectionKind =
  | "header"
  | "badges"
  | "overview"
  | "features"
  | "install"
  | "usage"
  | "structure"
  | "governance"
  | "custom";

export type ReadmePresetKey = "library" | "cli" | "service" | "org_profile";

export interface ReadmeSection {
  id: string;
  kind: ReadmeSectionKind;
  title: string;
  content: string;
  enabled: boolean;
}

export interface ReadmeDocumentState {
  target: "repo" | "profile";
  filePath: string;
  projectName: string;
  tagline: string;
  preset: ReadmePresetKey;
  packageManager: "pnpm" | "npm" | "yarn";
  sections: ReadmeSection[];
  updatedAt: string;
}

export interface ReadmeApiResponse {
  exists: boolean;
  filePath: string;
  content: string;
}
