import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import {
  AlertCircle,
  ChevronsRight,
  GripVertical,
  Loader2,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import type { FormErrors, FormField, FormSubmission, FormValues } from '../types/form.ts';
import {
  EMPTY_FORM_VALUES,
  hasAnyFormInput,
  validateField,
  validateForm,
} from '../utils/formValidation.ts';
import { getInitials, getPassPalette } from './StudentPassCard.tsx';

interface RegistrationFormProps {
  onSuccess: (submission: FormSubmission) => void;
}

const TEAR_THRESHOLD_PX = 64;

export function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [values, setValues] = useState<FormValues>(EMPTY_FORM_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRipped, setIsRipped] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const nimInputRef = useRef<HTMLInputElement>(null);
  const univInputRef = useRef<HTMLInputElement>(null);
  const kelasInputRef = useRef<HTMLInputElement>(null);
  const kesanInputRef = useRef<HTMLTextAreaElement>(null);
  const ticketContainerRef = useRef<HTMLDivElement>(null);

  const stubX = useMotionValue(0);
  const stubY = useMotionValue(0);
  const stubOpacity = useMotionValue(1);
  const stubRotate = useTransform(stubX, [0, 140], [0, 3.5]);
  const tearProgress = useTransform(stubX, [0, TEAR_THRESHOLD_PX], [0, 1]);

  const palette = getPassPalette(values.name);
  const initials = getInitials(values.name);
  const completedCount = [
    values.name,
    values.nim,
    values.univ,
    values.kelas,
    values.kesanPesan,
  ].filter((v) => v.trim().length > 0).length;

  useEffect(() => {
    // Only auto-focus on desktop so mobile soft keyboard doesn't jump on initial load
    if (window.matchMedia('(min-width: 768px)').matches) {
      nameInputRef.current?.focus();
    }
  }, []);

  const resetStubPosition = () => {
    setIsRipped(false);
    animate(stubX, 0, { type: 'spring', stiffness: 460, damping: 28 });
    animate(stubY, 0, { type: 'spring', stiffness: 460, damping: 28 });
    animate(stubOpacity, 1, { duration: 0.18 });
  };

  const focusFirstError = (nextErrors: FormErrors) => {
    const order: Array<{
      field: FormField;
      ref: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
    }> = [
      { field: 'name', ref: nameInputRef },
      { field: 'nim', ref: nimInputRef },
      { field: 'kelas', ref: kelasInputRef },
      { field: 'univ', ref: univInputRef },
      { field: 'kesanPesan', ref: kesanInputRef },
    ];
    for (const item of order) {
      if (nextErrors[item.field]) {
        item.ref.current?.focus();
        break;
      }
    }
  };

  const handleFieldChange = (field: FormField, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setServerError(null);

    if (touched[field] || submitAttempted || errors[field]) {
      const fieldError = validateField(field, nextValue);
      setErrors((prev) => {
        const updated = { ...prev };
        if (fieldError) {
          updated[field] = fieldError;
        } else {
          delete updated[field];
        }
        return updated;
      });
    }
  };

  const handleFieldBlur = (field: FormField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const fieldError = validateField(field, values[field]);
    setErrors((prev) => {
      const updated = { ...prev };
      if (fieldError) {
        updated[field] = fieldError;
      } else {
        delete updated[field];
      }
      return updated;
    });
  };

  const triggerRipAndSubmit = async () => {
    if (isSubmitting) return;

    setSubmitAttempted(true);
    setServerError(null);

    const shakeTicket = () => {
      if (
        ticketContainerRef.current &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        animate(
          ticketContainerRef.current,
          { x: [0, -6, 6, -4, 4, 0] },
          { duration: 0.34 }
        );
      }
    };

    const validation = validateForm(values);
    if (!validation.valid) {
      setErrors(validation.errors);
      shakeTicket();
      resetStubPosition();
      focusFirstError(validation.errors);
      return;
    }

    setErrors({});
    setIsRipped(true);
    setIsSubmitting(true);

    // Animate bottom ticket stub sliding off horizontally to the right
    animate(stubX, 220, { duration: 0.24, ease: [0.16, 1, 0.3, 1] });
    animate(stubY, 18, { duration: 0.24, ease: [0.16, 1, 0.3, 1] });
    animate(stubOpacity, 0, { duration: 0.22, ease: 'easeOut' });

    let succeeded = false;

    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.normalized),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          setErrors(data.errors as FormErrors);
          shakeTicket();
          focusFirstError(data.errors as FormErrors);
        }
        setServerError(data?.error || 'Tidak dapat mengirim kartumu. Periksa kembali isianmu.');
        resetStubPosition();
        return;
      }

      succeeded = true;
      onSuccess(data.submission as FormSubmission);
    } catch {
      setServerError('Terjadi gangguan jaringan saat menyimpan kartu. Periksa koneksimu lalu coba lagi.');
      resetStubPosition();
    } finally {
      if (!succeeded) {
        setIsSubmitting(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void triggerRipAndSubmit();
  };

  const handleStubDragEnd = () => {
    if (isSubmitting || isRipped) return;
    if (stubX.get() >= TEAR_THRESHOLD_PX) {
      void triggerRipAndSubmit();
    } else {
      resetStubPosition();
    }
  };

  const handleStubKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      void triggerRipAndSubmit();
    }
  };

  const handleClearConfirmed = () => {
    setValues(EMPTY_FORM_VALUES);
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setServerError(null);
    setShowClearConfirm(false);
    resetStubPosition();
  };

  const handleClearClick = () => {
    if (!hasAnyFormInput(values)) {
      handleClearConfirmed();
      return;
    }
    setShowClearConfirm(true);
  };

  const hasErrors = Object.keys(errors).length > 0;
  const hasAnyInput = hasAnyFormInput(values);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16, scale: 0.97 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[460px] sm:max-w-[540px] mx-auto w-full"
    >
      {/* Compact Mobile-First Header Strip */}
      <div className="mb-3 sm:mb-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
            Linkey Check-In Pass
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
            Isi kartumu, lalu geser potongan bawah untuk kirim.
          </p>
        </div>
        <span className="text-[11px] sm:text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span className="text-red-600 font-bold" aria-hidden="true">*</span> Wajib
        </span>
      </div>

      {/* Vertical Ticket Card with Bottom Slide-to-Rip Stub (Android / Phone-First) */}
      <form onSubmit={handleSubmit} noValidate>
        <div
          ref={ticketContainerRef}
          className="flex flex-col relative"
        >
          {/* Main Fillable Pass Body (Top) */}
          <section
            aria-label="Kartu Linkey Check-In Pass"
            className="bg-white border-2 border-b-0 border-slate-900 rounded-t-2xl shadow-[4px_0px_0px_#0F172A] sm:shadow-[6px_0px_0px_#0F172A] flex flex-col overflow-hidden relative z-10"
          >
            {/* Dynamic Top Color Band */}
            <div
              className="px-3.5 sm:px-5 py-3 sm:py-3.5 border-b-2 border-slate-900 flex items-center justify-between gap-2 transition-colors duration-300"
              style={{ backgroundColor: palette.bg }}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border-2 border-slate-900 flex items-center justify-center font-display font-extrabold text-sm sm:text-base shrink-0 bg-white shadow-[2px_2px_0px_#0F172A]"
                  style={{ color: palette.fg }}
                >
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate">
                    LINKEY CHECK-IN PASS
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                    Kartu Absensi
                  </p>
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={handleClearClick}
                  disabled={isSubmitting || !hasAnyInput}
                  aria-label="Hapus isian kartu"
                  className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white/95 hover:bg-white border-2 border-slate-900 rounded-lg shadow-[2px_2px_0px_#0F172A] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>

            {/* Direct Card Inputs */}
            <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-3.5">
              {(serverError || (submitAttempted && hasErrors)) && (
                <div
                  role="alert"
                  className="bg-red-50 border-2 border-red-600 rounded-xl px-3 py-2 flex items-start gap-2 text-xs text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-semibold leading-snug">
                    {serverError || 'Harap isi Nama lengkapmu sebelum menggeser potongan bawah.'}
                  </p>
                </div>
              )}

              {/* 01 · NAMA (Required) */}
              <div>
                <label
                  htmlFor="field-name"
                  className="flex items-center justify-between text-[11px] font-mono-tabular font-semibold text-slate-500"
                >
                  <span>
                    01 · NAMA <span className="text-red-600 font-bold" aria-hidden="true">*</span>
                  </span>
                  <span className="text-blue-700 font-sans font-medium">Wajib</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="field-name"
                  name="name"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'field-name-error' : undefined}
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="test test"
                  value={values.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  onBlur={() => handleFieldBlur('name')}
                  className={`mt-1 w-full min-h-[46px] px-3 py-2 font-display text-base sm:text-lg font-bold text-slate-900 rounded-xl border-2 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-sm sm:placeholder:text-base placeholder:text-slate-400 focus:outline-none ${
                    errors.name
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.name && (
                  <p
                    id="field-name-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              {/* 02 · NIM & 04 · KELAS (Side-by-side compact row on Android & desktop) */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                <div>
                  <label
                    htmlFor="field-nim"
                    className="block text-[11px] font-mono-tabular font-semibold text-slate-500 truncate"
                  >
                    02 · NIM <span className="font-sans font-normal text-slate-400">(Ops)</span>
                  </label>
                  <input
                    ref={nimInputRef}
                    id="field-nim"
                    name="nim"
                    type="text"
                    inputMode="text"
                    enterKeyHint="next"
                    aria-invalid={Boolean(errors.nim)}
                    aria-describedby={errors.nim ? 'field-nim-error' : undefined}
                    placeholder="11261031"
                    value={values.nim}
                    onChange={(e) => handleFieldChange('nim', e.target.value)}
                    onBlur={() => handleFieldBlur('nim')}
                    className={`mt-1 w-full min-h-[46px] px-3 py-2 text-base sm:text-sm font-mono-tabular font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                      errors.nim
                        ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                        : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                    }`}
                  />
                  {errors.nim && (
                    <p
                      id="field-nim-error"
                      role="alert"
                      className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.nim}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="field-kelas"
                    className="block text-[11px] font-mono-tabular font-semibold text-slate-500 truncate"
                  >
                    04 · KELAS <span className="font-sans font-normal text-slate-400">(Ops)</span>
                  </label>
                  <input
                    ref={kelasInputRef}
                    id="field-kelas"
                    name="kelas"
                    type="text"
                    enterKeyHint="next"
                    aria-invalid={Boolean(errors.kelas)}
                    aria-describedby={errors.kelas ? 'field-kelas-error' : undefined}
                    placeholder="15.1b.28"
                    value={values.kelas}
                    onChange={(e) => handleFieldChange('kelas', e.target.value)}
                    onBlur={() => handleFieldBlur('kelas')}
                    className={`mt-1 w-full min-h-[46px] px-3 py-2 text-base sm:text-sm font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                      errors.kelas
                        ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                        : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                    }`}
                  />
                  {errors.kelas && (
                    <p
                      id="field-kelas-error"
                      role="alert"
                      className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.kelas}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* 03 · UNIV */}
              <div>
                <label
                  htmlFor="field-univ"
                  className="block text-[11px] font-mono-tabular font-semibold text-slate-500"
                >
                  03 · UNIV <span className="font-sans font-normal text-slate-400">(Opsional)</span>
                </label>
                <input
                  ref={univInputRef}
                  id="field-univ"
                  name="univ"
                  type="text"
                  autoComplete="organization"
                  enterKeyHint="next"
                  aria-invalid={Boolean(errors.univ)}
                  aria-describedby={errors.univ ? 'field-univ-error' : undefined}
                  placeholder="BSI (Bina Sarana Informatika)"
                  value={values.univ}
                  onChange={(e) => handleFieldChange('univ', e.target.value)}
                  onBlur={() => handleFieldBlur('univ')}
                  className={`mt-1 w-full min-h-[46px] px-3 py-2 text-base sm:text-sm font-medium text-slate-900 rounded-xl border-2 transition-colors placeholder:font-normal placeholder:text-sm placeholder:text-slate-400 focus:outline-none ${
                    errors.univ
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.univ && (
                  <p
                    id="field-univ-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.univ}</span>
                  </p>
                )}
              </div>

              {/* 05 · KESAN & PESAN */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="field-kesan"
                    className="block text-[11px] font-mono-tabular font-semibold text-slate-500"
                  >
                    05 · KESAN &amp; PESAN{' '}
                    <span className="font-sans font-normal text-slate-400">(Opsional)</span>
                  </label>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {values.kesanPesan.length}/500
                  </span>
                </div>
                <textarea
                  ref={kesanInputRef}
                  id="field-kesan"
                  name="kesanPesan"
                  rows={3}
                  maxLength={520}
                  aria-invalid={Boolean(errors.kesanPesan)}
                  aria-describedby={errors.kesanPesan ? 'field-kesan-error' : undefined}
                  placeholder="Tuliskan kesan pesan mu"
                  value={values.kesanPesan}
                  onChange={(e) => handleFieldChange('kesanPesan', e.target.value)}
                  onBlur={() => handleFieldBlur('kesanPesan')}
                  className={`mt-1 w-full px-3 py-2 text-base sm:text-sm text-slate-900 rounded-xl border-2 transition-colors placeholder:text-sm placeholder:text-slate-400 focus:outline-none resize-y min-h-[82px] sm:min-h-[90px] ${
                    errors.kesanPesan
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600'
                      : 'bg-slate-50/80 border-slate-300 focus:bg-white focus:border-blue-600'
                  }`}
                />
                {errors.kesanPesan && (
                  <p
                    id="field-kesan-error"
                    role="alert"
                    className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-600"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.kesanPesan}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Punch Meter Strip (Top side of the perforation seam) */}
            <div className="px-3.5 sm:px-5 pt-2.5 pb-4 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {completedCount}/5
                </span>{' '}
                kolom terisi
              </span>

              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[
                  values.name,
                  values.nim,
                  values.univ,
                  values.kelas,
                  values.kesanPesan,
                ].map((val, idx) => {
                  const filled = val.trim().length > 0;
                  return (
                    <motion.span
                      key={idx}
                      animate={{ scale: filled ? [1, 1.25, 1] : 1 }}
                      transition={{ duration: 0.25 }}
                      className={`w-3 h-3 rounded-full border-2 border-slate-900 transition-colors ${
                        filled ? 'bg-amber-400' : 'bg-white'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bottom Detachable Ticket Stub — Always at Bottom for One-Handed Phone Ergonomics */}
          <div className="relative">
            {/* Underlying Torn Slot Backdrop revealed as the stub slides right */}
            <div
              aria-hidden="true"
              className="absolute inset-0 border-2 border-t-0 border-dashed border-slate-400 bg-slate-200/75 rounded-b-2xl flex items-center justify-center p-4 text-center"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2 text-emerald-800">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="font-display text-sm font-bold">
                    Mencatat kartumu...
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-500">
                  <Scissors className="w-4 h-4" />
                  <span className="font-display text-xs font-bold uppercase tracking-wider">
                    Lepas untuk kirim
                  </span>
                </div>
              )}
            </div>

            {/* Draggable Bottom Slide-to-Rip Ticket Stub */}
            <motion.div
              drag={isSubmitting || isRipped ? false : 'x'}
              dragConstraints={{ left: 0, right: 160 }}
              dragElastic={{ left: 0.02, right: 0.25 }}
              dragMomentum={false}
              onDragEnd={handleStubDragEnd}
              whileDrag={{ scale: 1.01 }}
              style={{
                x: stubX,
                y: stubY,
                rotate: stubRotate,
                opacity: stubOpacity,
                transformOrigin: 'top left',
                touchAction: 'pan-y',
              }}
              className={`relative z-20 w-full bg-white border-2 border-t-0 border-slate-900 rounded-b-2xl shadow-[4px_4px_0px_#0F172A] sm:shadow-[6px_6px_0px_#0F172A] flex flex-col select-none ${
                isSubmitting ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              {/* Horizontal Perforated Tear Seam with Left & Right Notches */}
              <div
                aria-hidden="true"
                className="relative flex items-center h-0 pointer-events-none"
              >
                <div className="w-5 h-5 -ml-2.5 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
                <div className="flex-1 border-t-2 border-dashed border-slate-400 mx-1" />
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-amber-300 border-2 border-slate-900 text-slate-900 shadow-[1px_1px_0px_#0F172A] shrink-0">
                  <Scissors className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 border-t-2 border-dashed border-slate-400 mx-1" />
                <div className="w-5 h-5 -mr-2.5 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
              </div>

              {/* Tear Progress Highlight Overlay */}
              <motion.div
                aria-hidden="true"
                style={{ opacity: tearProgress }}
                className="absolute inset-0 bg-emerald-400/15 pointer-events-none rounded-b-2xl"
              />

              {/* Stub Drag Handle Header Strip */}
              <div
                role="button"
                tabIndex={0}
                aria-label="Potongan kartu bawah. Geser ke kanan atau tekan Enter untuk sobek dan kirim"
                onKeyDown={handleStubKeyDown}
                className="mt-2.5 bg-amber-300 border-y-2 border-slate-900 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <span className="font-mono-tabular text-[10px] font-bold tracking-wider text-slate-800 shrink-0">
                    <span className="hidden sm:inline">POTONGAN · </span>MASUK
                  </span>
                  <span aria-hidden="true" className="text-slate-700">·</span>
                  <span className="font-display text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {values.name.trim() || 'Kartu Linkey'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-800 shrink-0">
                  <span className="font-display text-[11px] font-bold text-slate-900 inline-flex items-center gap-0.5">
                    <span>Geser untuk kirim</span>
                    <ChevronsRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <GripVertical className="w-4 h-4 text-slate-800" aria-hidden="true" />
                </div>
              </div>

              {/* Stub Body: Barcode + Ready Status */}
              <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                <svg
                  viewBox="0 0 180 24"
                  className="w-40 sm:w-48 h-5 text-slate-900 shrink-0"
                  aria-hidden="true"
                >
                  {[
                    2, 6, 9, 14, 17, 22, 27, 30, 36, 40, 44, 50, 54, 57, 63, 68, 72, 78, 82, 87,
                    92, 95, 101, 106, 110, 116, 121, 126, 130, 136, 141, 145, 151, 156, 161, 166,
                    171, 175,
                  ].map((xPos, i) => (
                    <rect
                      key={xPos}
                      x={xPos}
                      y={0}
                      width={i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1.5}
                      height={24}
                      fill="currentColor"
                    />
                  ))}
                </svg>
                <span className="font-mono-tabular text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                  {completedCount}/5 SIAP
                </span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Hidden native submit trigger so pressing Enter inside single-line inputs submits cleanly */}
        <button type="submit" className="sr-only" tabIndex={-1}>
          Kirim
        </button>
      </form>

      {/* Clear Card Confirmation Dialog */}
      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] max-w-sm w-full p-6"
          >
            <h2 id="clear-dialog-title" className="font-display text-lg font-bold text-slate-900">
              Hapus isi kartu?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Semua isian yang sudah ditulis di Linkey Check-In Pass akan dihapus.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleClearConfirmed}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_#0F172A] transition-colors cursor-pointer"
              >
                Hapus kartu
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
