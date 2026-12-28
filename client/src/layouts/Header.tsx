import { useAuthStore, useUIStore } from '@/store';
import { BRAND } from '@/lib/brand';
import { getInitials } from '@/lib/utils';
import {
  Menu,
  Sun,
  Moon,
  Monitor,
  LogOut,
  Bell,
  Search,
  User,
  Settings,
  Calendar,
  ChevronDown,
  Building2,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '@/lib/api-client';
import { showToast } from '@/lib/toast';

export default function Header() {
  const { user, logout } = useAuthStore();
  const {
    toggleSidebar,
    setSidebarMobileOpen,
    theme,
    setTheme,
    academicYear,
    academicYearId,
    setAcademicYear,
    setAcademicYearId,
    activeBrandId,
  } = useUIStore();
  const activeVertical = BRAND.verticals.find((v) => v.id === activeBrandId) || BRAND.verticals[0];

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = activeVertical.systemTitle;
    }
  }, [activeVertical.systemTitle]);
  const [showProfile, setShowProfile] = useState(false);
  const [academicYears, setAcademicYears] = useState<Array<{ id: string; label: string; isCurrent?: boolean }>>([]);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchYears = async () => {
      try {
        const res = await apiClient.get('/lookups/academic-years');
        if (res.data.success && res.data.data?.length > 0) {
          const list = res.data.data;
          setAcademicYears(list);

          if (!academicYear || !academicYearId) {
            const current = list.find((y: any) => y.isCurrent) || list[0];
            if (current) {
              setAcademicYear(current.label);
              setAcademicYearId(current.id);
            }
          }
        }
      } catch (err) {
        console.warn('Failed to load academic years in Header');
      }
    };
    fetchYears();
  }, [academicYear, academicYearId, setAcademicYear, setAcademicYearId]);

  const handleAcademicYearChange = (newId: string) => {
    const selected = academicYears.find((y) => y.id === newId);
    if (!selected) return;
    setAcademicYear(selected.label);
    setAcademicYearId(selected.id);
    showToast(`Academic Year switched to ${selected.label}`, 'success');
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const cycleTheme = () => {
    const themes: ('light' | 'dark' | 'system')[] = ['light', 'dark', 'system'];
    const idx = themes.indexOf(theme);
    setTheme(themes[(idx + 1) % themes.length]);
  };

  // Role display helper: format super_admin / school_admin as Admin
  const displayRole = user?.role === 'SUPER_ADMIN' || user?.role === 'SCHOOL_ADMIN'
    ? 'Admin'
    : (user?.role?.replace(/_/g, ' ') || 'Admin');

  return (
    <header className="h-18 shrink-0 border-b border-[#282c35] bg-[#1a1d24] text-white z-50 flex items-center justify-between px-3 md:px-4 gap-3 select-none shadow-md">
      {/* Left: Sidebar Toggles + SUNOIAKIDS Logo Badge + System Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Mobile Toggle */}
        <button
          onClick={() => { toggleSidebar(); setSidebarMobileOpen(true); }}
          className="lg:hidden p-1.5 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors shrink-0"
          title="Toggle Navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Desktop Sidebar Toggle */}
        <button
          onClick={toggleSidebar}
          className="hidden lg:flex p-1.5 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors shrink-0"
          title="Toggle Sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Brand Logo + System Title (theme-aware per selected brand) */}
        <Link to="/dashboard" className="flex items-center gap-3 min-w-0">
          <div
            className={`px-2.5 py-1 rounded-[5px] shadow-sm flex items-center justify-center border shrink-0 select-none ${
              activeVertical.code === 'SWS'
                ? 'bg-white border-white/20'
                : 'bg-[#111318] border-white/15'
            }`}
          >
            <img
              src={('logoDarkSrc' in activeVertical && activeVertical.logoDarkSrc) ? activeVertical.logoDarkSrc : activeVertical.logoSrc}
              alt={activeVertical.name}
              className="h-11 sm:h-12 w-auto max-w-[170px] object-contain"
            />
          </div>
          <span className="text-[#eab308] font-bold text-xs sm:text-[13px] md:text-sm tracking-wide sm:tracking-wider uppercase truncate select-none drop-shadow-xs">
            {activeVertical.systemTitle}
          </span>
        </Link>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Search */}
        <div className="hidden 2xl:flex items-center gap-2 bg-[#222630] rounded-md px-3 py-1.5 w-48 border border-[#323846] text-slate-200 focus-within:border-amber-400/50 transition-colors">
          <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Search..."
            className="bg-transparent text-xs text-white outline-none w-full placeholder:text-slate-400"
          />
        </div>

        {/* Franchise Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#222630] text-amber-300 text-xs font-semibold border border-amber-500/30 shadow-xs">
          <Building2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>Franchisee: <strong className="text-white font-bold">{activeVertical.franchiseCenter}</strong></span>
        </div>

        {/* Academic Year Global Selector */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#222630] text-emerald-300 text-xs font-semibold border border-emerald-500/30 shadow-xs"
          title="Switch active Academic Year"
        >
          <Calendar className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span className="text-emerald-300">AY:</span>
          {academicYears.length > 0 ? (
            <select
              aria-label="Select Academic Year"
              value={academicYearId || academicYears[0]?.id || ''}
              onChange={(e) => handleAcademicYearChange(e.target.value)}
              className="no-dark-override bg-transparent text-white font-bold text-xs outline-none cursor-pointer pr-1"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id} className="bg-[#1a1d24] text-white">
                  {y.label}
                </option>
              ))}
            </select>
          ) : (
            <strong className="text-white font-bold">{academicYear || 'Apr 26 - May 27'}</strong>
          )}
        </div>

        {/* Theme */}
        <button
          onClick={cycleTheme}
          className="p-1.5 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          title={`Theme: ${theme}`}
        >
          <ThemeIcon className="h-4 w-4" />
        </button>

        {/* Notifications */}
        <button className="p-1.5 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors relative">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[#1a1d24]" />
        </button>

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setShowProfile(!showProfile)}
            className="flex items-center gap-2 pl-2 border-l border-white/10 hover:bg-white/10 rounded-md py-1 pr-1.5 transition-colors"
          >
            <div className="h-7 w-7 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <span className="text-[11px] font-bold text-amber-300">
                {user ? getInitials(`${user.firstName} ${user.lastName}`) : 'A'}
              </span>
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold leading-none text-white">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {displayRole}
              </p>
            </div>
            <ChevronDown className="h-3 w-3 text-slate-400 hidden md:block" />
          </button>

          {showProfile && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-popover border border-border rounded-xl shadow-xl z-50 py-1.5 animate-in fade-in slide-in-from-top-2 duration-200 text-slate-900 dark:text-slate-100">
              <div className="px-3 py-2 border-b border-border mb-1">
                <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[10px] font-semibold text-primary px-1.5 py-0.5 bg-primary/10 rounded">
                    {displayRole}
                  </span>
                  <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200/50">
                    {BRAND.franchiseCode}
                  </span>
                </div>
                {user?.customerId && (
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Customer ID: {user.customerId}
                  </p>
                )}
              </div>
              <Link
                to="/profile"
                onClick={() => setShowProfile(false)}
                className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-accent transition-colors"
              >
                <User className="h-3.5 w-3.5" />
                View Profile
              </Link>
              {(user?.role === 'SUPER_ADMIN' || user?.role === 'SCHOOL_ADMIN') && (
                <Link
                  to="/manage-users"
                  onClick={() => setShowProfile(false)}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-accent transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Manage Users
                </Link>
              )}
              <div className="border-t border-border mt-1 pt-1">
                <button
                  onClick={() => { setShowProfile(false); logout(); }}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm w-full text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );

}
