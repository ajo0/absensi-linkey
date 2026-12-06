import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import type { AdminLoginResponse, AdminStatusResponse } from '../types/form.ts';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onBackToForm: () => void;
}

export function AdminAuthGate({ onAuthenticated, onBackToForm }: AdminAuthGateProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) {
          throw new Error('Gagal memeriksa status admin');
        }
        const data = (await res.json()) as AdminStatusResponse;
        if (active) {
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } catch {
        if (active) {
          setError('Tidak dapat terhubung ke layanan autentikasi admin.');
        }
      } finally {
        if (active) {
          setStatusLoading(false);
        }
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (password.trim().length < 6) {
        setError('Kata sandi admin minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    } else if (password.length === 0) {
      setError('Harap masukkan kata sandi admin.');
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as Partial<AdminLoginResponse> & { error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Autentikasi gagal. Silakan coba lagi.');
        return;
      }

      onAuthenticated(data.token);
    } catch {
      setError('Terjadi gangguan jaringan saat masuk. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[440px] mx-auto w-full mt-4 sm:mt-8">
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="h-2 bg-blue-700" aria-hidden="true" />
        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {needsSetup ? 'Atur Kata Sandi Admin' : 'Masuk Admin'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                {needsSetup
                  ? 'Buat kata sandi untuk melindungi spreadsheet respons.'
                  : 'Masukkan kata sandi untuk melihat dan mengekspor respons.'}
              </p>
            </div>
          </div>

          {statusLoading ? (
            <div className="mt-6 space-y-3">
              <div className="h-11 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-medium text-slate-800"
                >
                  {needsSetup ? 'Kata Sandi Admin Baru' : 'Kata Sandi Admin'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    placeholder={needsSetup ? 'Minimal 6 karakter' : 'Masukkan kata sandi admin'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-base sm:text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="admin-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ulangi kata sandi admin"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{needsSetup ? 'Menyimpan kata sandi...' : 'Sedang masuk...'}</span>
                  </>
                ) : (
                  <span>{needsSetup ? 'Buat Kata Sandi Admin' : 'Masuk'}</span>
                )}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 text-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBackToForm();
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              Kembali ke form absensi
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
