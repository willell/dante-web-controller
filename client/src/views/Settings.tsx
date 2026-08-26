export function Settings() {
  return (
    <>
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="page-body">
        <div style={{ maxWidth: 560 }}>
          <h2 style={{ marginBottom: 16 }}>About</h2>

          <div className="card" style={{ marginBottom: 24 }}>
            <table className="kv-table" style={{ width: '100%' }}>
              <tbody>
                <tr>
                  <td>Backend</td>
                  <td>FastAPI + uvicorn (Python)</td>
                </tr>
                <tr>
                  <td>Discovery</td>
                  <td>mDNS · <code>_netaudio-arc._udp.local.</code></td>
                </tr>
                <tr>
                  <td>Control protocol</td>
                  <td>ARC over UDP 4440</td>
                </tr>
                <tr>
                  <td>netaudio</td>
                  <td>v0.2.4</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 style={{ marginBottom: 16 }}>Network</h2>

          <div className="card" style={{ marginBottom: 24 }}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Dante devices are discovered automatically via mDNS (Bonjour/Zeroconf) on the local network.
              No configuration is required — just ensure this computer and your Dante devices are on the
              same subnet, and that UDP port 4440 is reachable.
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, marginTop: 12 }}>
              Discovery results are cached for 30 seconds. Use the <strong>Rescan</strong> button on
              the Dashboard or Matrix page to force an immediate refresh.
            </p>
          </div>

          <h2 style={{ marginBottom: 16 }}>Troubleshooting</h2>

          <div className="card">
            <table className="kv-table" style={{ width: '100%' }}>
              <tbody>
                <tr>
                  <td>No devices found</td>
                  <td style={{ color: 'var(--text-muted)' }}>
                    Check devices are on the same subnet and powered on
                  </td>
                </tr>
                <tr>
                  <td>Subscribe fails</td>
                  <td style={{ color: 'var(--text-muted)' }}>
                    Ensure UDP 4440 is not blocked by a firewall
                  </td>
                </tr>
                <tr>
                  <td>Stale data</td>
                  <td style={{ color: 'var(--text-muted)' }}>
                    Use Rescan — cache expires every 30 s automatically
                  </td>
                </tr>
                <tr>
                  <td>Partial device info</td>
                  <td style={{ color: 'var(--text-muted)' }}>
                    Device responded to mDNS but ARC query timed out — try rescanning
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
