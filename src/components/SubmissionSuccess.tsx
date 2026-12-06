import { motion } from 'motion/react';
import { PlusCircle } from 'lucide-react';
import type { FormSubmission } from '../types/form.ts';
import { formatReadableTimestamp } from '../utils/formValidation.ts';
import { StudentPassCard } from './StudentPassCard.tsx';

interface SubmissionSuccessProps {
  submission: FormSubmission;
  onSubmitAnother: () => void;
}

const BURST_SHAPES = [
  { x: -95, y: -50, rotate: -35, color: '#F59E0B', size: 11 },
  { x: 100, y: -45, rotate: 45, color: '#2563EB', size: 10 },
  { x: -110, y: 15, rotate: 20, color: '#10B981', size: 9 },
  { x: 110, y: 20, rotate: -25, color: '#F97316', size: 11 },
  { x: -65, y: -80, rotate: 60, color: '#10B981', size: 8 },
  { x: 65, y: -75, rotate: -50, color: '#F59E0B', size: 9 },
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
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16, scale: 0.97 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[460px] sm:max-w-[540px] mx-auto w-full relative"
    >
      {/* Celebratory One-Shot Geometric Confetti Burst */}
      <div
        className="pointer-events-none absolute left-1/2 top-12 -translate-x-1/2 z-30"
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

      {/* Compact Header Strip matching RegistrationForm */}
      <div className="mb-3 sm:mb-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
            Absensimu berhasil tercatat
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
            Terima kasih, <span className="font-semibold text-slate-900">{submission.name}</span>, atas antusiasnya.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-md shrink-0">
          {submission.id}
        </span>
      </div>

      {/* The Single Stamped Linkey Check-In Pass Card */}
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

      {/* Action Button right below the single card */}
      <div className="mt-3.5 sm:mt-4">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onSubmitAnother}
          className="w-full min-h-[48px] px-5 py-2.5 text-sm font-display font-bold text-slate-900 bg-amber-300 hover:bg-amber-400 border-2 border-slate-900 rounded-xl shadow-[4px_4px_0px_#0F172A] sm:shadow-[5px_5px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>Kirim respons lain</span>
        </motion.button>
      </div>
    </motion.div>
  );
}
