import { useId } from "react";

/**
 * SkyTrust mark: a protective shield ("Trust") with two contrail ribbons
 * climbing through it towards the upper right ("Sky"). The ribbons also read
 * as a stylised S. Designed on a 48px grid and legible down to 16px.
 */
export function LogoMark({ className = "h-10 w-10", title }: { className?: string; title?: string }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 48 48" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={gradient} x1="8" y1="4" x2="42" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset=".55" stopColor="#2563EB" />
          <stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <path
        d="M24 2.6 41.6 8.7c.9.3 1.4 1.1 1.4 2v11.6c0 11-7.6 19.7-18.2 23-.5.2-1.1.2-1.6 0C12.6 42 5 33.3 5 22.3V10.7c0-.9.5-1.7 1.4-2Z"
        fill={`url(#${gradient})`}
      />
      <path d="M11.5 28.2c7.3-.4 14.6-4.8 20.6-13.4l5.2-2.6-1.6 5.3c-6.4 9.5-14.8 13.9-24.2 13.1Z" fill="#fff" />
      <path d="M14.5 35.6c6.6-.5 12.4-3.6 16.9-9.1l1.6 1.9c-4.8 6-11.1 9.2-18.5 9.3Z" fill="#fff" opacity=".7" />
    </svg>
  );
}

/** Mark + "SkyTrust / AIRLINES" wordmark. `tag` replaces AIRLINES (e.g. "ADMIN CONSOLE"). */
export function BrandLockup({
  href = "/",
  tag = "Airlines",
  tagClassName = "text-slate-500 dark:text-slate-400",
  size = "md",
}: {
  href?: string | null;
  tag?: string;
  tagClassName?: string;
  size?: "sm" | "md";
}) {
  const content = (
    <>
      <LogoMark className={`${size === "sm" ? "h-8 w-8" : "h-10 w-10"} shrink-0 drop-shadow-sm transition-transform duration-300 group-hover:-translate-y-0.5`} />
      <span className="flex flex-col leading-none">
        <span className={`${size === "sm" ? "text-base" : "text-xl"} font-extrabold tracking-tight text-slate-900 dark:text-white`}>
          Sky<span className="text-blue-600 dark:text-blue-400">Trust</span>
        </span>
        <span className={`mt-1 text-[9.5px] font-semibold uppercase tracking-[0.3em] ${tagClassName}`}>{tag}</span>
      </span>
    </>
  );
  const className = "group flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
  return href ? (
    <a href={href} className={className} aria-label="SkyTrust Airlines home">
      {content}
    </a>
  ) : (
    <span className={className}>{content}</span>
  );
}
