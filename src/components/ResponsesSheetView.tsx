import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FormSubmission, SheetsIntegrationMode } from '../types/form.ts';
import { filterSubmissions, formatReadableTimestamp } from '../utils/formValidation.ts';

interface ResponsesSheetViewProps {
  submissions: FormSubmission[];
  isLoading: boolean;
  isExporting: boolean;
  error: string | null;
  deleteNotice?: { type: 'success' | 'warning'; message: string } | null;
  integrationMode: SheetsIntegrationMode;
  sheetTabName?: string;
  sheetUrl?: string;
  scriptUrl?: string;
  onRefresh: () => void;
  onExportCsv: () => void;
  onDeleteSubmission: (id: string) => Promise<void>;
  onDismissDeleteNotice?: () => void;
  onOpenSetup: () => void;
}

export function ResponsesSheetView({
  submissions,
  isLoading,
  isExporting,
  error,
  deleteNotice,
  integrationMode,
  sheetTabName,
  sheetUrl,
  scriptUrl,
  onRefresh,
  onExportCsv,
  onDeleteSubmission,
  onDismissDeleteNotice,
  onOpenSetup,
}: ResponsesSheetViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FormSubmission | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filtered = useMemo(
    () => filterSubmissions(submissions, searchQuery),
    [submissions, searchQuery]
  );

  const integrationText =
    integrationMode === 'sheets_api'
      ? `Terhubung ke Google Sheets${sheetTabName ? ` (${sheetTabName})` : ''}`
      : integrationMode === 'apps_script'
        ? 'Terhubung melalui Google Apps Script'
        : 'Spreadsheet respons lokal · Siap dihubungkan ke Google Sheet';

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteSubmission(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4">
      {/* Toolbar Card */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Spreadsheet Respons
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              <span className="font-mono-tabular font-medium text-slate-700">
                {submissions.length}
              </span>{' '}
              respons
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{integrationText}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              disabled={isExporting || submissions.length === 0}
              className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>{isExporting ? 'Mengekspor...' : 'Ekspor CSV'}</span>
            </button>

            {sheetUrl && (
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Buka Sheet</span>
              </a>
            )}

            <a
              href={scriptUrl || 'https://script.google.com/home'}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Code2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Buka Script</span>
            </a>

            <button
              type="button"
              onClick={onOpenSetup}
              className="min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100/80 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Link Sheet &amp; Script</span>
            </button>
          </div>
        </div>

        {/* Search Filter */}
        <div className="mt-4 pt-4 border-t border-slate-100">
          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="responses-search" className="sr-only">
              Cari respons
            </label>
            <input
              id="responses-search"
              type="search"
              placeholder="Cari berdasarkan nama, NIM, univ, kelas, atau kesan & pesan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery('')}
                className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Google Sheets Delete Sync Notice */}
      {deleteNotice && (
        <div
          role={deleteNotice.type === 'warning' ? 'alert' : 'status'}
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm ${
            deleteNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {deleteNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{deleteNotice.message}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {deleteNotice.type === 'warning' && (
              <button
                type="button"
                onClick={onOpenSetup}
                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100/70 rounded-lg whitespace-nowrap cursor-pointer"
              >
                Pengaturan Sheet
              </button>
            )}
            {onDismissDeleteNotice && (
              <button
                type="button"
                onClick={onDismissDeleteNotice}
                aria-label="Tutup pemberitahuan"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && submissions.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            {searchQuery ? 'Tidak ada respons yang cocok' : 'Belum ada respons tercatat'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {searchQuery
              ? 'Coba hapus atau ubah kata kunci pencarian untuk melihat semua data.'
              : 'Data absensi peserta akan muncul di sini setelah dikirim melalui form.'}
          </p>
          {searchQuery && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Hapus pencarian
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Spreadsheet Table */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-12 font-mono-tabular">#</th>
                    <th className="py-3 px-4">Nama</th>
                    <th className="py-3 px-4">NIM</th>
                    <th className="py-3 px-4">Univ</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Kesan &amp; Pesan</th>
                    <th className="py-3 px-4">Dikirim</th>
                    <th className="py-3 px-4 text-right">ID</th>
                    <th className="py-3 px-4 text-right w-20">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{item.name}</td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-700">
                        {item.nim || <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {item.univ || <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {item.kelas || <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs">
                        {item.kesanPesan ? (
                          <p className="line-clamp-2 whitespace-pre-line break-words">
                            {item.kesanPesan}
                          </p>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                        {formatReadableTimestamp(item.timestamp)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 text-right whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus respons dari ${item.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      {item.name}
                    </h2>
                    <span className="font-mono-tabular text-xs text-slate-400">{item.id}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Hapus respons dari ${item.name}`}
                    className="min-h-[44px] min-w-[44px] -mr-1.5 -mt-1.5 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-slate-400">NIM</dt>
                    <dd className="mt-0.5 font-mono-tabular text-slate-800">
                      {item.nim || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Kelas</dt>
                    <dd className="mt-0.5 text-slate-800">{item.kelas || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">Univ</dt>
                    <dd className="mt-0.5 text-slate-800">{item.univ || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">Kesan &amp; Pesan</dt>
                    <dd className="mt-0.5 text-slate-800 whitespace-pre-line break-words">
                      {item.kesanPesan || '—'}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] font-mono-tabular text-slate-400">
                  Dikirim {formatReadableTimestamp(item.timestamp)}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-sm w-full p-6">
            <h2 id="delete-dialog-title" className="font-display text-lg font-semibold text-slate-900">
              Hapus respons?
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Apakah kamu yakin ingin menghapus respons dari{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.name}</span>{' '}
              (<span className="font-mono-tabular text-xs">{deleteTarget.id}</span>)? Tindakan ini
              tidak dapat dibatalkan.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[42px] px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <span>Hapus</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
