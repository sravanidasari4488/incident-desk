export default function Badge({ kind, value, labels = {} }) {
  const label = labels[value] || value;

  return (
    <span className={`badge badge-${kind} badge-${kind}-${value}`}>
      {label}
    </span>
  );
}
