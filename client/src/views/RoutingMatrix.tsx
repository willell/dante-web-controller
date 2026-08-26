import { useState, useCallback, useMemo } from 'react';
import type { NetDevice, NetChannel, NetSubscriptionStatus } from '../types/dante';
import { subscribe, unsubscribe } from '../api/dante';
import { ErrorBanner } from '../components/ErrorBanner';

interface Props {
  devices: NetDevice[];
  reload: () => void;
  focusDevice?: string;
}

interface TxCol { device: NetDevice; channelKey: string; channel: NetChannel }

type RxEntry =
  | { kind: 'group'; device: NetDevice }
  | { kind: 'channel'; device: NetDevice; channelKey: string; channel: NetChannel }

function subStateClass(state?: string) {
  if (!state || state === 'none') return 'empty';
  if (state === 'connected') return 'connected';
  if (state === 'in_progress') return 'in-progress';
  return 'error';
}

const Dot = ({ color }: { color: string }) => (
  <svg viewBox="0 0 12 12" width="10" height="10">
    <circle cx="6" cy="6" r="4.5" fill={color} />
  </svg>
);

const Spinner = () => (
  <svg viewBox="0 0 12 12" width="10" height="10" style={{ animation: 'spin 0.7s linear infinite' }}>
    <circle cx="6" cy="6" r="5" stroke="var(--primary)" strokeWidth="2"
      strokeDasharray="12 8" strokeLinecap="round" fill="none" />
  </svg>
);

export function RoutingMatrix({ devices, reload, focusDevice }: Props) {
  const [txFilter, setTxFilter] = useState('');
  const [rxFilter, setRxFilter] = useState(focusDevice ?? '');
  const [collapsedRx, setCollapsedRx] = useState<Set<string>>(new Set());
  const [collapsedTx, setCollapsedTx] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const toggleRx = (name: string) => setCollapsedRx(p => {
    const s = new Set(p); s.has(name) ? s.delete(name) : s.add(name); return s;
  });
  const toggleTx = (name: string) => setCollapsedTx(p => {
    const s = new Set(p); s.has(name) ? s.delete(name) : s.add(name); return s;
  });

  const txDevices = useMemo(() =>
    devices.filter(d => !txFilter || d.name.toLowerCase().includes(txFilter.toLowerCase())),
    [devices, txFilter]);

  const rxDevices = useMemo(() =>
    devices.filter(d => !rxFilter || d.name.toLowerCase().includes(rxFilter.toLowerCase())),
    [devices, rxFilter]);

  const txCols: TxCol[] = useMemo(() =>
    txDevices.flatMap(d =>
      collapsedTx.has(d.name) ? [] :
        Object.entries(d.channels.transmitters).map(([k, ch]) => ({ device: d, channelKey: k, channel: ch }))
    ),
    [txDevices, collapsedTx]);

  const rxEntries: RxEntry[] = useMemo(() =>
    rxDevices.flatMap(d => [
      { kind: 'group' as const, device: d },
      ...(collapsedRx.has(d.name) ? [] :
        Object.entries(d.channels.receivers).map(([k, ch]) => ({
          kind: 'channel' as const, device: d, channelKey: k, channel: ch,
        }))
      ),
    ]),
    [rxDevices, collapsedRx]);

  const subLookup = useMemo(() => {
    const map = new Map<string, { txDevice: string; txChannel: string; status: NetSubscriptionStatus | null }>();
    devices.forEach(d => {
      d.subscriptions.forEach(s => {
        if (s.tx_device && s.tx_channel)
          map.set(`${s.rx_device}|${s.rx_channel}`, { txDevice: s.tx_device, txChannel: s.tx_channel, status: s.status });
      });
    });
    return map;
  }, [devices]);

  const pKey = (rxDev: string, rxNum: number, txDev: string, txCh: string) =>
    `${rxDev}|${rxNum}|${txDev}|${txCh}`;

  const txDevSpan = (d: NetDevice) =>
    collapsedTx.has(d.name) ? 1 : txCols.filter(c => c.device.name === d.name).length || 1;

  const handleCell = useCallback(async (
    rxDevice: NetDevice, rxChannel: NetChannel,
    txDevice: NetDevice, txChannel: NetChannel,
  ) => {
    const existing = subLookup.get(`${rxDevice.name}|${rxChannel.name}`);
    const isConnected = existing?.txDevice === txDevice.name && existing?.txChannel === txChannel.name;
    const k = pKey(rxDevice.name, rxChannel.number, txDevice.name, txChannel.name);
    setPending(p => new Set(p).add(k));
    setError(null);
    try {
      if (isConnected) await unsubscribe(rxDevice.name, rxChannel.number);
      else await subscribe(rxDevice.name, rxChannel.number, txDevice.name, txChannel.name);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(p => { const s = new Set(p); s.delete(k); return s; });
    }
  }, [subLookup, reload]);

  if (devices.length === 0) {
    return <div className="empty-state"><h3>No devices</h3><p>No Dante devices discovered. Try rescanning.</p></div>;
  }

  const rxChCount = rxEntries.filter(e => e.kind === 'channel').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div className="filter-bar">
        <div>
          <label>Filter sources (TX columns)</label>
          <input placeholder="Device name…" value={txFilter} onChange={e => setTxFilter(e.target.value)} />
        </div>
        <div>
          <label>Filter destinations (RX rows)</label>
          <input placeholder="Device name…" value={rxFilter} onChange={e => setRxFilter(e.target.value)} />
        </div>
        <div style={{ alignSelf: 'flex-end' }}>
          <button className="sm" onClick={reload}>Refresh</button>
        </div>
      </div>

      <div className="matrix-legend">
        <span>{rxChCount} RX inputs × {txCols.length} TX outputs</span>
        <span style={{ color: 'var(--ok)' }}>● Connected</span>
        <span style={{ color: 'var(--error)' }}>● Error</span>
        <span style={{ marginLeft: 'auto', color: 'var(--text-subtle)' }}>
          Click cell to route · click ● to unsubscribe
        </span>
      </div>

      {rxChCount === 0 || txDevices.length === 0 ? (
        <div className="empty-state" style={{ padding: '32px 0' }}>
          <p>No channels match the current filter.</p>
        </div>
      ) : (
        <div className="matrix-wrap">
          <table className="matrix-table">
            <thead>
              {/* Row 1: corner (rowSpan=2) + TX device headers */}
              <tr>
                <th className="matrix-corner" rowSpan={2}>
                  <div className="matrix-corner-axis matrix-corner-top">Sources →</div>
                  <div className="matrix-corner-axis matrix-corner-bottom">↓ Destinations</div>
                </th>
                {txDevices.map(d => (
                  <th
                    key={`hd-${d.name}`}
                    colSpan={txDevSpan(d)}
                    className="matrix-tx-device-header group-start"
                    title={d.name}
                  >
                    <div className="matrix-device-header-inner">
                      <button className="matrix-collapse-btn" onClick={() => toggleTx(d.name)}
                        title={collapsedTx.has(d.name) ? 'Expand' : 'Collapse'}>
                        {collapsedTx.has(d.name) ? '▶' : '▼'}
                      </button>
                      <span className="matrix-device-name">{d.name}</span>
                    </div>
                  </th>
                ))}
              </tr>

              {/* Row 2: TX channel name headers */}
              <tr>
                {txDevices.map(d => {
                  if (collapsedTx.has(d.name)) {
                    return (
                      <th key={`hc-collapsed-${d.name}`}
                        className="matrix-tx-channel-header group-start"
                        style={{ color: 'var(--text-subtle)', fontStyle: 'italic' }}>
                        {txCols.filter(c => c.device.name === d.name).length === 0
                          ? Object.keys(d.channels.transmitters).length
                          : txDevSpan(d)} ch
                      </th>
                    );
                  }
                  return txCols
                    .filter(c => c.device.name === d.name)
                    .map((col, i) => {
                      const lbl = col.channel.friendly_name ?? col.channel.name;
                      return (
                        <th
                          key={`hc-${d.name}-${col.channelKey}`}
                          className={`matrix-tx-channel-header${i === 0 ? ' group-start' : ''}`}
                          title={`${d.name} · ${lbl}`}
                        >
                          {lbl.length > 10 ? lbl.slice(0, 9) + '…' : lbl}
                        </th>
                      );
                    });
                })}
              </tr>
            </thead>

            <tbody>
              {rxEntries.map(entry => {
                /* ── Device group header row ── */
                if (entry.kind === 'group') {
                  const isCollapsed = collapsedRx.has(entry.device.name);
                  const chCount = Object.keys(entry.device.channels.receivers).length;
                  return (
                    <tr key={`grp-${entry.device.name}`} className="matrix-rx-group-row">
                      <td className="matrix-rx-group-cell">
                        <div className="matrix-device-header-inner">
                          <button className="matrix-collapse-btn" onClick={() => toggleRx(entry.device.name)}>
                            {isCollapsed ? '▶' : '▼'}
                          </button>
                          <span className="matrix-rx-group-name">{entry.device.name}</span>
                          <span className="matrix-rx-group-count">{chCount} ch</span>
                        </div>
                      </td>
                      {txDevices.map(d => (
                        <td
                          key={`grp-filler-${entry.device.name}-${d.name}`}
                          colSpan={txDevSpan(d)}
                          className="matrix-rx-group-filler group-start"
                        />
                      ))}
                    </tr>
                  );
                }

                /* ── Channel row ── */
                const { device, channelKey, channel } = entry;
                const activeSub = subLookup.get(`${device.name}|${channel.name}`);
                const rxLabel = channel.friendly_name ?? channel.name;

                return (
                  <tr key={`ch-${device.name}-${channelKey}`} className="matrix-channel-row">
                    <td className="matrix-rx-channel-label" title={rxLabel}>{rxLabel}</td>

                    {txDevices.flatMap(txDev => {
                      if (collapsedTx.has(txDev.name)) {
                        return [(
                          <td key={`cell-collapsed-${device.name}-${channelKey}-${txDev.name}`}
                            className="matrix-cell-wrap group-start">
                            <div className="matrix-cell empty" style={{ opacity: 0.15, cursor: 'default' }} />
                          </td>
                        )];
                      }
                      return txCols
                        .filter(c => c.device.name === txDev.name)
                        .map((col, ci) => {
                          const isConn =
                            activeSub?.txDevice === col.device.name &&
                            activeSub?.txChannel === col.channel.name;
                          const k = pKey(device.name, channel.number, col.device.name, col.channel.name);
                          const isLoading = pending.has(k);
                          const status = isConn ? activeSub?.status : undefined;
                          const stateClass = subStateClass(status?.state ?? 'connected');
                          const cls = isLoading ? 'loading' : isConn ? stateClass : 'empty';
                          const txLabel = col.channel.friendly_name ?? col.channel.name;
                          const dotColor = status?.state === 'connected' || !status?.state
                            ? 'var(--ok)' : 'var(--error)';

                          return (
                            <td
                              key={`cell-${device.name}-${channelKey}-${col.device.name}-${col.channelKey}`}
                              className={`matrix-cell-wrap${ci === 0 ? ' group-start' : ''}`}
                            >
                              <div
                                className={`matrix-cell ${cls}`}
                                onClick={() => !isLoading && handleCell(device, channel, col.device, col.channel)}
                                title={
                                  isConn
                                    ? `${rxLabel} ← ${col.device.name} · ${txLabel}${status?.label ? `\nStatus: ${status.label}` : ''}\nClick to unsubscribe`
                                    : activeSub
                                    ? `${rxLabel} is currently routed from ${activeSub.txDevice} · ${activeSub.txChannel}\nClick here to reroute`
                                    : `Route: ${rxLabel} ← ${col.device.name} · ${txLabel}`
                                }
                              >
                                {isLoading ? <Spinner /> :
                                  isConn ? <Dot color={dotColor} /> :
                                  null}
                              </div>
                            </td>
                          );
                        });
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
