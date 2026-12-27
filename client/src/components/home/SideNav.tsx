/** Source list on the left of the window. AI services are in the Settings window on the Mac, so only the browser preview lists them here. */
import {
  ChartNoAxesColumn,
  House,
  LibraryBig,
  ScanText,
  Sparkles,
  SquarePen,
  Target,
} from "lucide-react";
import { isDesktop } from "@/lib/api";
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
    ...(isDesktop
      ? []
      : [
          {
            title: "Settings",
            items: [{ id: "ai" as const, icon: Sparkles }],
          },
        ]),
  ];

export function SideNav({
  active,
  userName,
  reviewCount,
  onChange,
  onEditProfile,
}: {
  active: View;
  userName: string;
  reviewCount: number;
  onChange: (view: View) => void;
  onEditProfile: () => void;
}) {
  return (
    <aside className="sidebar">
      <nav aria-label="Main navigation" className="primary-nav">
        {groups.map(group => (
          <div key={group.title ?? "home"}>
            {group.title && <h2>{group.title}</h2>}
            {group.items.map(({ id, icon: Icon }) => (
              <button
                key={id}
                className={`nav-item ${active === id ? "is-active" : ""}`}
                aria-current={active === id ? "page" : undefined}
                onClick={() => onChange(id)}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{viewLabels[id]}</span>
                {id === "review" && reviewCount > 0 && (
                  <span className="badge">{reviewCount}</span>
                )}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <button
        className="nav-item"
        onClick={onEditProfile}
        title="Edit local user"
      >
        <span className="avatar">{userName.slice(0, 1)}</span>
        <span>{userName}</span>
      </button>
    </aside>
  );
}
