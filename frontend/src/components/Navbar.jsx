import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioLines, Menu, X, ArrowRight, Lock, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import './Navbar.css';

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const closeMenu = () => setMobileOpen(false);

  const handleLogout = async () => {
    await logout();
    closeMenu();
    navigate('/', { replace: true });
  };

  return (
    <header className="mm-navbar sticky-top">
      <div className="container">
        <div className="mm-navbar-inner">
          <Link to="/" className="mm-brand" onClick={closeMenu}>
            <span className="mm-brand-icon">
              <AudioLines size={20} strokeWidth={2.2} />
            </span>
            <span className="mm-brand-text">MinuteMind</span>
          </Link>

          <nav className="mm-nav-desktop d-none d-md-flex align-items-center gap-4">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `mm-nav-link ${isActive ? 'active' : ''}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `mm-nav-link ${isActive ? 'active' : ''}`
              }
            >
              About
            </NavLink>
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `mm-nav-link d-inline-flex align-items-center gap-1 ${
                  isActive ? 'active' : ''
                }`
              }
            >
              {!user && <Lock size={14} />}
              <span>Workspace</span>
            </NavLink>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mm-btn-outline-green mm-nav-login"
              >
                <LogOut size={15} />
                Logout
              </button>
            ) : (
              <Link to="/login" className="mm-btn-coral mm-nav-login">
                Login
                <ArrowRight size={16} />
              </Link>
            )}
          </nav>

          <button
            type="button"
            className="mm-mobile-toggle d-md-none"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="mm-mobile-drawer d-md-none"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            <div className="container py-3 d-flex flex-column gap-2">
              <NavLink
                to="/"
                end
                onClick={closeMenu}
                className={({ isActive }) =>
                  `mm-mobile-link ${isActive ? 'active' : ''}`
                }
              >
                Home
              </NavLink>
              <NavLink
                to="/about"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `mm-mobile-link ${isActive ? 'active' : ''}`
                }
              >
                About
              </NavLink>
              <NavLink
                to="/dashboard"
                onClick={closeMenu}
                className={({ isActive }) =>
                  `mm-mobile-link d-flex align-items-center gap-2 ${
                    isActive ? 'active' : ''
                  }`
                }
              >
                {!user && <Lock size={14} />}
                <span>Workspace</span>
              </NavLink>

              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mm-btn-outline-green mt-2 w-100"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="mm-btn-coral mt-2 w-100"
                >
                  Login
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default Navbar;
