import React, { useState, useRef, useEffect } from 'react';
import { Menu, X, Sun, Moon, ChevronDown, Bell } from 'lucide-react';
import type { PageId, User } from '../types';

interface HeaderProps {
  currentPage: PageId;
  user: User | null;
  darkMode: boolean;
  unreadNotifications: number;
  onNavigate: (page: PageId) => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentPage,
  user,
  darkMode,
  unreadNotifications,
  onNavigate,
  onToggleTheme,
  onLogout,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: Array<{ label: string; page: PageId }> = [
    { label: 'Find a Home', page: 'search' },
    { label: 'Roommates', page: 'roommates' },
    { label: 'Explore Cities', page: 'cities' },
    { label: 'Moving Assistant', page: 'settlement' },
    { label: 'Local Services', page: 'services' },
  ];

  const handleNav = (page: PageId) => {
    setMobileOpen(false);
    setProfileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
        >
          OoruToCity
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navItems.map((item) => {
            const active =
              currentPage === item.page ||
              (item.page === 'search' && (currentPage === 'map-search' || currentPage === 'property-details'));
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'border-teal-600 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (Sign In or Account Menu) */}
        <div className="flex items-center gap-3 shrink-0" ref={menuRef}>
          {!user ? (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-teal-600 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
            >
              Login / Sign Up
            </button>
          ) : (
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-teal-600 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0"
              >
                <span className="max-w-[130px] truncate">{user.full_name.split(' ')[0]}</span>
                {unreadNotifications > 0 && (
                  <span className="font-mono-nums text-xs text-teal-200 dark:text-slate-900 font-bold">
                    ({unreadNotifications})
                  </span>
                )}
                <ChevronDown className="h-4 w-4" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-2 text-sm">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{user.full_name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {user.role} Account · {user.email}
                    </div>
                  </div>

                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="w-full text-left px-4 py-2 text-teal-700 dark:text-teal-400 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Admin Verification Console
                    </button>
                  )}
                  {(user.role === 'owner' || user.role === 'admin') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleNav('owner-dashboard')}
                        className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Owner Dashboard
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('add-property')}
                        className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        List Your Property
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNav('seeker-dashboard')}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Seeker Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('enquiries')}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Enquiries & Visits
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('messages')}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Messages
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('notifications')}
                    className="w-full flex items-center justify-between px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span>Notifications</span>
                    {unreadNotifications > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-mono-nums text-teal-600 dark:text-teal-400 font-semibold">
                        <Bell className="h-3.5 w-3.5" />
                        {unreadNotifications}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('ai-match')}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Work-to-Home Match
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('cost-calculator')}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Move-in Cost Calculator
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="w-full flex items-center justify-between px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                    {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-rose-600 dark:text-rose-400 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2 text-sm">
          {[
            { label: 'Home', page: 'home' as PageId },
            { label: 'Find a Home', page: 'search' as PageId },
            { label: 'Map Search', page: 'map-search' as PageId },
            { label: 'Roommates', page: 'roommates' as PageId },
            { label: 'Explore Cities', page: 'cities' as PageId },
            { label: 'Moving Assistant', page: 'settlement' as PageId },
            { label: 'Local Services', page: 'services' as PageId },
            { label: 'Work-to-Home Match', page: 'ai-match' as PageId },
            { label: 'Move-in Cost Calculator', page: 'cost-calculator' as PageId },
            { label: 'List Your Property', page: 'add-property' as PageId },
            { label: 'About Us', page: 'about' as PageId },
          ].map((item) => (
            <button
              key={item.page}
              type="button"
              onClick={() => handleNav(item.page)}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 font-medium"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleNav(user.role === 'admin' ? 'admin' : user.role === 'owner' ? 'owner-dashboard' : 'seeker-dashboard')}
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="px-3 py-2 rounded-lg border border-rose-300 text-rose-600 font-medium"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white font-semibold"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
