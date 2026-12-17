'use client';

/** Formats a timestamp in the viewer's own timezone. */
export function LocalDateTime({ value, dateOnly = false }: { value: string | Date; dateOnly?: boolean }) {
  const d = new Date(value);
  const text = d.toLocaleString('en-GB', {
    weekday: dateOnly ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(dateOnly ? {} : { hour: 'numeric', minute: '2-digit' }),
  });
  return (
    <time dateTime={d.toISOString()} suppressHydrationWarning>
      {text}
    </time>
  );
}
