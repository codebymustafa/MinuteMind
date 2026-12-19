import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AudioLines,
  LayoutDashboard,
  PlusCircle,
  History,
  User,
  X,
  Home,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import './Sidebar.css';

function Sidebar({
  onNewAnalysis,
  mobileOpen,
  onCloseMobile,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
    navigate('/', { replace: true });
  };

  return (
    <aside className={`mm-sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="mm-sidebar-header">
        <Link to="/" className="mm-sidebar-brand" onClick={onCloseMobile}>
          <span className="mm-sidebar-logo">
            <AudioLines size={19} strokeWidth={2.2} />
          </span>
          <span className="mm-sidebar-brand-text">MinuteMind</span>
        </Link>
        <button
          type="button"
          className="mm-sidebar-close d-lg-none"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      <div className="mm-sidebar-actions">
        <button
          type="button"
          className="mm-sidebar-new-btn"
          onClick={() => {
            if (onNewAnalysis) {
              onNewAnalysis();
            } else {
              navigate('/dashboard');
            }
            onCloseMobile();
          }}
        >
          <PlusCircle size={18} />
          <span>New Analysis</span>
        </button>
      </div>

      <nav className="mm-sidebar-nav">
        <div className="mm-sidebar-section-label">Navigation</div>
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `mm-sidebar-nav-item ${isActive ? 'active' : ''}`
          }
          onClick={onCloseMobile}
        >
          <LayoutDashboard size={17} />
          <span>Workspace</span>
        </NavLink>
        <Link
          to="/"
          className="mm-sidebar-nav-item"
          onClick={onCloseMobile}
        >
          <Home size={17} />
          <span>Back to Home</span>
        </Link>
        <NavLink
          to="/recent-analyses"
          className={({ isActive }) =>
            `mm-sidebar-nav-item ${isActive ? 'active' : ''}`
          }
          onClick={onCloseMobile}
        >
          <History size={17} />
          <span>Recent Analyses</span>
        </NavLink>
      </nav>

      <div className="mm-sidebar-footer">
        <button
          type="button"
          className="mm-sidebar-nav-item mb-2"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>

        <div className="mm-sidebar-profile">
          <div className="mm-profile-avatar">
            <User size={16} />
          </div>
          <div className="mm-profile-info">
            <div className="mm-profile-name">{user?.name || 'User'}</div>
            <div className="mm-profile-role">
              {user?.isDemo ? 'Judge Demo Account' : 'Workspace'}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
