import { cn } from "@/lib/cn";
import { type ContentPlatform, PLATFORM_LABELS, PLATFORM_SHORT_LABELS } from "@/lib/labels";

export function PlatformTags({ platforms, className }: { platforms: ContentPlatform[]; className?: string }) {
  if (platforms.length === 0) return null;
  const names = platforms.map((platform) => PLATFORM_LABELS[platform]).join(", ");
  return (
    <span role="img" aria-label={`Platformlar: ${names}`} title={names} className={cn("flex items-center gap-1", className)}>
      {platforms.map((platform) => (
        <span
          key={platform}
          aria-hidden
          className="flex h-5 min-w-5 items-center justify-center rounded-md bg-sunken px-1 text-[10px] font-extrabold text-ink-soft"
        >
          {PLATFORM_SHORT_LABELS[platform]}
        </span>
      ))}
    </span>
  );
}
