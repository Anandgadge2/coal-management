import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Truck,
  PauseCircle,
} from 'lucide-react';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'caution' | 'blocked';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#F0F1F5] text-[#191B2D] border-[#DDE3DF]',
  accent: 'bg-[#EFEDFF] text-[#5340C9] border-[#D7D0FF]',
  success: 'bg-[#DCFCE7] text-[#14532D] border-[#BBF7D0]',
  caution: 'bg-[#FFF1D8] text-[#864500] border-[#FDE2B8]',
  blocked: 'bg-[#FCE8E7] text-[#962F30] border-[#F8CECC]',
};

function getIcon(tone: BadgeTone, label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('admit') || lower.includes('truck') || lower.includes('transit')) {
    return <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (lower.includes('frozen') || lower.includes('pause')) {
    return <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'caution':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'blocked':
      return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'accent':
      return <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {getIcon(tone, label)}
      <span>{label}</span>
    </span>
  );
}
