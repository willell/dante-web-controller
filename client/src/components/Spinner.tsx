export function Spinner({ sm }: { sm?: boolean }) {
  return <span className={`spinner${sm ? ' sm' : ''}`} />;
}

export function LoadingRow({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-row">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}
