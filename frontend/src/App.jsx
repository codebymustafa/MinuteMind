
import { useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
} from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import RecentAnalyses from './pages/RecentAnalyses.jsx';

const API_URL = 'https://minutemind-e7541.containers.snapdeploy.app/';

function BackendWakeup() {
  useEffect(() => {
    let active = true;
    let retryTimer;

    const wakeBackend = async () => {
      while (active) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        try {
          const response = await fetch(API_URL, {
            method: 'GET',
            cache: 'no-store',
            signal: controller.signal,
          });

          if (response.ok) return;
        } catch {
          // Backend may still be starting.
        } finally {
          clearTimeout(timeout);
        }

        if (active) {
          await new Promise((resolve) => {
            retryTimer = setTimeout(resolve, 5000);
          });
        }
      }
    };

    wakeBackend();

    return () => {
      active = false;
      clearTimeout(retryTimer);
    };
  }, []);

  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  const isDashboard =
    location.pathname.startsWith('/dashboard') ||
    location.pathname.startsWith('/recent-analyses');

  return (
    <div className="d-flex flex-column min-vh-100">
      {!isDashboard && <Navbar />}
      <main className="flex-grow-1">
        <Routes location={location}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Navigate to="/login" replace />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recent-analyses"
            element={
              <ProtectedRoute>
                <RecentAnalyses />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isDashboard && <Footer />}
    </div>
  );
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BackendWakeup />
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
