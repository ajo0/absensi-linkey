import { useEffect, useState, type FormEvent } from 'react';
import { Activity, AlertTriangle, Check, CheckCircle2, Copy, ExternalLink, Loader2, RotateCcw, X } from 'lucide-react';
import type { SheetsIntegrationMode, SheetsLinks, SheetsTestResult, WebhookSource } from '../types/form.ts';
import { validateAppsScriptWebhookUrl, validateGoogleWorkspaceUrl } from '../utils/formValidation.ts';

interface SheetsSetupModalProps {
  isOpen: boolean;
  integrationMode: SheetsIntegrationMode;
  webhookSource?: WebhookSource;
  sheetUrl?: string;
  scriptUrl?: string;
  onSaveLinks?: (links: SheetsLinks) => Promise<{ ok: boolean; error?: string }>;
  onSaveWebhookUrl?: (webhookUrl: string) => Promise<{ ok: boolean; error?: string }>;
  onTestConnection?: () => Promise<SheetsTestResult>;
  onClose: () => void;
}

const APPS_SCRIPT_SNIPPET = `function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: "linkey-absensi" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);

  if (data.action === "delete" && data.id) {
    var deletedCount = 0;
    if (sheet.getLastRow() > 0) {
      var rows = sheet.getDataRange().getValues();
      var targetId = String(data.id).trim();
      var targetName = String(data.name || "").trim();
      var targetTs = String(data.timestamp || "").trim();
      var firstCell = String(rows[0][0] || "").trim().toLowerCase();
      var hasHeader = firstCell === "timestamp" || firstCell === "waktu" || String(rows[0][1] || "").trim().toLowerCase() === "response id";
      var startRow = hasHeader ? 1 : 0;

      for (var i = rows.length - 1; i >= startRow; i--) {
        var matchedById = false;
        for (var c = 0; c < rows[i].length; c++) {
          if (String(rows[i][c]).trim() === targetId) {
            matchedById = true;
            break;
          }
        }
        var matchedFallback =
          !matchedById &&
          targetName &&
          targetTs &&
          String(rows[i][0]).trim() === targetTs &&
          String(rows[i][2]).trim() === targetName;

        if (matchedById || matchedFallback) {
          sheet.deleteRow(i + 1);
          deletedCount++;
        }
      }
    }
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, deleted: deletedCount > 0, deletedCount: deletedCount }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Timestamp", "Response ID", "Name", "NIM", "Univ", "Kelas", "Kesan & Pesan"]);
  }
  sheet.appendRow([
    data.timestamp || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d, yyyy, h:mm a"),
    data.id || "",
    data.name || "",
    data.nim || "",
    data.univ || "",
    data.kelas || "",
    data.kesanPesan || ""
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function SheetsSetupModal({
  isOpen,
  integrationMode,
  webhookSource = 'none',
  sheetUrl = '',
  scriptUrl = '',
  onSaveLinks,
  onSaveWebhookUrl,
  onTestConnection,
  onClose,
}: SheetsSetupModalProps) {
  const [copied, setCopied] = useState(false);
  const [draftSheetUrl, setDraftSheetUrl] = useState(sheetUrl);
  const [draftScriptUrl, setDraftScriptUrl] = useState(scriptUrl);
  const [isSavingLinks, setIsSavingLinks] = useState(false);
  const [linksMessage, setLinksMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [draftWebhookUrl, setDraftWebhookUrl] = useState('');
  const [isSavingWebhook, setIsSavingWebhook] = useState(false);
  const [webhookMessage, setWebhookMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<SheetsTestResult | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftSheetUrl(sheetUrl);
      setDraftScriptUrl(scriptUrl);
    }
  }, [isOpen, sheetUrl, scriptUrl]);

  useEffect(() => {
    if (isOpen) {
      setLinksMessage(null);
      setWebhookMessage(null);
      setDraftWebhookUrl('');
      setConnectionResult(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!onSaveLinks) return;

    const sheetCheck = validateGoogleWorkspaceUrl(draftSheetUrl, 'sheet');
    if (!sheetCheck.valid) {
      setLinksMessage({ type: 'error', text: sheetCheck.error || 'Link Google Sheet tidak valid.' });
      return;
    }
    const scriptCheck = validateGoogleWorkspaceUrl(draftScriptUrl, 'script');
    if (!scriptCheck.valid) {
      setLinksMessage({ type: 'error', text: scriptCheck.error || 'Link Apps Script tidak valid.' });
      return;
    }

    setIsSavingLinks(true);
    setLinksMessage(null);
    const result = await onSaveLinks({
      sheetUrl: sheetCheck.normalized,
      scriptUrl: scriptCheck.normalized,
    });
    setIsSavingLinks(false);

    if (!result.ok) {
      setLinksMessage({
        type: 'error',
        text: result.error || 'Tidak dapat menyimpan tautan saat ini.',
      });
      return;
    }

    setLinksMessage({
      type: 'success',
      text: 'Tautan Google Sheet & Apps Script berhasil disimpan.',
    });
  };

  const handleSaveWebhook = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!onSaveWebhookUrl) return;

    const check = validateAppsScriptWebhookUrl(draftWebhookUrl);
    if (!check.valid || !check.normalized) {
      setWebhookMessage({
        type: 'error',
        text:
          check.error ||
          'Masukkan URL deployment Web App yang berakhiran /exec.',
      });
      return;
    }

    setIsSavingWebhook(true);
    setWebhookMessage(null);
    const result = await onSaveWebhookUrl(check.normalized);
    setIsSavingWebhook(false);

    if (!result.ok) {
      setWebhookMessage({
        type: 'error',
        text: result.error || 'Tidak dapat menyimpan URL Webhook saat ini.',
      });
      return;
    }

    setDraftWebhookUrl('');
    if (onTestConnection) {
      setWebhookMessage({
        type: 'success',
        text: 'URL Webhook aktif diperbarui di server. Menguji koneksi...',
      });
      setIsTestingConnection(true);
      const testRes = await onTestConnection();
      setConnectionResult(testRes);
      setIsTestingConnection(false);
      setWebhookMessage({
        type: testRes.ok ? 'success' : 'error',
        text: testRes.ok
          ? 'URL Webhook aktif diperbarui dan lolos uji koneksi.'
          : 'URL Webhook disimpan, namun uji koneksi masih gagal (lihat detail di atas).',
      });
    } else {
      setWebhookMessage({
        type: 'success',
        text: 'URL Webhook aktif diperbarui di server.',
      });
    }
  };

  const handleResetWebhook = async () => {
    if (!onSaveWebhookUrl) return;
    setIsSavingWebhook(true);
    setWebhookMessage(null);
    const result = await onSaveWebhookUrl('');
    setIsSavingWebhook(false);
    if (!result.ok) {
      setWebhookMessage({
        type: 'error',
        text: result.error || 'Gagal mereset URL Webhook.',
      });
      return;
    }
    setWebhookMessage({
      type: 'success',
      text: 'Pengaturan webhook dikembalikan ke Secrets server.',
    });
    if (onTestConnection) {
      setIsTestingConnection(true);
      const testRes = await onTestConnection();
      setConnectionResult(testRes);
      setIsTestingConnection(false);
    }
  };

  const sheetPreviewValid =
    draftSheetUrl.trim().length > 0 && validateGoogleWorkspaceUrl(draftSheetUrl, 'sheet').valid;
  const scriptPreviewValid =
    draftScriptUrl.trim().length > 0 && validateGoogleWorkspaceUrl(draftScriptUrl, 'script').valid;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 z-10">
          <h2 id="sheets-modal-title" className="font-display text-lg font-bold text-slate-900">
            Integrasi Google Sheets &amp; Apps Script
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog pengaturan"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-600 leading-relaxed">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Mode Integrasi Aktif</p>
                <p className="font-semibold text-slate-900">
                  {integrationMode === 'sheets_api'
                    ? 'Google Sheets API v4 (Service Account)'
                    : integrationMode === 'apps_script'
                      ? 'Google Apps Script Web App'
                      : 'Spreadsheet Respons Lokal Bawaan'}
                </p>
              </div>
              {onTestConnection && (
                <button
                  type="button"
                  onClick={async () => {
                    setIsTestingConnection(true);
                    const result = await onTestConnection();
                    setConnectionResult(result);
                    setIsTestingConnection(false);
                  }}
                  disabled={isTestingConnection}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-blue-800 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isTestingConnection ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Menguji...</span>
                    </>
                  ) : (
                    <>
                      <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cek Koneksi</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Peserta tidak perlu login—server langsung menangani penyimpanan data ke spreadsheet.
            </p>
            {connectionResult && (
              <div
                role={connectionResult.ok ? 'status' : 'alert'}
                className={`rounded-lg border px-3 py-2.5 text-xs flex items-start gap-2 ${
                  !connectionResult.ok
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : connectionResult.needsScriptUpdate
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {connectionResult.ok && !connectionResult.needsScriptUpdate ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      connectionResult.ok ? 'text-amber-600' : 'text-red-600'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{connectionResult.message}</span>
              </div>
            )}

            {onSaveWebhookUrl && integrationMode !== 'sheets_api' && (
              <form
                onSubmit={(e) => void handleSaveWebhook(e)}
                className="pt-3 border-t border-slate-200/80 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="admin-webhook-url" className="text-xs font-medium text-slate-700">
                    Perbarui URL Webhook Apps Script (<code className="font-mono-tabular">/exec</code>)
                  </label>
                  <span className="text-[11px] font-medium text-slate-500">
                    {webhookSource === 'admin'
                      ? 'Sumber aktif: Pengaturan Admin'
                      : webhookSource === 'env'
                        ? 'Sumber aktif: Secrets Server'
                        : 'Belum diatur'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="admin-webhook-url"
                    type="url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={draftWebhookUrl}
                    onChange={(e) => setDraftWebhookUrl(e.target.value)}
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={isSavingWebhook || !draftWebhookUrl.trim()}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isSavingWebhook ? 'Menyimpan...' : 'Simpan & Uji'}
                  </button>
                  {webhookSource === 'admin' && (
                    <button
                      type="button"
                      disabled={isSavingWebhook}
                      onClick={() => void handleResetWebhook()}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset ke Secret</span>
                    </button>
                  )}
                </div>
                {webhookMessage && (
                  <p
                    role={webhookMessage.type === 'error' ? 'alert' : 'status'}
                    className={`text-xs font-medium ${
                      webhookMessage.type === 'error' ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {webhookMessage.text}
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Saved Quick Links for Admin */}
          <form
            onSubmit={(e) => void handleSave(e)}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-semibold text-slate-900 text-sm">
                Tautan Cepat Admin (Sheet &amp; Apps Script)
              </h3>
              <a
                href={scriptPreviewValid ? draftScriptUrl.trim() : 'https://script.google.com/home'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
              >
                <span>Buka Apps Script</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div>
              <label htmlFor="admin-sheet-url" className="block text-xs font-medium text-slate-700">
                Link Google Sheet
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="admin-sheet-url"
                  type="url"
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  value={draftSheetUrl}
                  onChange={(e) => setDraftSheetUrl(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 py-1.5 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {sheetPreviewValid && (
                  <a
                    href={draftSheetUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="admin-script-url" className="block text-xs font-medium text-slate-700">
                Link Google Apps Script
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="admin-script-url"
                  type="url"
                  placeholder="https://script.google.com/home/projects/..."
                  value={draftScriptUrl}
                  onChange={(e) => setDraftScriptUrl(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 py-1.5 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {scriptPreviewValid && (
                  <a
                    href={draftScriptUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            {linksMessage && (
              <p
                role={linksMessage.type === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium ${
                  linksMessage.type === 'error' ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {linksMessage.text}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingLinks}
                className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSavingLinks ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Tautan</span>
                )}
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <h3 className="font-display font-semibold text-slate-900">
              Opsi 1: Webhook Google Apps Script (Paling Cepat)
            </h3>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Buka Google Sheet milikmu lalu pilih <strong>Extensions → Apps Script</strong>.
              </li>
              <li>
                Tempel skrip di bawah ini, lalu deploy sebagai <strong>Web app</strong> dengan akses
                diatur ke <strong>Anyone</strong>.
              </li>
              <li>
                Tambahkan URL <code className="font-mono-tabular text-xs bg-slate-100 px-1.5 py-0.5 rounded">https://script.google.com/.../exec</code> yang dihasilkan ke{' '}
                <code className="font-mono-tabular text-xs bg-slate-100 px-1.5 py-0.5 rounded">GOOGLE_APPS_SCRIPT_URL</code> di environment variables / Secrets.
              </li>
              <li>
                Jika sebelumnya sudah deploy versi lama, pilih <strong>Deploy → Manage deployments → Edit → New version</strong> agar penghapusan data dari Admin ikut terhapus di Google Sheet.
              </li>
            </ol>

            <div className="relative mt-2">
              <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 text-xs font-mono-tabular overflow-x-auto leading-relaxed">
                <code>{APPS_SCRIPT_SNIPPET}</code>
              </pre>
              <button
                type="button"
                onClick={handleCopy}
                className="absolute top-2.5 right-2.5 min-h-[34px] px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin skrip</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h3 className="font-display font-semibold text-slate-900">
              Opsi 2: Google Sheets API v4 Langsung (Service Account)
            </h3>
            <p>
              Untuk sinkronisasi baca-tulis dua arah dengan Google Sheets, bagikan spreadsheet ke
              email Google Cloud Service Account (akses Editor) lalu atur{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 px-1.5 py-0.5 rounded">GOOGLE_SPREADSHEET_ID</code>,{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 px-1.5 py-0.5 rounded">GOOGLE_SERVICE_ACCOUNT_EMAIL</code>, dan{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 px-1.5 py-0.5 rounded">GOOGLE_PRIVATE_KEY</code> di environment variables server.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
