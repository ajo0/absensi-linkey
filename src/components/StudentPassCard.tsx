import { motion } from 'motion/react';
import { Scissors } from 'lucide-react';
import type { FormValues } from '../types/form.ts';
import { InkStamp } from './InkStamp.tsx';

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
          : stamped
            ? { scale: [1, 0.992, 1.004, 1], y: [0, 2.5, -0.5, 0] }
            : { scale: 1, rotate: 1, y: 0 }
      }
      transition={{
        duration: stamped ? 0.32 : 0.4,
        delay: stamped ? 0.22 : 0,
        ease: 'easeOut',
      }}
      className="relative bg-white border-2 border-slate-900 rounded-2xl shadow-[4px_4px_0px_#0F172A] sm:shadow-[6px_6px_0px_#0F172A] overflow-hidden select-none"
    >
      {/* Top Color Band */}
      <div
        className="px-4 sm:px-5 py-3 sm:py-3.5 border-b-2 border-slate-900 flex items-center justify-between gap-3 transition-colors duration-300"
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
            <p className="font-mono-tabular text-[10px] sm:text-[11px] font-semibold text-slate-700">
              {stamped && responseId ? responseId : 'PRATINJAU KARTU'}
            </p>
            <p className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
              {stamped ? 'Tercatat · Potongan Terlepas' : 'Linkey Check-In Pass'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Card Body */}
      <div className="p-4 sm:p-5 relative">
        {/* Animated Ink Stamp on Success */}
        {stamped && (
          <div className="absolute top-3.5 sm:top-4 right-3.5 sm:right-4 z-10">
            <InkStamp
              label="TERCATAT"
              delay={0.16}
            />
          </div>
        )}

        <div className={stamped ? 'pr-28 sm:pr-32' : ''}>
          <p className="text-[11px] font-mono-tabular font-semibold tracking-wider text-slate-400">
            01 · NAMA
          </p>
          <div className="mt-1 border-b border-dashed border-slate-300 pb-2">
            <p
              className={`font-display text-2xl sm:text-[26px] font-extrabold tracking-tight break-words leading-tight ${
                values.name.trim() ? 'text-slate-900' : 'text-slate-300'
              }`}
            >
              {values.name.trim() || 'Nama Kamu'}
            </p>
          </div>
        </div>

        <dl className="mt-4 sm:mt-5 space-y-3.5 sm:space-y-4 text-sm">
          {/* 02 · NIM & 04 · KELAS */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <dt className="text-[11px] font-mono-tabular font-semibold tracking-wider text-slate-400">
                02 · NIM
              </dt>
              <dd className="mt-1 border-b border-dashed border-slate-300 pb-1.5 font-mono-tabular text-sm sm:text-base font-semibold text-slate-900 truncate">
                {values.nim.trim() || <span className="font-sans font-normal text-slate-300">—</span>}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-mono-tabular font-semibold tracking-wider text-slate-400">
                04 · KELAS
              </dt>
              <dd className="mt-1 border-b border-dashed border-slate-300 pb-1.5 text-sm sm:text-base font-semibold text-slate-900 truncate">
                {values.kelas.trim() || <span className="font-sans font-normal text-slate-300">—</span>}
              </dd>
            </div>
          </div>

          {/* 03 · UNIV */}
          <div>
            <dt className="text-[11px] font-mono-tabular font-semibold tracking-wider text-slate-400">
              03 · UNIV
            </dt>
            <dd className="mt-1 border-b border-dashed border-slate-300 pb-1.5 text-sm sm:text-base font-semibold text-slate-900 break-words">
              {values.univ.trim() || <span className="font-sans font-normal text-slate-300">—</span>}
            </dd>
          </div>

          {/* 05 · KESAN & PESAN */}
          <div>
            <dt className="text-[11px] font-mono-tabular font-semibold tracking-wider text-slate-400">
              05 · KESAN &amp; PESAN
            </dt>
            <dd className="mt-1 border-b border-dashed border-slate-300 pb-2 text-sm sm:text-[15px] font-medium leading-relaxed text-slate-800 whitespace-pre-line break-words min-h-[38px]">
              {values.kesanPesan.trim() || <span className="font-sans font-normal text-slate-300">—</span>}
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
