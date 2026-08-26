import type { NetDevice } from '../types/dante';
import { LoadingRow } from '../components/Spinner';
import { ErrorBanner } from '../components/ErrorBanner';

interface Props {
  devices: NetDevice[] | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  onSelectDevice: (name: string) => void;
}

export function Dashboard({ devices, loading, error, reload, onSelectDevice }: Props) {
  const txTotal = devices?.reduce((n, d) => n + Object.keys(d.channels.transmitters).length, 0) ?? 0;
  const rxTotal = devices?.reduce((n, d) => n + Object.keys(d.channels.receivers).length, 0) ?? 0;

  return (
    <>
      <div className="page-header">
        <h1>Devices</h1>
        {devices && (
          <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            {devices.length} device{devices.length !== 1 ? 's' : ''} · {txTotal} TX · {rxTotal} RX
          </span>
        )}
        <button className="sm" onClick={reload} style={{ marginLeft: 'auto' }}>
          Rescan network
        </button>
      </div>

      <div className="page-body">
        <ErrorBanner error={error} />
        {loading && <LoadingRow label="Scanning local network…" />}

        {!loading && !error && (devices?.length ?? 0) === 0 && (
          <div className="empty-state">
            <h3>No Dante devices found</h3>
            <p>
              Make sure your Dante devices are powered on and connected to the same network
              as this computer. Only devices running Dante firmware 4.0+ are supported.
            </p>
            <br />
            <button className="primary" onClick={reload}>Scan again</button>
          </div>
        )}

        {!loading && (devices?.length ?? 0) > 0 && (
          <div className="card-grid">
            {devices!.map(d => (
              <DeviceCard key={d.name} device={d} onClick={() => onSelectDevice(d.name)} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function DeviceCard({ device: d, onClick }: { device: NetDevice; onClick: () => void }) {
  const txCount = Object.keys(d.channels.transmitters).length;
  const rxCount = Object.keys(d.channels.receivers).length;
  const activeSubs = d.subscriptions.filter(s => s.status?.state === 'connected').length;
  const errorSubs = d.subscriptions.filter(
    s => s.tx_device && s.status?.state && !['connected', 'none'].includes(s.status.state),
  );

  return (
    <div className="domain-card" onClick={onClick} style={{ cursor: 'pointer' }}>
      <div className="domain-card-title">{d.name}</div>

      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 12 }}>
        <span>📤 {txCount} TX</span>
        <span>📥 {rxCount} RX</span>
        {activeSubs > 0 && <span style={{ color: 'var(--ok)' }}>● {activeSubs} active</span>}
        {errorSubs.length > 0 && <span style={{ color: 'var(--error)' }}>⚠ {errorSubs.length} error</span>}
      </div>

      <div style={{ fontSize: 11, color: 'var(--text-subtle)', fontFamily: 'monospace' }}>
        {d.ipv4 ?? '—'}
        {d.sample_rate ? ` · ${(d.sample_rate / 1000).toFixed(1)} kHz` : ''}
        {d.model ? ` · ${d.model}` : ''}
      </div>

      {errorSubs.length > 0 && (
        <div
          style={{ marginTop: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 6 }}
          onClick={e => e.stopPropagation()}
        >
          {errorSubs.map((s, i) => (
            <div key={i} style={{ fontSize: 11, color: 'var(--error)', lineHeight: 1.7 }}>
              {s.rx_channel} ← {s.tx_device} · {s.tx_channel}
              <span style={{ color: 'var(--text-subtle)', marginLeft: 4 }}>
                ({s.status?.label ?? 'no status'})
              </span>
            </div>
          ))}
        </div>
      )}

      {d.error && (
        <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 4 }}>Channel data unavailable</div>
      )}
    </div>
  );
}
