/** Shared types for views and notifications: English identifiers carry the logic, and display copy appears only in the mapping tables. */

export type View =
  | "dashboard"
  | "library"
  | "review"
  | "training"
  | "evidence"
  | "reports"
  | "ai";

export const viewLabels: Record<View, string> = {
  dashboard: "Workbench",
  library: "Question bank",
  review: "Review workbench",
  training: "Training sessions",
  evidence: "Error evidence",
  reports: "Reports & trajectory",
  ai: "AI services",
};

export const isView = (value: string | null): value is View =>
  value !== null && value in viewLabels;

export type ImportKind = "source" | "paper" | "answer" | null;

export type Notify = (message: string, duration?: number) => void;
