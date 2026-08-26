import type { NetDevice } from '../types/dante';
import { LoadingRow } from '../components/Spinner';
import { ErrorBanner } from '../components/ErrorBanner';

interface Props {
  devices: NetDevice[] | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function ClockBadge({ role }: { role?: string }) {
  if (!role) return <span className="badge unknown">unknown</span>;
  if (role === 'master') return <span className="badge ok">● Master</span>;
  if (role === 'follower') return <span className="badge unknown">Follower</span>;
  return <span className="badge warning">{role}</span>;
}

export function Clocking({ devices, loading, error, reload }: Props) {
  const master = devices?.find(d => d.clock_role === 'master');

  return (
    <>
      <div className="page-header">
        <h1>Clocking</h1>
        <button className="sm" onClick={reload} style={{ marginLeft: 'auto' }}>Refresh</button>
      </div>

      <div className="page-body">
        <ErrorBanner error={error} />
        {loading && <LoadingRow label="Loading device clock info…" />}

        {!loading && (devices?.length ?? 0) === 0 && !error && (
          <div className="empty-state">
            <h3>No devices</h3>
            <p>No Dante devices found on the local network.</p>
          </div>
        )}

        {!loading && (devices?.length ?? 0) > 0 && (
          <>
            {master && (
              <div style={{ marginBottom: 24 }}>
                <div className="section-header"><h2>Clock Master</h2></div>
                <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontSize: 28 }}>★</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{master.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {master.ipv4 ?? ''}
                      {master.sample_rate ? ` · ${(master.sample_rate / 1000).toFixed(1)} kHz` : ''}
                      {master.preferred_leader ? ' · Preferred leader' : ''}
                    </div>
                  </div>
                  <span className="badge ok" style={{ marginLeft: 'auto' }}>Master</span>
                </div>
              </div>
            )}

            <div className="section-header" style={{ marginBottom: 12 }}><h2>All Devices</h2></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>IP</th>
                    <th>Clock role</th>
                    <th>Preferred leader</th>
                    <th>Sample rate</th>
                  </tr>
                </thead>
                <tbody>
                  {devices!.map(d => (
                    <tr key={d.name}>
                      <td style={{ fontWeight: 600 }}>{d.name}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>{d.ipv4 ?? '—'}</td>
                      <td><ClockBadge role={d.clock_role} /></td>
                      <td style={{ color: d.preferred_leader ? 'var(--ok)' : 'var(--text-subtle)' }}>
                        {d.preferred_leader == null ? '—' : d.preferred_leader ? 'Yes' : 'No'}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {d.sample_rate ? `${(d.sample_rate / 1000).toFixed(1)} kHz` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!master && (
              <div className="notice" style={{ marginTop: 16 }}>
                No clock master detected. Devices may still be negotiating, or clock role data is not available for these devices.
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
