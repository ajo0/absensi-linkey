import { motion } from 'motion/react';
import { Check } from 'lucide-react';

interface InkStampProps {
  label?: string;
  delay?: number;
  className?: string;
}

const INK_DROPLETS = [
  { x: -32, y: -16, size: 3.5 },
  { x: 34, y: -14, size: 3 },
  { x: -28, y: 18, size: 3 },
  { x: 30, y: 16, size: 3.5 },
];

export function InkStamp({
  label = 'TERCATAT',
  delay = 0.16,
  className = '',
}: InkStampProps) {
  return (
    <div
      className={`relative pointer-events-none select-none inline-flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      {/* Expanding shockwave ring on stamp impact */}
      <motion.span
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{
          opacity: [0, 0.7, 0],
          scale: [0.7, 1.32, 1.5],
        }}
        transition={{
          duration: 0.44,
          delay: delay + 0.22,
          times: [0, 0.3, 1],
          ease: 'easeOut',
        }}
        className="absolute -inset-1 rounded-xl border-2 border-emerald-600/70"
      />

      {/* Subtle ink droplets bursting on impact */}
      {INK_DROPLETS.map((dot, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
          animate={{
            opacity: [0, 0.85, 0],
            x: [0, dot.x],
            y: [0, dot.y],
            scale: [0.4, 1.1, 0.5],
          }}
          transition={{
            duration: 0.4,
            delay: delay + 0.22,
            ease: [0.16, 1, 0.3, 1],
          }}
          style={{ width: dot.size, height: dot.size }}
          className="absolute rounded-full bg-emerald-700"
        />
      ))}

      {/* Classic rectangular rubber ink stamp slamming onto card */}
      <motion.div
        initial={{ opacity: 0, scale: 2.6, y: -24, rotate: -24 }}
        animate={{
          opacity: [0, 1, 1, 1],
          scale: [2.6, 0.92, 1.05, 1],
          y: [-24, 2, -1, 0],
          rotate: [-24, -7, -10.5, -9],
        }}
        transition={{
          duration: 0.42,
          delay,
          times: [0, 0.52, 0.76, 1],
          ease: [0.22, 1, 0.36, 1],
        }}
        className="relative border-[3px] border-emerald-700 bg-emerald-50/95 text-emerald-800 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-lg font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-[2px_2px_0px_#047857] flex items-center gap-1.5"
      >
        <div className="flex items-center gap-1.5 border border-dashed border-emerald-700/60 px-1.5 py-0.5 rounded-md">
          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3] text-emerald-700 shrink-0" aria-hidden="true" />
          <span className="leading-none">{label}</span>
        </div>
      </motion.div>
    </div>
  );
}
