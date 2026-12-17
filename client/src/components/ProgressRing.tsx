import { motion } from 'framer-motion';

interface ProgressRingProps {
  value: number | null | undefined;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  showLabel?: boolean;
  labelClassName?: string;
}

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  color,
  trackColor = 'rgba(124, 113, 148, 0.18)',
  showLabel = true,
  labelClassName = 'text-xs font-bold'
}: ProgressRingProps) {
  const safeVal = value === null || value === undefined || Number.isNaN(value) ? 0 : Math.max(0, Math.min(100, value));
  const resolvedColor =
    color ||
    (value === null || value === undefined
      ? '#94A3B8'
      : safeVal >= 85
      ? '#10B981'
      : safeVal >= 75
      ? '#F59E0B'
      : '#F43F5E');

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeVal / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={resolvedColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {showLabel && (
        <span className={`font-mono-num absolute inset-0 flex items-center justify-center ${labelClassName}`}>
          {value === null || value === undefined ? '—' : `${Math.round(safeVal)}%`}
        </span>
      )}
    </div>
  );
}
