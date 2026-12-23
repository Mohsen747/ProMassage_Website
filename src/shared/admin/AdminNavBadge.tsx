interface AdminNavBadgeProps {
  count: number;
  /** Screen-reader text, e.g. "unread messages". */
  label: string;
}

const MAX_SHOWN = 99;

// Red count bubble for the admin sidebar. Renders nothing for zero.
export default function AdminNavBadge({ count, label }: AdminNavBadgeProps) {
  if (count <= 0) return null;
  return (
    <span className="ms-auto inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold leading-none text-white shadow-sm ring-2 ring-white">
      {count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
