import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { AdminAuthGate } from './components/AdminAuthGate.tsx';
import { Header } from './components/Header.tsx';
import { RegistrationForm } from './components/RegistrationForm.tsx';
import { ResponsesSheetView } from './components/ResponsesSheetView.tsx';
import { SheetsSetupModal } from './components/SheetsSetupModal.tsx';
import { SubmissionSuccess } from './components/SubmissionSuccess.tsx';
import type {
  FormSubmission,
  SheetsIntegrationMode,
  SubmissionsApiResponse,
} from './types/form.ts';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [lastSubmission, setLastSubmission] = useState<FormSubmission | null>(null);

  // In-memory admin Bearer token (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [integrationMode, setIntegrationMode] = useState<SheetsIntegrationMode>('local_sheet');
  const [sheetTabName, setSheetTabName] = useState<string | undefined>(undefined);
  const [isLoadingResponses, setIsLoadingResponses] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [responsesError, setResponsesError] = useState<string | null>(null);
  const [isSetupOpen, setIsSetupOpen] = useState(false);

  const isAdminRoute = isAdminPath(pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
      setPathname(nextPath);
    }
    if (nextPath === '/') {
      setLastSubmission(null);
    }
  }, []);

  const loadSubmissions = useCallback(async (token: string) => {
    setIsLoadingResponses(true);
    setResponsesError(null);
    try {
      const res = await fetch('/api/submissions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) {
        throw new Error('Gagal memuat respons');
      }
      const data = (await res.json()) as SubmissionsApiResponse;
      setSubmissions(data.submissions ?? []);
      setIntegrationMode(data.integrationMode ?? 'local_sheet');
      setSheetTabName(data.sheetTabName);
    } catch {
      setResponsesError('Tidak dapat memuat data respons spreadsheet saat ini.');
    } finally {
      setIsLoadingResponses(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminRoute && adminToken) {
      void loadSubmissions(adminToken);
    }
  }, [isAdminRoute, adminToken, loadSubmissions]);

  const handleExportCsv = async () => {
    if (!adminToken) return;
    setIsExportingCsv(true);
    setResponsesError(null);
    try {
      const res = await fetch('/api/submissions/export', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) {
        throw new Error('Ekspor gagal');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'linkey-absensi-respons.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setResponsesError('Tidak dapat mengekspor CSV saat ini.');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    if (!adminToken) return;
    setResponsesError(null);
    try {
      const res = await fetch(`/api/submissions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Gagal menghapus');
      }
      setSubmissions((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setResponsesError(
        err instanceof Error ? err.message : 'Tidak dapat menghapus respons saat ini.'
      );
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setSubmissions([]);
    setIsSetupOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen flex flex-col text-slate-900 ${
          isAdminRoute ? 'bg-[#F3F5F8]' : 'studio-grid-bg'
        }`}
      >
        <Header
          isAdminRoute={isAdminRoute}
          isAdminAuthenticated={Boolean(adminToken)}
          onNavigate={navigate}
          onOpenSetup={() => setIsSetupOpen(true)}
          onLogout={handleLogout}
        />

        <main id="top" className="flex-1 px-3 sm:px-6 py-3 sm:py-8 overflow-x-hidden">
          {!isAdminRoute ? (
            <AnimatePresence mode="wait">
              {lastSubmission ? (
                <SubmissionSuccess
                  key="success-view"
                  submission={lastSubmission}
                  onSubmitAnother={() => setLastSubmission(null)}
                />
              ) : (
                <RegistrationForm
                  key="form-view"
                  onSuccess={(sub) => setLastSubmission(sub)}
                />
              )}
            </AnimatePresence>
          ) : !adminToken ? (
            <AdminAuthGate
              onAuthenticated={(token) => setAdminToken(token)}
              onBackToForm={() => navigate('/')}
            />
          ) : (
            <ResponsesSheetView
              submissions={submissions}
              isLoading={isLoadingResponses}
              isExporting={isExportingCsv}
              error={responsesError}
              integrationMode={integrationMode}
              sheetTabName={sheetTabName}
              onRefresh={() => void loadSubmissions(adminToken)}
              onExportCsv={() => void handleExportCsv()}
              onDeleteSubmission={handleDeleteSubmission}
              onOpenSetup={() => setIsSetupOpen(true)}
            />
          )}
        </main>

        <footer className="py-4 pb-[max(1rem,env(safe-area-inset-bottom))] px-4 text-center text-xs text-slate-500">
          <span>Linkey Absensi · Form Absensi Peserta</span>
        </footer>

        {isAdminRoute && adminToken && (
          <SheetsSetupModal
            isOpen={isSetupOpen}
            integrationMode={integrationMode}
            onClose={() => setIsSetupOpen(false)}
          />
        )}
      </div>
    </MotionConfig>
  );
}
