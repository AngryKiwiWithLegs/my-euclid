/** Shared home widgets: section titles and metric cells. */
export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-heading">
      <h3>{title}</h3>
      {action}
    </div>
  );
}

export function Metric({
  number,
  label,
  note,
}: {
  number: string;
  label: string;
  note: string;
}) {
  return (
    <div className="metric" title={note}>
      <strong>{number}</strong>
      <span>{label}</span>
    </div>
  );
}
