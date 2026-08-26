import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

const IconGrid = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <rect x="1" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/>
    <rect x="9" y="1" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/>
    <rect x="1" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/>
    <rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/>
  </svg>
);

const IconMatrix = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <line x1="4" y1="1" x2="4" y2="14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <line x1="1" y1="4" x2="14" y2="4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <circle cx="8" cy="8" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="8" r="1.5" fill="currentColor"/>
    <circle cx="8" cy="12" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
  </svg>
);

const IconDevices = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <rect x="1" y="3" width="13" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
    <line x1="5" y1="12" x2="5" y2="14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <line x1="10" y1="12" x2="10" y2="14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <line x1="3" y1="14" x2="12" y2="14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <line x1="4.5" y1="7" x2="10.5" y2="7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
  </svg>
);

const IconSettings = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <circle cx="7.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.3"/>
    <path d="M7.5 1.5v1M7.5 12.5v1M1.5 7.5h1M12.5 7.5h1M3.3 3.3l.7.7M11 11l.7.7M3.3 11.7l.7-.7M11 4l.7-.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
  </svg>
);

const link = ({ isActive }: { isActive: boolean }) => `sidebar-link${isActive ? ' active' : ''}`;

export function Layout({ children }: Props) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <rect x="1" y="1" width="20" height="20" rx="5" fill="#2f81f7" opacity="0.15"/>
            <rect x="1" y="1" width="20" height="20" rx="5" stroke="#2f81f7" strokeWidth="1.5"/>
            <circle cx="11" cy="11" r="5" stroke="#2f81f7" strokeWidth="1.5"/>
            <circle cx="11" cy="11" r="1.5" fill="#2f81f7"/>
          </svg>
          Dante Controller
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/" end className={link}><IconGrid /> Dashboard</NavLink>
          <NavLink to="/matrix" className={link}><IconMatrix /> Routing Matrix</NavLink>
          <NavLink to="/devices" className={link}><IconDevices /> Devices</NavLink>
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/settings" className={link}><IconSettings /> Settings</NavLink>
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
