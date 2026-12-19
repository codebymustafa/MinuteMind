import { Link } from 'react-router-dom';
import { AudioLines } from 'lucide-react';
import './Footer.css';

function Footer() {
  return (
    <footer className="mm-footer">
      <div className="container">
        <div className="row gy-4 align-items-center justify-content-between pb-4 mm-footer-top">
          <div className="col-12 col-md-5">
            <Link to="/" className="mm-footer-brand">
              <span className="mm-footer-icon">
                <AudioLines size={18} strokeWidth={2.2} />
              </span>
              <span>MinuteMind</span>
            </Link>
            <p className="mm-footer-desc mt-2 mb-0">
              Don&apos;t watch the whole thing. Understand everything that matters.
            </p>
          </div>

          <div className="col-12 col-md-6">
            <div className="d-flex flex-wrap gap-4 justify-content-md-end align-items-center">
              <Link to="/" className="mm-footer-link">
                Home
              </Link>
              <Link to="/about" className="mm-footer-link">
                About
              </Link>
              <Link to="/login" className="mm-footer-link mm-footer-login">
                Login
              </Link>
            </div>
          </div>
        </div>

        <div className="mm-footer-bottom pt-4 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
          <p className="mb-0 mm-footer-copy">
            &copy; {new Date().getFullYear()} MinuteMind. All rights reserved.
          </p>
          <div className="mm-developer-credit text-md-end">
            <div className="mm-developer-name">Built by Professor</div>
            <div className="mm-developer-tagline">
              Every detail planned ten steps ahead.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
