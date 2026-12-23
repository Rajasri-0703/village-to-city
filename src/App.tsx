import { useState, useEffect, useCallback } from 'react';
import type { CityInfo, PageId, Property, User } from './types';
import { apiFetch, setAuthToken } from './lib/api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { SearchAndMapPage } from './pages/SearchAndMapPage';
import { PropertyDetailsPage } from './pages/PropertyDetailsPage';
import { AddPropertyPage } from './pages/AddPropertyPage';
import { DashboardsPage } from './pages/DashboardsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPages } from './pages/AuthPages';
import { RoommatesPage } from './pages/RoommatesPage';
import { ExploreCitiesPage } from './pages/ExploreCitiesPage';
import { ToolsPage } from './pages/ToolsPage';
import { LocalServicesPage } from './pages/LocalServicesPage';
import { InfoPages } from './pages/InfoPages';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [selectedPropertyId, setSelectedPropertyId] = useState<number>(1);
  const [user, setUser] = useState<User | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  const [cities, setCities] = useState<CityInfo[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [stats, setStats] = useState({
    totalProperties: 0,
    verifiedProperties: 0,
    totalCities: 0,
    totalRoommates: 0,
    totalServices: 0,
  });
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [searchFilters, setSearchFilters] = useState<{
    q?: string;
    city?: string;
    maxRent?: string;
    propertyType?: string;
    lat?: number;
    lng?: number;
  }>({});
  const [compareList, setCompareList] = useState<Property[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const refreshBaseData = useCallback(async () => {
    try {
      const [citiesRes, propsRes, statsRes] = await Promise.all([
        apiFetch<{ cities: CityInfo[] }>('/api/cities'),
        apiFetch<{ properties: Property[] }>('/api/properties'),
        apiFetch<typeof stats>('/api/stats'),
      ]);
      setCities(citiesRes.cities);
      setProperties(propsRes.properties);
      setStats(statsRes);
    } catch {
      // Keep UI responsive on transient load issues
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await apiFetch<{ unreadCount: number }>('/api/notifications');
      setUnreadNotifications(res.unreadCount);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    apiFetch<{ user: User | null }>('/api/auth/me')
      .then((res) => {
        if (res.user) setUser(res.user);
      })
      .catch(() => {});
    refreshBaseData();
  }, [refreshBaseData]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProperty = (id: number) => {
    setSelectedPropertyId(id);
    handleNavigate('property-details');
  };

  const handleToggleFavourite = async (id: number) => {
    if (!user) {
      handleNavigate('login');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/api/favourites/${id}`, { method: 'POST' });
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, is_favourite: res.saved } : p)));
    } catch {
      // ignore
    }
  };

  const handleSearchSubmit = (filters: {
    q: string;
    city: string;
    maxRent: string;
    propertyType: string;
    lat?: number;
    lng?: number;
  }) => {
    setSearchFilters(filters);
    handleNavigate('search');
  };

  const handleAddToCalculator = (property: Property) => {
    setCompareList((prev) => {
      if (prev.some((p) => p.id === property.id)) return prev;
      return [...prev.slice(-2), property];
    });
    handleNavigate('cost-calculator');
  };

  const handleAuthSuccess = (authedUser: User) => {
    setUser(authedUser);
    refreshBaseData();
    if (authedUser.role === 'admin') {
      handleNavigate('admin');
    } else if (authedUser.role === 'owner') {
      handleNavigate('owner-dashboard');
    } else {
      handleNavigate('seeker-dashboard');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setUnreadNotifications(0);
    handleNavigate('home');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        currentPage={currentPage}
        user={user}
        darkMode={darkMode}
        unreadNotifications={unreadNotifications}
        onNavigate={handleNavigate}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            cities={cities}
            properties={properties}
            stats={stats}
            onNavigate={handleNavigate}
            onOpenProperty={handleOpenProperty}
            onToggleFavourite={handleToggleFavourite}
            onSearchSubmit={handleSearchSubmit}
          />
        )}

        {(currentPage === 'search' || currentPage === 'map-search') && (
          <SearchAndMapPage
            cities={cities}
            initialFilters={searchFilters}
            defaultView={currentPage === 'map-search' ? 'map' : 'split'}
            onOpenProperty={handleOpenProperty}
            onToggleFavourite={handleToggleFavourite}
            onAddToCalculator={handleAddToCalculator}
          />
        )}

        {currentPage === 'property-details' && (
          <PropertyDetailsPage
            propertyId={selectedPropertyId}
            user={user}
            onBack={() => handleNavigate('search')}
            onNavigate={handleNavigate}
            onToggleFavourite={handleToggleFavourite}
            onAddToCalculator={handleAddToCalculator}
          />
        )}

        {currentPage === 'add-property' && (
          <AddPropertyPage
            user={user}
            cities={cities}
            onNavigate={handleNavigate}
            onPropertyCreated={(id) => {
              refreshBaseData();
              handleOpenProperty(id);
            }}
          />
        )}

        {(currentPage === 'owner-dashboard' ||
          currentPage === 'seeker-dashboard' ||
          currentPage === 'enquiries' ||
          currentPage === 'messages' ||
          currentPage === 'notifications') && (
          <DashboardsPage
            mode={currentPage}
            user={user}
            onNavigate={handleNavigate}
            onOpenProperty={handleOpenProperty}
            onRefreshNotifications={refreshNotifications}
          />
        )}

        {(currentPage === 'roommates' || currentPage === 'roommate-profile') && (
          <RoommatesPage mode={currentPage} user={user} cities={cities} onNavigate={handleNavigate} />
        )}

        {currentPage === 'cities' && (
          <ExploreCitiesPage
            cities={cities}
            onBrowseCity={(cityName) => {
              setSearchFilters({ city: cityName, q: '' });
              handleNavigate('search');
            }}
          />
        )}

        {(currentPage === 'ai-match' || currentPage === 'cost-calculator' || currentPage === 'settlement') && (
          <ToolsPage
            mode={currentPage}
            user={user}
            cities={cities}
            allProperties={properties}
            compareList={compareList}
            onSetCompareList={setCompareList}
            onOpenProperty={handleOpenProperty}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'services' && (
          <LocalServicesPage cities={cities} user={user} onNavigate={handleNavigate} />
        )}

        {currentPage === 'admin' && <AdminDashboardPage user={user} onNavigate={handleNavigate} />}

        {(currentPage === 'login' || currentPage === 'register' || currentPage === 'forgot-password') && (
          <AuthPages mode={currentPage} onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}

        {(currentPage === 'about' ||
          currentPage === 'contact' ||
          currentPage === 'privacy' ||
          currentPage === 'terms') && <InfoPages mode={currentPage} onNavigate={handleNavigate} />}
      </main>

      <Footer
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
