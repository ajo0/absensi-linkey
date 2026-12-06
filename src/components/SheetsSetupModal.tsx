import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { SheetsIntegrationMode } from '../types/form.ts';

interface SheetsSetupModalProps {
  isOpen: boolean;
  integrationMode: SheetsIntegrationMode;
  onClose: () => void;
}

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);

  if (data.action === "delete" && data.id) {
    var rows = sheet.getDataRange().getValues();
    for (var i = rows.length - 1; i >= 1; i--) {
      if (String(rows[i][1]).trim() === String(data.id).trim()) {
        sheet.deleteRow(i + 1);
        break;
      }
    }
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, deleted: true }))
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
  onClose,
}: SheetsSetupModalProps) {
  const [copied, setCopied] = useState(false);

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
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <h2 id="sheets-modal-title" className="font-display text-lg font-bold text-slate-900">
            Integrasi Google Sheets Tanpa Login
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
          <p>
            Mode aktif:{' '}
            <span className="font-semibold text-slate-900">
              {integrationMode === 'sheets_api'
                ? 'Google Sheets API v4 (Service Account)'
                : integrationMode === 'apps_script'
                  ? 'Google Apps Script Web App'
                  : 'Spreadsheet Respons Lokal Bawaan'}
            </span>
            . Peserta tidak perlu login—server langsung menangani penyimpanan data ke spreadsheet.
          </p>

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
