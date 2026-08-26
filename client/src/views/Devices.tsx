import type { NetDevice } from '../types/dante';
import { LoadingRow } from '../components/Spinner';
import { ErrorBanner } from '../components/ErrorBanner';

interface Props {
  devices: NetDevice[] | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function fmt(val: unknown, suffix = ''): string {
  if (val == null || val === '') return '—';
  return String(val) + suffix;
}

function fmtHz(hz?: number): string {
  if (!hz) return '—';
  return `${(hz / 1000).toFixed(1)} kHz`;
}

function fmtLatency(us?: number): string {
  if (!us) return '—';
  return us >= 1000 ? `${(us / 1000).toFixed(1)} ms` : `${us} µs`;
}

function clockBadge(role?: string, preferred?: boolean) {
  if (!role) return <span style={{ color: 'var(--text-subtle)' }}>—</span>;
  const color = role === 'master' ? 'var(--ok)' : role === 'follower' ? 'var(--text-muted)' : 'var(--warning)';
  return (
    <span style={{ color }}>
      {role}{preferred ? ' ★' : ''}
    </span>
  );
}

export function Devices({ devices, loading, error, reload }: Props) {
  const count = devices?.length ?? 0;

  return (
    <>
      <div className="page-header">
        <h1>Devices</h1>
        {devices && (
          <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            {count} device{count !== 1 ? 's' : ''} on local network
          </span>
        )}
        <button className="sm" onClick={reload} style={{ marginLeft: 'auto' }}>
          Rescan
        </button>
      </div>

      <div className="page-body">
        <ErrorBanner error={error} />
        {loading && <LoadingRow label="Scanning local network…" />}

        {!loading && !error && count === 0 && (
          <div className="empty-state">
            <h3>No Dante devices found</h3>
            <p>Make sure devices are powered on and on the same network as this computer.</p>
            <br />
            <button className="primary" onClick={reload}>Scan again</button>
          </div>
        )}

        {count > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Device name</th>
                  <th>IP address</th>
                  <th>MAC</th>
                  <th>Model</th>
                  <th>Manufacturer</th>
                  <th>Sample rate</th>
                  <th>Latency</th>
                  <th>Clock role</th>
                  <th>SW version</th>
                  <th>FW version</th>
                  <th>TX / RX</th>
                </tr>
              </thead>
              <tbody>
                {devices!.map(d => (
                  <tr key={d.name}>
                    <td style={{ fontWeight: 600, color: 'var(--text)' }}>
                      {d.name}
                      {d.error && (
                        <span style={{ marginLeft: 8, color: 'var(--error)', fontSize: 11 }}>⚠ partial data</span>
                      )}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{fmt(d.ipv4)}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{fmt(d.mac_address)}</td>
                    <td>{fmt(d.model)}</td>
                    <td>{fmt(d.manufacturer)}</td>
                    <td>{fmtHz(d.sample_rate)}</td>
                    <td>{fmtLatency(d.latency)}</td>
                    <td>{clockBadge(d.clock_role, d.preferred_leader)}</td>
                    <td style={{ fontSize: 12 }}>{fmt(d.software_version)}</td>
                    <td style={{ fontSize: 12 }}>{fmt(d.firmware_version)}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      {Object.keys(d.channels.transmitters).length} /{' '}
                      {Object.keys(d.channels.receivers).length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
