export type ThemeMode = "split" | "obsidian";
export type ProjectsView = "list" | "cards";
export type ProjectColor = "blue" | "emerald" | "indigo" | "amber";
export type ProjectIcon = "layers" | "zap" | "grid" | "book";
export type ProjectStatus = "Active" | "Review" | "Paused";

export type PanelId =
  | "quickOpen"
  | "projects"
  | "github"
  | "health"
  | "velocity"
  | "prs"
  | "activity"
  | "notes";

export interface PanelDef {
  id: PanelId;
  title: string;
  desc: string;
  span: string;
  tone: "blue" | "indigo" | "emerald" | "teal" | "cyan" | "amber" | "slate";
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
  progress?: number;
  tasks: Task[];
}

export interface ActiveWorkspace {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
}

export interface MeridianConfig {
  showOnStartup?: boolean;
  theme?: ThemeMode;
  hueBackground?: boolean;
  coloredCards?: boolean;
  showProjectIcons?: boolean;
  projectsView?: ProjectsView;
  githubUsername?: string;
}

export interface PersistedState {
  theme: ThemeMode;
  hueBg: boolean;
  coloredCards: boolean;
  showIcons: boolean;
  projectsView: ProjectsView;
  githubUsername: string;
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
    }
  | { type: "configUpdated"; config: MeridianConfig }
  | { type: "openNewProject" }
  | { type: "openAddPanel" }
  | { type: "resetLayout" }
  | { type: "projectPicked"; project: PickedProjectPayload };

export interface PrItem {
  id: string;
  title: string;
  repo: string;
  state: string;
  pill: string;
  meta: string;
}

export interface ActivityItem {
  text: string;
  repo: string;
  time: string;
}

export interface VelocityPoint {
  w: string;
  pts: number;
}

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionData {
  weeks: ContributionDay[][];
  total: number;
}
