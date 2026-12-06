import { motion } from 'motion/react';
import { Check, Scissors } from 'lucide-react';
import type { FormValues } from '../types/form.ts';

interface StudentPassCardProps {
  values: FormValues;
  isSubmitting?: boolean;
  stamped?: boolean;
  responseId?: string;
  submittedAt?: string;
}

export const ACCENT_PALETTES = [
  { bg: '#DBEAFE', fg: '#1D4ED8', shape: '#F59E0B' },
  { bg: '#FEF3C7', fg: '#B45309', shape: '#2563EB' },
  { bg: '#D1FAE5', fg: '#047857', shape: '#F97316' },
  { bg: '#E0E7FF', fg: '#3730A3', shape: '#10B981' },
];

export function getPassPalette(name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    return ACCENT_PALETTES[0];
  }
  let hash = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) % 997;
  }
  return ACCENT_PALETTES[hash % ACCENT_PALETTES.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StudentPassCard({
  values,
  isSubmitting = false,
  stamped = false,
  responseId,
  submittedAt,
}: StudentPassCardProps) {
  const palette = getPassPalette(values.name);
  const initials = getInitials(values.name);
  const completedCount = [
    values.name,
    values.nim,
    values.univ,
    values.kelas,
    values.kesanPesan,
  ].filter((v) => v.trim().length > 0).length;

  return (
    <motion.aside
      aria-label="Kartu absensi tercatat"
      animate={
        isSubmitting
          ? { scale: 0.97, rotate: -1.5, y: 4 }
          : { scale: 1, rotate: stamped ? 0 : 1, y: 0 }
      }
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className="relative bg-white border-2 border-slate-900 rounded-2xl shadow-[6px_6px_0px_#0F172A] overflow-hidden select-none"
    >
      {/* Top Color Band */}
      <div
        className="px-5 py-4 border-b-2 border-slate-900 flex items-center justify-between gap-3 transition-colors duration-300"
        style={{ backgroundColor: palette.bg }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-xl border-2 border-slate-900 flex items-center justify-center font-display font-extrabold text-base shrink-0 bg-white shadow-[2px_2px_0px_#0F172A]"
            style={{ color: palette.fg }}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] font-semibold text-slate-700">
              {stamped && responseId ? responseId : 'PRATINJAU KARTU'}
            </p>
            <p className="font-display text-sm font-bold text-slate-900 truncate">
              {stamped ? 'Tercatat · Potongan Terlepas' : 'Linkey Check-In Pass'}
            </p>
          </div>
        </div>

        {/* Geometric emblem SVG */}
        <svg
          width="34"
          height="34"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle cx="18" cy="18" r="15" fill="white" stroke="#0F172A" strokeWidth="2" />
          <path
            d="M18 7L21.5 14.5L29 18L21.5 21.5L18 29L14.5 21.5L7 18L14.5 14.5L18 7Z"
            fill={palette.shape}
            stroke="#0F172A"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Main Card Body */}
      <div className="p-5 sm:p-6 relative">
        {/* Animated Ink Stamp on Success */}
        {stamped && (
          <motion.div
            initial={{ opacity: 0, scale: 2.1, rotate: -22 }}
            animate={{ opacity: 1, scale: 1, rotate: -9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.12 }}
            className="absolute top-4 right-4 z-10 border-[3px] border-emerald-700 bg-emerald-50/95 text-emerald-800 px-3 py-1 rounded-lg font-display font-extrabold text-xs tracking-wider shadow-[2px_2px_0px_#047857] flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
            <span>TERCATAT</span>
          </motion.div>
        )}

        <div>
          <p className="text-[11px] font-mono-tabular text-slate-400">01 · NAMA</p>
          <p
            className={`mt-1 font-display text-xl sm:text-2xl font-extrabold tracking-tight break-words ${
              values.name.trim() ? 'text-slate-900' : 'text-slate-300'
            }`}
          >
            {values.name.trim() || 'Nama Kamu'}
          </p>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[11px] font-mono-tabular text-slate-400">02 · NIM</dt>
            <dd
              className={`mt-1 font-mono-tabular font-medium truncate ${
                values.nim.trim() ? 'text-slate-900' : 'text-slate-300'
              }`}
            >
              {values.nim.trim() || 'Opsional'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-mono-tabular text-slate-400">04 · KELAS</dt>
            <dd
              className={`mt-1 font-medium truncate ${
                values.kelas.trim() ? 'text-slate-900' : 'text-slate-300'
              }`}
            >
              {values.kelas.trim() || 'Opsional'}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-[11px] font-mono-tabular text-slate-400">03 · UNIV</dt>
            <dd
              className={`mt-1 font-medium truncate ${
                values.univ.trim() ? 'text-slate-900' : 'text-slate-300'
              }`}
            >
              {values.univ.trim() || 'Opsional'}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-[11px] font-mono-tabular text-slate-400">05 · KESAN &amp; PESAN</dt>
            <dd
              className={`mt-1 text-sm leading-relaxed whitespace-pre-line break-words ${
                values.kesanPesan.trim() ? 'text-slate-800' : 'text-slate-300'
              }`}
            >
              {values.kesanPesan.trim() || 'Opsional'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Ticket Perforation Divider */}
      <div className="relative flex items-center px-5" aria-hidden="true">
        <div className="w-4 h-4 -ml-7 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
        <div className="flex-1 border-t-2 border-dashed border-slate-300 mx-2" />
        {stamped && <Scissors className="w-3.5 h-3.5 text-slate-400 mx-1 shrink-0" />}
        <div className="w-4 h-4 -mr-7 rounded-full bg-[#F6F7FB] border-2 border-slate-900 shrink-0" />
      </div>

      {/* Bottom Punch Meter */}
      <div className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
        {stamped && submittedAt ? (
          <span className="font-mono-tabular text-slate-600">{submittedAt}</span>
        ) : (
          <span className="text-slate-500">
            <span className="font-mono-tabular font-semibold text-slate-900">
              {completedCount}/5
            </span>{' '}
            kolom terisi
          </span>
        )}

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[values.name, values.nim, values.univ, values.kelas, values.kesanPesan].map((val, idx) => {
            const filled = val.trim().length > 0;
            return (
              <motion.span
                key={idx}
                animate={{ scale: filled ? [1, 1.25, 1] : 1 }}
                transition={{ duration: 0.25 }}
                className={`w-3 h-3 rounded-full border-2 border-slate-900 transition-colors ${
                  filled ? 'bg-amber-400' : 'bg-slate-100'
                }`}
              />
            );
          })}
        </div>
      </div>
    </motion.aside>
  );
}
