import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AutoCTFLogo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAutoCTF } from '../store/AutoCTFContext';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/events', label: 'Events' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export const PublicLayout: React.FC = () => {
  const { currentUser, currentRole, logout } = useAutoCTF();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const workspacePath =
    currentRole === 'developer'
      ? '/developer'
      : currentRole === 'admin' || currentRole === 'organizer'
      ? '/admin'
      : '/player';

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <AutoCTFLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors pb-0.5 ${
                    isActive
                      ? 'text-brand-ink border-b-2 border-brand'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(workspacePath)}
                  className="btn-primary py-2"
                >
                  Open {currentRole === 'player' ? 'Player' : 'Admin'} Dashboard
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="btn-secondary py-2"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary py-2">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-ink-muted hover:bg-surface-hover"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink-muted hover:bg-surface-hover'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 flex flex-col gap-2 border-t border-line">
              {currentUser ? (
                <>
                  <Link
                    to={workspacePath}
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full"
                  >
                    Open Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="btn-secondary w-full"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    Log in
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface mt-16">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <AutoCTFLogo />
              <p className="mt-3 max-w-md text-sm text-ink-muted">
                AutoCTF is an intelligent multi-category Capture The Flag generation and hosting platform built for colleges, cybersecurity clubs, and academic competitions.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">Platform</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li><Link to="/events" className="hover:text-brand-ink">Explore Events</Link></li>
                <li><Link to="/pricing" className="hover:text-brand-ink">Pricing Plans</Link></li>
                <li><Link to="/about" className="hover:text-brand-ink">How It Works</Link></li>
                <li><Link to="/contact" className="hover:text-brand-ink">Contact Us</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">Workspaces</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                <li><Link to="/login" className="hover:text-brand-ink">Organizer / Admin Portal</Link></li>
                <li><Link to="/login" className="hover:text-brand-ink">Player Arena</Link></li>
                <li><Link to="/register" className="hover:text-brand-ink">Create Account</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-line pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-subtle">
            <span>© {new Date().getFullYear()} AutoCTF Platform. College Cybersecurity Competition Suite.</span>
            <span>PostgreSQL Schema Ready • React + Vite + Tailwind Prototype</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
