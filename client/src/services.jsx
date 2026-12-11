import { AirVent, Droplets, Hammer, PaintRoller, SprayCan, Wrench, Zap } from 'lucide-react';

const ICONS = {
  Electrical: Zap,
  'AC repair': AirVent,
  Painting: PaintRoller,
  Plumbing: Droplets,
  Carpentry: Hammer,
  Cleaning: SprayCan,
};

export function Swatch({ name, className = 'size-12' }) {
  // Categories added later by an admin get the wrench
  const Icon = ICONS[name] || Wrench;
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl border border-brand/30 bg-brand/15 text-[#a9b8ff] ${className}`}>
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
