import { ExternalLink, FileSpreadsheet, LogOut, Table2 } from 'lucide-react';

interface HeaderProps {
  isAdminRoute: boolean;
  isAdminAuthenticated?: boolean;
  onNavigate?: (path: string) => void;
  onOpenSetup?: () => void;
  onLogout?: () => void;
}

export function Header({
  isAdminRoute,
  isAdminAuthenticated = false,
  onNavigate,
  onOpenSetup,
  onLogout,
}: HeaderProps) {
  return (
    <header
      className={`sticky top-0 z-30 ${
        isAdminRoute
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200'
          : 'bg-white/95 backdrop-blur-md border-b-2 border-slate-900'
      }`}
    >
      <div
        className={`${
          isAdminRoute ? 'max-w-6xl' : 'max-w-5xl'
        } mx-auto px-3 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-6`}
      >
        <a
          href={isAdminRoute ? '/admin' : '/'}
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault();
              onNavigate(isAdminRoute ? '/admin' : '/');
            }
          }}
          className="flex items-center gap-2 sm:gap-2.5 text-slate-900 font-display font-bold text-sm sm:text-lg tracking-tight whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md"
        >
          <span
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isAdminRoute
                ? 'bg-blue-700 text-white'
                : 'bg-amber-300 text-slate-900 border-2 border-slate-900 shadow-[2px_2px_0px_#0F172A]'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          </span>
          {isAdminRoute ? (
            <span className="truncate">
              Linkey <span className="hidden sm:inline">Absensi </span>Admin
            </span>
          ) : (
            <span>Linkey Absensi</span>
          )}
        </a>

        {isAdminRoute && (
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/');
                }
              }}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Form Publik</span>
            </a>

            {isAdminAuthenticated && onOpenSetup && (
              <button
                type="button"
                onClick={onOpenSetup}
                className="hidden sm:inline-flex min-h-[38px] px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                <span>API Google Sheet</span>
              </button>
            )}

            {isAdminAuthenticated && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
