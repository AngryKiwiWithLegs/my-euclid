/** Window toolbar: every view puts its title, back button and actions here, as Mac apps do. */
import { t } from "@/lib/i18n";
import { ChevronLeft } from "lucide-react";

export function Toolbar({
  title,
  subtitle,
  onBack,
  backLabel = t("Back"),
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="toolbar">
      {onBack && (
        <button
          className="icon-button"
          onClick={onBack}
          title={backLabel}
          aria-label={backLabel}
        >
          <ChevronLeft size={19} />
        </button>
      )}
      <div className="toolbar-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
