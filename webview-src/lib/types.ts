export type ThemeMode = "split" | "obsidian" | "paper" | "forest" | "sunset";
export type ProjectsView = "list" | "cards";
export type ProjectColor = "blue" | "emerald" | "indigo" | "amber";
export type ProjectIcon = "layers" | "zap" | "grid" | "book";
export type ProjectStatus = "Active" | "Review" | "Paused";

export type PanelId = "quickOpen" | "projects" | "activity" | "notes" | "health";

export interface PanelDef {
  id: PanelId;
  title: string;
  desc: string;
  span: string;
  tone: "blue" | "indigo" | "emerald" | "teal" | "slate";
}

export interface PanelSize {
  span?: number;
  height?: number;
}

export interface Task {
  id: string;
  title: string;
  tag: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  path: string;
  branch: string;
  status: ProjectStatus;
  color: ProjectColor | string;
  icon: ProjectIcon | null;
  iconDataUrl: string | null;
  pinned?: boolean;
  opened?: boolean;
  lastOpened?: number;
  source?: "manual" | "discovered";
  tasks: Task[];
}

export interface ActiveWorkspace {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
}

export interface DiscoveredProject {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
  lastOpened: number;
}

export interface LocalCommit {
  repo: string;
  hash: string;
  message: string;
  timestamp: number;
  timeAgo: string;
}

export interface MeridianConfig {
  showOnStartup?: boolean;
  theme?: ThemeMode;
  hueBackground?: boolean;
  coloredCards?: boolean;
  showProjectIcons?: boolean;
  projectsView?: ProjectsView;
  scanFolders?: string[];
}

export interface PersistedState {
  theme: ThemeMode;
  hueBg: boolean;
  coloredCards: boolean;
  showIcons: boolean;
  projectsView: ProjectsView;
  showOnStartup: boolean;
  customizing: boolean;
  selectedProjectId: string | null;
  panels: PanelId[];
  panelSizes: Record<string, PanelSize>;
  notes: string;
  projects: Project[];
}

export interface PickedProjectPayload {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
}

export type HostMessage =
  | {
      type: "init";
      state: Partial<PersistedState> | null;
      config: MeridianConfig;
      activeWorkspace: ActiveWorkspace | null;
      discoveredProjects?: DiscoveredProject[];
      recentCommits?: LocalCommit[];
    }
  | {
      type: "discoveryUpdated";
      activeWorkspace: ActiveWorkspace | null;
      discoveredProjects?: DiscoveredProject[];
      recentCommits?: LocalCommit[];
    }
  | { type: "configUpdated"; config: MeridianConfig }
  | { type: "openNewProject" }
  | { type: "openAddPanel" }
  | { type: "resetLayout" }
  | { type: "projectPicked"; project: PickedProjectPayload };
