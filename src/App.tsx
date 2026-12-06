import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { AdminAuthGate } from './components/AdminAuthGate.tsx';
import { Header } from './components/Header.tsx';
import { RegistrationForm } from './components/RegistrationForm.tsx';
import { ResponsesSheetView } from './components/ResponsesSheetView.tsx';
import { SheetsSetupModal } from './components/SheetsSetupModal.tsx';
import { SubmissionSuccess } from './components/SubmissionSuccess.tsx';
import type {
  DeleteSubmissionApiResponse,
  FormSubmission,
  SheetsIntegrationMode,
  SheetsLinks,
  SheetsTestResult,
  SubmissionsApiResponse,
  WebhookSource,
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
  const [webhookSource, setWebhookSource] = useState<WebhookSource>('none');
  const [sheetTabName, setSheetTabName] = useState<string | undefined>(undefined);
  const [sheetUrl, setSheetUrl] = useState('');
  const [scriptUrl, setScriptUrl] = useState('');
  const [isLoadingResponses, setIsLoadingResponses] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [responsesError, setResponsesError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<{
    type: 'success' | 'warning';
    message: string;
  } | null>(null);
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
      setWebhookSource(data.webhookSource ?? 'none');
      setSheetTabName(data.sheetTabName);
      setSheetUrl(data.sheetUrl ?? '');
      setScriptUrl(data.scriptUrl ?? '');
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
    setDeleteNotice(null);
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
      const data = (await res.json().catch(() => ({}))) as Partial<DeleteSubmissionApiResponse>;
      setSubmissions((prev) => prev.filter((item) => item.id !== id));

      if (integrationMode !== 'local_sheet') {
        if (data.syncedDeletion) {
          setDeleteNotice({
            type: 'success',
            message: 'Respons berhasil dihapus dari daftar admin dan Google Sheets.',
          });
        } else {
          setDeleteNotice({
            type: 'warning',
            message:
              data.syncWarning ||
              'Dihapus dari daftar admin, namun baris tidak ditemukan atau skrip Google Sheets belum mendukung hapus otomatis.',
          });
        }
      }
    } catch (err) {
      setResponsesError(
        err instanceof Error ? err.message : 'Tidak dapat menghapus respons saat ini.'
      );
    }
  };

  const handleSaveSheetsLinks = async (nextLinks: SheetsLinks): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return { ok: false, error: 'Sesi admin berakhir.' };
    }
    try {
      const res = await fetch('/api/admin/sheets-links', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextLinks),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return { ok: false, error: 'Sesi admin berakhir. Silakan masuk kembali.' };
      }
      const data = (await res.json().catch(() => ({}))) as Partial<SheetsLinks> & { error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Gagal menyimpan tautan.' };
      }
      setSheetUrl(data.sheetUrl ?? '');
      setScriptUrl(data.scriptUrl ?? '');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Terjadi gangguan jaringan saat menyimpan tautan.' };
    }
  };

  const handleTestSheetsConnection = async (): Promise<SheetsTestResult> => {
    if (!adminToken) {
      return { ok: false, mode: integrationMode, message: 'Sesi admin berakhir.' };
    }
    try {
      const res = await fetch('/api/admin/sheets-test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return {
          ok: false,
          mode: integrationMode,
          message: 'Sesi admin berakhir. Silakan masuk kembali.',
        };
      }
      const data = (await res.json().catch(() => ({}))) as Partial<SheetsTestResult>;
      if (data.webhookSource) {
        setWebhookSource(data.webhookSource);
      }
      return {
        ok: Boolean(data.ok),
        mode: data.mode ?? integrationMode,
        message:
          data.message || 'Tidak dapat memverifikasi respons server Google Sheets / Apps Script.',
        needsScriptUpdate: Boolean(data.needsScriptUpdate),
        webhookSource: data.webhookSource,
      };
    } catch {
      return {
        ok: false,
        mode: integrationMode,
        message: 'Terjadi gangguan jaringan saat menguji koneksi.',
      };
    }
  };

  const handleSaveWebhookUrl = async (
    webhookUrl: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!adminToken) {
      return { ok: false, error: 'Sesi admin berakhir.' };
    }
    try {
      const res = await fetch('/api/admin/webhook-url', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ webhookUrl }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return { ok: false, error: 'Sesi admin berakhir. Silakan masuk kembali.' };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        webhookSource?: WebhookSource;
        integrationMode?: SheetsIntegrationMode;
      };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Gagal menyimpan URL Webhook.' };
      }
      if (data.webhookSource) {
        setWebhookSource(data.webhookSource);
      }
      if (data.integrationMode) {
        setIntegrationMode(data.integrationMode);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Terjadi gangguan jaringan saat menyimpan URL Webhook.' };
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setSubmissions([]);
    setSheetUrl('');
    setScriptUrl('');
    setWebhookSource('none');
    setDeleteNotice(null);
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
              deleteNotice={deleteNotice}
              integrationMode={integrationMode}
              sheetTabName={sheetTabName}
              sheetUrl={sheetUrl}
              scriptUrl={scriptUrl}
              onRefresh={() => void loadSubmissions(adminToken)}
              onExportCsv={() => void handleExportCsv()}
              onDeleteSubmission={handleDeleteSubmission}
              onDismissDeleteNotice={() => setDeleteNotice(null)}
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
            webhookSource={webhookSource}
            sheetUrl={sheetUrl}
            scriptUrl={scriptUrl}
            onSaveLinks={handleSaveSheetsLinks}
            onSaveWebhookUrl={handleSaveWebhookUrl}
            onTestConnection={handleTestSheetsConnection}
            onClose={() => setIsSetupOpen(false)}
          />
        )}
      </div>
    </MotionConfig>
  );
}
