import { useState } from 'react';
import { Routes, Route, useNavigate, useSearchParams } from 'react-router-dom';
import { useAsync } from './hooks/useDante';
import { fetchDevices } from './api/dante';
import { Layout } from './components/Layout';
import { Dashboard } from './views/Dashboard';
import { RoutingMatrix } from './views/RoutingMatrix';
import { Devices } from './views/Devices';
import { Settings } from './views/Settings';

function MatrixRoute({ devices, reload }: { devices: ReturnType<typeof useAsync<import('./types/dante').NetDevice[]>>; reload: () => void }) {
  const [params] = useSearchParams();
  const focus = params.get('focus') ?? undefined;
  return (
    <div className="page-body" style={{ padding: '16px 24px' }}>
      <RoutingMatrix devices={devices.data ?? []} reload={reload} focusDevice={focus} />
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const devices = useAsync(fetchDevices, []);

  const handleSelectDevice = (name: string) => {
    navigate(`/matrix?focus=${encodeURIComponent(name)}`);
  };

  return (
    <Layout>
      <Routes>
        <Route
          path="/"
          element={
            <Dashboard
              devices={devices.data}
              loading={devices.loading}
              error={devices.error}
              reload={devices.reload}
              onSelectDevice={handleSelectDevice}
            />
          }
        />
        <Route
          path="/matrix"
          element={
            <>
              <div className="page-header">
                <h1>Routing Matrix</h1>
                {devices.data && (
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {devices.data.length} device{devices.data.length !== 1 ? 's' : ''}
                  </span>
                )}
                <button className="sm" onClick={devices.reload} style={{ marginLeft: 'auto' }}>
                  Refresh
                </button>
              </div>
              <MatrixRoute devices={devices} reload={devices.reload} />
            </>
          }
        />
        <Route
          path="/devices"
          element={<Devices devices={devices.data} loading={devices.loading} error={devices.error} reload={devices.reload} />}
        />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </Layout>
  );
}
