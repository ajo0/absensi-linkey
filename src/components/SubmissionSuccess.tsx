import { motion } from 'motion/react';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import type { FormSubmission } from '../types/form.ts';
import { formatReadableTimestamp } from '../utils/formValidation.ts';
import { StudentPassCard } from './StudentPassCard.tsx';

interface SubmissionSuccessProps {
  submission: FormSubmission;
  onSubmitAnother: () => void;
}

const BURST_SHAPES = [
  { x: -110, y: -65, rotate: -35, color: '#F59E0B', size: 12 },
  { x: 115, y: -55, rotate: 45, color: '#2563EB', size: 11 },
  { x: -130, y: 20, rotate: 20, color: '#10B981', size: 10 },
  { x: 130, y: 30, rotate: -25, color: '#F97316', size: 12 },
  { x: -75, y: -105, rotate: 60, color: '#10B981', size: 9 },
  { x: 75, y: -100, rotate: -50, color: '#F59E0B', size: 10 },
];

export function SubmissionSuccess({
  submission,
  onSubmitAnother,
}: SubmissionSuccessProps) {
  const formattedTime = formatReadableTimestamp(submission.timestamp);

  const syncLabel =
    submission.syncTarget === 'sheets_api'
      ? submission.syncedToGoogleSheet
        ? 'Tersimpan langsung ke Google Sheets'
        : 'Tersimpan di spreadsheet lokal (sinkronisasi Google Sheets tertunda)'
      : submission.syncTarget === 'apps_script'
        ? submission.syncedToGoogleSheet
          ? 'Terkirim ke Webhook Google Sheets'
          : 'Tersimpan di spreadsheet lokal (webhook Google Sheets belum merespons)'
        : 'Tersimpan ke spreadsheet respons';

  return (
    <motion.div
      initial={{ opacity: 0, y: 32, scale: 0.94, rotate: 1 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, y: -24, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      className="max-w-4xl mx-auto w-full relative"
    >
      {/* Celebratory One-Shot Geometric Confetti Burst */}
      <div
        className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 z-20"
        aria-hidden="true"
      >
        {BURST_SHAPES.map((shape, idx) => (
          <motion.span
            key={idx}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [1, 1, 0],
              x: shape.x,
              y: shape.y,
              scale: [0.5, 1.15, 0.8],
              rotate: shape.rotate,
            }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.06 }}
            style={{
              width: shape.size,
              height: shape.size,
              backgroundColor: shape.color,
            }}
            className="absolute block rounded-xs border border-slate-900"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-7 items-center">
        {/* Confirmation Message Card */}
        <section
          aria-live="polite"
          className="md:col-span-6 bg-white rounded-2xl border-2 border-slate-900 overflow-hidden shadow-[6px_6px_0px_#047857]"
        >
          <div className="h-3.5 bg-emerald-500 border-b-2 border-slate-900" aria-hidden="true" />
          <div className="p-6 sm:p-7">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18, delay: 0.08 }}
              className="w-12 h-12 rounded-xl bg-emerald-100 border-2 border-slate-900 text-emerald-700 flex items-center justify-center shadow-[3px_3px_0px_#0F172A]"
            >
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </motion.div>

            <h1 className="mt-4 font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight">
              Absensimu berhasil tercatat
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Terima kasih, <span className="font-semibold text-slate-900">{submission.name}</span>.{' '}
              {syncLabel}.
            </p>

            <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
              <span className="font-mono-tabular text-slate-500">{submission.id}</span>
              <span className="font-mono-tabular text-slate-600">{formattedTime}</span>
            </div>

            <div className="mt-5 sm:mt-6">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onSubmitAnother}
                className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 text-sm font-display font-bold text-slate-900 bg-amber-300 hover:bg-amber-400 border-2 border-slate-900 rounded-xl shadow-[4px_4px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Kirim respons lain</span>
              </motion.button>
            </div>
          </div>
        </section>

        {/* Stamped Student Pass */}
        <div className="md:col-span-6">
          <StudentPassCard
            values={{
              name: submission.name,
              nim: submission.nim,
              univ: submission.univ,
              kelas: submission.kelas,
              kesanPesan: submission.kesanPesan ?? '',
            }}
            stamped
            responseId={submission.id}
            submittedAt={formattedTime}
          />
        </div>
      </div>
    </motion.div>
  );
}
