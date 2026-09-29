/** Left navigation: English view identifiers carry the logic, and display copy is centralized in the navItems mapping. */
import {
  Archive,
  BookOpenCheck,
  BrainCircuit,
  FileSearch,
  LibraryBig,
  Settings2,
  Target,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import type { View } from "@/lib/views";

const navItems: { id: View; label: string; icon: typeof Archive }[] = [
  { id: "dashboard", label: "Workbench", icon: Archive },
  { id: "library", label: "Question bank", icon: LibraryBig },
  { id: "review", label: "Review workbench", icon: FileSearch },
  { id: "training", label: "Training sessions", icon: Target },
  { id: "evidence", label: "Error evidence", icon: BookOpenCheck },
  { id: "reports", label: "Reports & trajectory", icon: BrainCircuit },
  { id: "ai", label: "AI services", icon: Settings2 },
];

export function SideNav({
  active,
  onChange,
}: {
  active: View;
  onChange: (view: View) => void;
}) {
  return (
    <aside className="sidebar">
      <div className="brand-lockup">
        <BrandMark className="brand-mark" />
        <div>
          <p className="brand-kicker">PERSONAL MATH ARCHIVE</p>
          <h1>My Euclid</h1>
        </div>
      </div>
      <nav aria-label="Main navigation" className="primary-nav">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item ${active === id ? "is-active" : ""}`}
            onClick={() => onChange(id)}
          >
            <Icon size={18} strokeWidth={1.7} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-foot">
        <div className="local-status">
          <span /> Local archive mode
        </div>
        <p>
          Documents, answers and reports are saved on this Mac by default. AI
          requests happen only when you start them one by one, or after you
          explicitly turn on automatic review.
        </p>
      </div>
    </aside>
  );
}
