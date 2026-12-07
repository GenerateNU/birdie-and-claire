/** A tab's label, as wide as its bold active form, so switching tabs doesn't shift the row. */
export function TabLabel({ label }: { label: string }) {
  return (
    <span className="grid">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 text-label-l-strong">
        {label}
      </span>
      <span className="col-start-1 row-start-1">{label}</span>
    </span>
  );
}
