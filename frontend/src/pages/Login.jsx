
import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AudioLines,
  ArrowLeft,
  LogIn,
  UserPlus,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, signup } = useAuth();
  const from = location.state?.from?.pathname || '/dashboard';

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupSubmitting, setSignupSubmitting] = useState(false);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);

    try {
      await login(loginEmail, loginPassword);
      navigate(from, { replace: true });
    } catch (err) {
      setLoginError(
        err.response?.data?.message || 'Invalid email or password.'
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setSignupError('');

    if (signupPassword.length < 6) {
      setSignupError('Password must be at least 6 characters.');
      return;
    }

    setSignupSubmitting(true);

    try {
      await signup(signupName, signupEmail, signupPassword);
      navigate(from, { replace: true });
    } catch (err) {
      setSignupError(
        err.response?.data?.message ||
        'Unable to create account. Please try again.'
      );
    } finally {
      setSignupSubmitting(false);
    }
  };

  return (
    <motion.div
      className="mm-auth-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="container">
        <div className="text-center mb-4">
          <div className="mm-auth-brand mx-auto mb-3">
            <AudioLines size={24} strokeWidth={2.2} />
          </div>

          <h1 className="mm-auth-heading mb-1">
            Welcome to MinuteMind
          </h1>

          <p className="mm-auth-subheading mb-0">
            Sign in to your account or create a new one to enter the Workspace
          </p>
        </div>

        <div className="mm-startup-notice mx-auto mb-4" role="status">
          <div className="mm-startup-notice-icon">
            <Info size={19} />
          </div>

          <div>
            <div className="mm-startup-notice-title">
              About Backend Availability
            </div>

            <p className="mm-startup-notice-text mb-0">
              MinuteMind is currently hosted on a free-tier cloud container service. To conserve resources, the hosting provider automatically puts inactive containers to sleep. When you access the application after a period of inactivity, the backend needs to go through a cold start before it can process requests. This may cause a delay of approximately 60–90 seconds on the first visit. Once the backend is running, the application operates normally.
              Thank you for your patience.
            </p>
          </div>
        </div>

        <div className="row g-4 justify-content-center align-items-stretch mm-auth-grid mx-auto">

          <div className="col-12 col-lg-6">
            <motion.div
              className="mm-auth-card h-100 d-flex flex-column"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="mb-3">
                <h2 className="mm-auth-title mb-1">Login</h2>
                <p className="mm-auth-subtitle mb-0">
                  Access your existing Workspace
                </p>
              </div>

              {loginError && (
                <div className="mm-auth-error mb-3" role="alert">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <form
                onSubmit={handleLoginSubmit}
                className="d-flex flex-column flex-grow-1"
              >
                <div className="mb-3">
                  <label htmlFor="loginEmail" className="form-label mm-label">
                    Email address
                  </label>

                  <input
                    id="loginEmail"
                    type="email"
                    className="form-control mm-input"
                    placeholder="you@example.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label
                    htmlFor="loginPassword"
                    className="form-label mm-label"
                  >
                    Password
                  </label>

                  <input
                    id="loginPassword"
                    type={showLoginPassword ? 'text' : 'password'}
                    className="form-control mm-input"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="form-check mb-4">
                  <input
                    id="loginShowPassword"
                    type="checkbox"
                    className="form-check-input mm-checkbox"
                    checked={showLoginPassword}
                    onChange={(e) => setShowLoginPassword(e.target.checked)}
                  />

                  <label
                    htmlFor="loginShowPassword"
                    className="form-check-label mm-remember-label"
                  >
                    Show password
                  </label>
                </div>

                <button
                  type="submit"
                  className="mm-btn-coral w-100 mt-auto"
                  disabled={loginSubmitting}
                >
                  <LogIn size={18} />
                  {loginSubmitting ? 'Signing in...' : 'Login'}
                </button>
              </form>

              <div className="mm-demo-notice mt-4" role="note">
                <div className="d-flex align-items-start gap-2">
                  <Info size={17} className="mm-demo-notice-icon mt-1" />

                  <div>
                    <div className="fw-bold mb-1">
                      Judge Demo Credentials
                    </div>

                    <div className="mm-demo-creds">
                      <span>Email: ali@gmail.com</span>
                      <span>Password: ali123</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          <div className="col-12 col-lg-6">
            <motion.div
              className="mm-auth-card h-100 d-flex flex-column"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05 }}
            >
              <div className="mb-3">
                <h2 className="mm-auth-title mb-1">Create Account</h2>
                <p className="mm-auth-subtitle mb-0">
                  Register for a new MinuteMind Workspace
                </p>
              </div>

              {signupError && (
                <div className="mm-auth-error mb-3" role="alert">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{signupError}</span>
                </div>
              )}

              <form
                onSubmit={handleSignupSubmit}
                className="d-flex flex-column flex-grow-1"
              >
                <div className="mb-3">
                  <label htmlFor="signupName" className="form-label mm-label">
                    Full Name
                  </label>

                  <input
                    id="signupName"
                    type="text"
                    className="form-control mm-input"
                    placeholder="Enter your full name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="signupEmail" className="form-label mm-label">
                    Email address
                  </label>

                  <input
                    id="signupEmail"
                    type="email"
                    className="form-control mm-input"
                    placeholder="you@example.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label
                    htmlFor="signupPassword"
                    className="form-label mm-label"
                  >
                    Password
                  </label>

                  <input
                    id="signupPassword"
                    type={showSignupPassword ? 'text' : 'password'}
                    className="form-control mm-input"
                    placeholder="At least 6 characters"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                </div>

                <div className="form-check mb-4">
                  <input
                    id="signupShowPassword"
                    type="checkbox"
                    className="form-check-input mm-checkbox"
                    checked={showSignupPassword}
                    onChange={(e) => setShowSignupPassword(e.target.checked)}
                  />

                  <label
                    htmlFor="signupShowPassword"
                    className="form-check-label mm-remember-label"
                  >
                    Show password
                  </label>
                </div>

                <button
                  type="submit"
                  className="mm-btn-coral w-100 mt-auto"
                  disabled={signupSubmitting}
                >
                  <UserPlus size={18} />
                  {signupSubmitting ? 'Creating account...' : 'Sign Up'}
                </button>
              </form>
            </motion.div>
          </div>
        </div>

        <div className="text-center mt-4">
          <Link to="/" className="mm-back-home">
            <ArrowLeft size={15} />
            Back to Home
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

export default Login;
