import React from 'react';
import { Sun, Moon } from 'lucide-react';
import type { PageId } from '../types';

interface FooterProps {
  darkMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (page: PageId) => void;
}

export const Footer: React.FC<FooterProps> = ({ darkMode, onToggleTheme, onNavigate }) => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1 space-y-3">
            <div className="font-display text-xl font-extrabold text-slate-900 dark:text-white">OoruToCity</div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              OoruToCity – From Your Village to Your New City, We Help You Find Your Place.
            </p>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
            </button>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">Accommodation</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('search')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Find a Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('map-search')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Interactive Map Search
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('ai-match')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  AI Work-to-Home Matching
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('add-property')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  List Your Property
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">Settle & Connect</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('roommates')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Roommate Finder
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('cities')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Explore Cities
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('cost-calculator')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  True Move-in Cost Calculator
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('settlement')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  My First 30 Days Passport
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('services')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Local Services Marketplace
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">Company & Trust</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  About Us & OoruToCity Trust
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('admin')} className="hover:text-teal-600 dark:hover:text-teal-400">
                  Admin Verification Portal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>&copy; {new Date().getFullYear()} OoruToCity. Built for relocations across India.</p>
          <p>Maps powered by OpenStreetMap &amp; Leaflet · Verification indicates documented checks, not an absolute guarantee.</p>
        </div>
      </div>
    </footer>
  );
};
