// Simple, original pictograms drawn as inline SVG. Bold shapes, few details, so they
// stay readable when printed in black and white on a cheap printer.

import type { Food, TimeSlot } from "../types";

type P = { size?: number; title?: string; className?: string };

const svgProps = (size: number, title?: string, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 64 64",
  role: "img" as const,
  "aria-label": title,
  className,
});

export function SunIcon({ size = 64, title = "Morning", className }: P) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return <line key={i} x1={32 + Math.cos(a) * 19} y1={32 + Math.sin(a) * 19} x2={32 + Math.cos(a) * 28} y2={32 + Math.sin(a) * 28} />;
  });
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <g stroke="#b45309" strokeWidth="5" strokeLinecap="round">{rays}</g>
      <circle cx="32" cy="32" r="13" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
    </svg>
  );
}

export function HalfSunIcon({ size = 64, title = "Afternoon", className }: P) {
  const rays = [-150, -120, -90, -60, -30].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return <line key={deg} x1={32 + Math.cos(a) * 20} y1={40 + Math.sin(a) * 20} x2={32 + Math.cos(a) * 29} y2={40 + Math.sin(a) * 29} />;
  });
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <g stroke="#c2410c" strokeWidth="5" strokeLinecap="round">{rays}</g>
      <path d="M17 40 A15 15 0 0 1 47 40 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="3" strokeLinejoin="round" />
      <line x1="6" y1="42" x2="58" y2="42" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
      <line x1="16" y1="51" x2="48" y2="51" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function MoonIcon({ size = 64, title = "Night", className }: P) {
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <path d="M40 8 A24 24 0 1 0 56 44 A19 19 0 1 1 40 8 Z" fill="#4338ca" stroke="#1e1b4b" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="50" cy="16" r="2.5" fill="#1e1b4b" />
      <circle cx="56" cy="27" r="1.8" fill="#1e1b4b" />
    </svg>
  );
}

export function TimeIcon({ slot, size = 64 }: { slot: TimeSlot; size?: number }) {
  if (slot === "morning") return <SunIcon size={size} />;
  if (slot === "afternoon") return <HalfSunIcon size={size} />;
  return <MoonIcon size={size} />;
}

function Plate({ withFood }: { withFood: boolean }) {
  return (
    <>
      <ellipse cx="32" cy="42" rx="26" ry="10" fill="#fff" stroke="#374151" strokeWidth="3.5" />
      <ellipse cx="32" cy="41" rx="15" ry="5" fill="none" stroke="#9ca3af" strokeWidth="2" />
      {withFood && (
        <>
          <path d="M18 40 Q22 24 32 24 Q42 24 46 40 Z" fill="#facc15" stroke="#a16207" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="27" cy="33" r="2.5" fill="#15803d" />
          <circle cx="36" cy="30" r="2.5" fill="#15803d" />
          <circle cx="39" cy="36" r="2" fill="#b91c1c" />
        </>
      )}
    </>
  );
}

export function AfterFoodIcon({ size = 64, title = "After food", className }: P) {
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <Plate withFood />
      {/* small tick-mark: eat first */}
      <path d="M46 14 l5 5 l9 -11" fill="none" stroke="#15803d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BeforeFoodIcon({ size = 64, title = "Before food", className }: P) {
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <Plate withFood />
      {/* arrow pointing back in time: take the medicine first */}
      <path d="M58 12 H14" stroke="#b91c1c" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 4 L12 12 L22 20" fill="none" stroke="#b91c1c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyStomachIcon({ size = 64, title = "Empty stomach", className }: P) {
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <Plate withFood={false} />
      <circle cx="32" cy="16" r="9" fill="none" stroke="#374151" strokeWidth="3" />
      <line x1="25.5" y1="22.5" x2="38.5" y2="9.5" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function AnyTimeFoodIcon({ size = 64, title = "With or without food", className }: P) {
  return (
    <svg {...svgProps(size, title, className)}>
      <title>{title}</title>
      <Plate withFood />
      <path d="M16 12 H48" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
      <path d="M22 6 L15 12 L22 18 M42 6 L49 12 L42 18" fill="none" stroke="#374151" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FoodIcon({ food, size = 64 }: { food: Food | null; size?: number }) {
  if (food === "after") return <AfterFoodIcon size={size} />;
  if (food === "before") return <BeforeFoodIcon size={size} />;
  if (food === "empty_stomach") return <EmptyStomachIcon size={size} />;
  return <AnyTimeFoodIcon size={size} />;
}

export function TabletIcon({ size = 40, half = false, title = "Tablet" }: P & { half?: boolean }) {
  return (
    <svg {...svgProps(size, title)}>
      <title>{title}</title>
      {half ? (
        <path d="M8 32 A24 24 0 0 1 56 32 Z" fill="#ccfbf1" stroke="#0f766e" strokeWidth="4" strokeLinejoin="round" />
      ) : (
        <>
          <circle cx="32" cy="32" r="24" fill="#ccfbf1" stroke="#0f766e" strokeWidth="4" />
          <line x1="14" y1="32" x2="50" y2="32" stroke="#0f766e" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function CapsuleIcon({ size = 40, title = "Capsule" }: P) {
  return (
    <svg {...svgProps(size, title)}>
      <title>{title}</title>
      <g transform="rotate(-35 32 32)">
        <path d="M32 18 H20 A14 14 0 0 0 20 46 H32 Z" fill="#0f766e" stroke="#134e4a" strokeWidth="3" />
        <path d="M32 18 H44 A14 14 0 0 1 44 46 H32 Z" fill="#fff" stroke="#134e4a" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function SpoonIcon({ size = 40, title = "Spoon" }: P) {
  return (
    <svg {...svgProps(size, title)}>
      <title>{title}</title>
      <ellipse cx="22" cy="22" rx="13" ry="10" transform="rotate(-45 22 22)" fill="#fff" stroke="#0f766e" strokeWidth="4" />
      <line x1="30" y1="30" x2="56" y2="56" stroke="#0f766e" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function SachetIcon({ size = 40, title = "Sachet" }: P) {
  return (
    <svg {...svgProps(size, title)}>
      <title>{title}</title>
      <rect x="14" y="8" width="36" height="48" rx="4" fill="#fff" stroke="#0f766e" strokeWidth="4" />
      <path d="M14 16 H50" stroke="#0f766e" strokeWidth="3" strokeDasharray="4 3" />
      <circle cx="32" cy="36" r="8" fill="none" stroke="#0f766e" strokeWidth="3" />
    </svg>
  );
}

export function DropIcon({ size = 40, title = "Drop" }: P) {
  return (
    <svg {...svgProps(size, title)}>
      <title>{title}</title>
      <path d="M32 6 C 20 24 14 32 14 40 A18 18 0 0 0 50 40 C 50 32 44 24 32 6 Z" fill="#fff" stroke="#0f766e" strokeWidth="4" />
    </svg>
  );
}

export function DoseIcon({ form, size = 40, half = false }: { form: string | null; size?: number; half?: boolean }) {
  if (form === "capsule") return <CapsuleIcon size={size} />;
  if (form === "spoon" || form === "syrup" || form === "ml") return <SpoonIcon size={size} />;
  if (form === "sachet") return <SachetIcon size={size} />;
  if (form === "drop") return <DropIcon size={size} />;
  return <TabletIcon size={size} half={half} />;
}

export function CalendarIcon({ size = 56, days }: { size?: number; days?: number | null }) {
  return (
    <svg {...svgProps(size, "Days")}>
      <title>Days</title>
      <rect x="6" y="12" width="52" height="46" rx="6" fill="#fff" stroke="#374151" strokeWidth="4" />
      <rect x="6" y="12" width="52" height="12" rx="6" fill="#0f766e" />
      <line x1="20" y1="6" x2="20" y2="18" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
      <line x1="44" y1="6" x2="44" y2="18" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
      {days != null && (
        <text x="32" y="50" textAnchor="middle" fontSize="22" fontWeight="800" fill="#111827" fontFamily="system-ui, sans-serif">
          {days}
        </text>
      )}
    </svg>
  );
}

export function TestTubeIcon({ size = 48 }: P) {
  return (
    <svg {...svgProps(size, "Test")}>
      <title>Test</title>
      <path d="M24 6 H40 M28 6 V46 A4 4 0 0 0 36 46 V6" fill="#fff" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
      <path d="M28.5 30 H35.5 V46 A3.5 3.5 0 0 1 28.5 46 Z" fill="#b91c1c" />
      <line x1="14" y1="58" x2="50" y2="58" stroke="#374151" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function DoctorIcon({ size = 48 }: P) {
  return (
    <svg {...svgProps(size, "Doctor")}>
      <title>Doctor</title>
      <circle cx="32" cy="20" r="11" fill="#fff" stroke="#374151" strokeWidth="4" />
      <path d="M12 58 C12 42 22 36 32 36 C42 36 52 42 52 58 Z" fill="#fff" stroke="#374151" strokeWidth="4" strokeLinejoin="round" />
      <path d="M29 44 H35 M32 41 V47" stroke="#b91c1c" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function TickIcon({ size = 80 }: P) {
  return (
    <svg {...svgProps(size, "Correct")}>
      <title>Correct</title>
      <circle cx="32" cy="32" r="29" fill="#16a34a" />
      <path d="M18 33 L28 43 L47 22" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossBadge({ size = 28 }: P) {
  return (
    <svg {...svgProps(size, "Not matching")}>
      <title>Not matching</title>
      <circle cx="32" cy="32" r="28" fill="#dc2626" stroke="#fff" strokeWidth="4" />
      <path d="M22 22 L42 42 M42 22 L22 42" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

export function SpeakerIcon({ size = 28 }: P) {
  return (
    <svg {...svgProps(size, "Play")} aria-hidden="true">
      <path d="M8 24 H20 L34 12 V52 L20 40 H8 Z" fill="currentColor" />
      <path d="M42 22 Q50 32 42 42 M48 14 Q62 32 48 50" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function MicIcon({ size = 28 }: P) {
  return (
    <svg {...svgProps(size, "Microphone")} aria-hidden="true">
      <rect x="22" y="6" width="20" height="34" rx="10" fill="currentColor" />
      <path d="M14 30 A18 18 0 0 0 50 30 M32 48 V58 M22 58 H42" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
