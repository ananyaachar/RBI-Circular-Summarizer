import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu, X, LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'Contact', path: '/contact' },
  ];

    const isHome = location.pathname === '/';

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname === path;
  };

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    navigate('/', { replace: true });
  }

  return (
        <header
      className={`sticky top-0 z-50 transition-colors ${
        isHome
          ? 'bg-[#0B0C0E] border-b-0 shadow-none'
          : 'navbar-solid bg-[#0F1015] border-b border-[#1E202B]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">

        {/* Brand Logo & Name */}
        <Link to="/" className="flex items-center gap-3.5 group">
          <BrandLogo className="w-11 h-11 shrink-0 transition-transform duration-200 group-hover:scale-105" />
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-[#F3F4F6] text-xl sm:text-[24px] lg:text-[26px] leading-none tracking-tight group-hover:text-white transition-colors">
              RBI Circular Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-[14px] font-medium">
          {navLinks.map((item) => {
            const active = isActive(item.path);
            const isAnchor = item.path.startsWith('/#');
            if (isAnchor) {
              return (
                <a
                  key={item.name}
                  href={item.path}
                  className="text-[#94A3B8] hover:text-[#F3F4F6] transition-colors py-1.5"
                >
                  {item.name}
                </a>
              );
            }
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`relative py-1.5 transition-colors ${
                  active
                    ? 'text-[#F3F4F6] font-semibold'
                    : 'text-[#94A3B8] hover:text-[#F3F4F6]'
                }`}
              >
                {item.name}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F3F4F6] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right CTAs */}
        <div className="hidden md:flex items-center gap-3.5">
          {!isHome && <ThemeToggle />}
          {user ? (
            /* Logged-in state */
            <>
              <Link
                to="/app/dashboard"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#94A3B8] hover:text-[#F3F4F6] px-3 py-2 rounded-lg hover:bg-[#161722] transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-[#C8BDF5]/20 text-[#C8BDF5] flex items-center justify-center text-xs font-bold">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <span>{user.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#262835] hover:border-rose-500/50 hover:bg-rose-500/10 text-[#94A3B8] hover:text-rose-400 text-xs font-semibold transition-all disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{loggingOut ? 'Logging out...' : 'Log out'}</span>
              </button>
              <Link
                to="/app/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8BDF5] hover:bg-[#B7A7EE] text-[#0B0C0E] text-xs sm:text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          ) : (
            /* Logged-out state matching reference */
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14151F] border border-[#2E3142] hover:border-white/30 hover:bg-[#1B1D29] text-[#F3F4F6] text-sm font-medium transition-all"
              >
                <User className="w-4 h-4 text-[#94A3B8] stroke-[1.75]" />
                <span>Log In</span>
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8BDF5] hover:bg-[#B8A8F0] text-[#0B0C0E] text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
              >
                <span>Sign Up</span>
                <ArrowRight className="w-4 h-4 stroke-[2.2]" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex md:hidden items-center gap-2">
          {!isHome && <ThemeToggle compact />}
          {!user && (
            <Link
              to="/login"
              className="px-3 py-1.5 rounded-lg border border-white/15 text-[#F3F4F6] text-xs font-medium"
            >
              Log In
            </Link>
          )}
          {user && (
            <Link
              to="/app/dashboard"
              className="px-3 py-1.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] text-xs font-semibold"
            >
              Dashboard
            </Link>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#161722] transition-colors"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#1E202B] bg-[#0F1015] px-4 pt-4 pb-6 space-y-3 shadow-2xl">
          {navLinks.map((item) => (
            <a
              key={item.name}
              href={item.path}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#94A3B8] hover:text-[#F3F4F6] hover:bg-[#161722] transition-colors"
            >
              {item.name}
            </a>
          ))}
          <div className="pt-4 border-t border-[#1E202B] flex flex-col gap-2.5">
            {user ? (
              <>
                <Link
                  to="/app/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center px-4 py-2.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] text-sm font-semibold"
                >
                  Go to Dashboard
                </Link>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full text-center px-4 py-2.5 rounded-lg border border-[#262835] text-[#94A3B8] text-sm font-medium"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center px-4 py-2.5 rounded-lg bg-[#C8BDF5] text-[#0B0C0E] text-sm font-semibold"
                >
                  Sign Up
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center px-4 py-2.5 rounded-lg border border-white/15 text-[#F3F4F6] text-sm font-medium"
                >
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
