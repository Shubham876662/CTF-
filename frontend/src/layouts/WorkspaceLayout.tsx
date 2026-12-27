import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  Calendar,
  Compass,
  CreditCard,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Wand2,
  X,
} from 'lucide-react';
import { AutoCTFLogo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAutoCTF } from '../store/AutoCTFContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin/events', label: 'My Events', icon: <Calendar className="h-4 w-4" /> },
  { to: '/admin/create-event', label: 'Create Event & Generate', icon: <Wand2 className="h-4 w-4" /> },
  { to: '/admin/pricing', label: 'Pricing and Plans', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/admin/enquiries', label: 'Contact Enquiries', icon: <Mail className="h-4 w-4" /> },
  { to: '/admin/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

const DEVELOPER_NAV: NavItem[] = [
  { to: '/developer', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/developer/pricing', label: 'Pricing & Plan Editor', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/developer/enquiries', label: 'Contact Enquiries', icon: <Mail className="h-4 w-4" /> },
  { to: '/developer/settings', label: 'System Settings', icon: <Settings className="h-4 w-4" /> },
];

const PLAYER_NAV: NavItem[] = [
  { to: '/player', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/player/explore', label: 'Explore Events', icon: <Compass className="h-4 w-4" /> },
  { to: '/player/events', label: 'My Events', icon: <Calendar className="h-4 w-4" /> },
  { to: '/player/certificates', label: 'Certificates', icon: <Award className="h-4 w-4" /> },
  { to: '/player/profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export const WorkspaceLayout: React.FC<{ mode: 'admin' | 'player' | 'developer' }> = ({ mode }) => {
  const { currentUser, currentRole, state, logout } = useAutoCTF();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = mode === 'developer' ? DEVELOPER_NAV : mode === 'admin' ? ADMIN_NAV : PLAYER_NAV;
  const initials = currentUser?.full_name
    ? currentUser.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : mode === 'admin'
    ? 'A'
    : 'P';

  const recentAlerts =
    mode === 'admin' || mode === 'developer'
      ? state.audit_logs.slice(0, 4).map((a) => ({ id: a.id, title: a.action, desc: a.details }))
      : state.submissions
          .filter((s) => s.user_id === currentUser?.id)
          .slice(0, 4)
          .map((s) => ({
            id: s.id,
            title: s.is_correct ? 'Flag Accepted' : 'Incorrect Flag Attempt',
            desc: s.is_correct ? `+${s.points_awarded} points recorded` : `Submitted ${s.submitted_preview}`,
          }));

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#1E1D46] text-slate-200">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <AutoCTFLogo darkText={false} />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-1">
        {mode !== 'developer' && (
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg px-3.5 py-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Public Website
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            logout();
            navigate(mode === 'developer' ? '/developer-login' : '/login');
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2 text-sm text-rose-300 hover:bg-white/10 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile overlay drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden rounded-lg p-2 text-ink-muted hover:bg-surface-hover"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-ink-muted">
              <ShieldCheck className="h-4 w-4 text-brand-ink" />
              <span>
                {mode === 'developer'
                  ? 'Internal Developer Portal'
                  : mode === 'admin'
                  ? 'Organizer & Admin Console'
                  : 'Player Competition Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 relative">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-ink-muted hover:bg-surface-hover"
            >
              <Bell className="h-5 w-5" />
              {recentAlerts.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-xl border border-line bg-surface p-3 shadow-elevated z-50">
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <span className="text-xs font-semibold text-ink">Recent Activity</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-brand-ink"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                  {recentAlerts.length === 0 ? (
                    <p className="text-xs text-ink-subtle py-2">No recent activity.</p>
                  ) : (
                    recentAlerts.map((item) => (
                      <div key={item.id} className="rounded-lg bg-canvas p-2.5 text-xs">
                        <div className="font-semibold text-ink">{item.title}</div>
                        <div className="text-ink-muted mt-0.5">{item.desc}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                {initials}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-sm font-semibold text-ink">{currentUser?.full_name}</div>
                <div className="text-[11px] font-medium text-ink-muted capitalize">{currentRole}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
