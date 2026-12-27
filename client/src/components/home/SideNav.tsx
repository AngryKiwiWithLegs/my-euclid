/** Source list on the left of the window. Settings and the local user sit at the bottom. */
import { t } from "@/lib/i18n";
import {
  ChartNoAxesColumn,
  House,
  LibraryBig,
  ScanText,
  Settings,
  SquarePen,
  Target,
} from "lucide-react";
import { viewLabels, type View } from "@/lib/views";

const groups: { title?: string; items: { id: View; icon: typeof House }[] }[] =
  [
    { items: [{ id: "dashboard", icon: House }] },
    {
      title: "Practice",
      items: [
        { id: "training", icon: SquarePen },
        { id: "library", icon: LibraryBig },
      ],
    },
    {
      title: "Results",
      items: [
        { id: "evidence", icon: Target },
        { id: "reports", icon: ChartNoAxesColumn },
      ],
    },
    {
      title: "Documents",
      items: [{ id: "review", icon: ScanText }],
    },
  ];

export function SideNav({
  active,
  userName,
  reviewCount,
  onChange,
  onEditProfile,
  onOpenSettings,
}: {
  active: View;
  userName: string;
  reviewCount: number;
  onChange: (view: View) => void;
  onEditProfile: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <aside className="sidebar">
      <nav aria-label={t("Main navigation")} className="primary-nav">
        {groups.map(group => (
          <div key={group.title ?? "home"}>
            {group.title && <h2>{t(group.title)}</h2>}
            {group.items.map(({ id, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item ${active === id ? "is-active" : ""}`}
                aria-current={active === id ? "page" : undefined}
                onClick={() => onChange(id)}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{t(viewLabels[id])}</span>
                {id === "review" && reviewCount > 0 && (
                  <span className="badge">{reviewCount}</span>
                )}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <button
        className={`nav-item ${active === "ai" ? "is-active" : ""}`}
        onClick={onOpenSettings}
      >
        <Settings size={16} strokeWidth={1.8} />
        <span>{t("Settings")}</span>
      </button>
      <button
        className="nav-item"
        onClick={onEditProfile}
        title={t("Edit local user")}
      >
        <span className="avatar">{userName.slice(0, 1)}</span>
        <span>{userName}</span>
      </button>
    </aside>
  );
}
