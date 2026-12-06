import './StatusIcon.css';

export type Status = 'queued' | 'working' | 'waiting' | 'failed' | 'retrying' | 'done';

interface StatusIconProps {
  status: Status;
  /** Give a label only when no visible text says the status; otherwise the icon is decorative. */
  label?: string | undefined;
  size?: number | undefined;
}

/** Status is always shape + colour + words (the words live next to the icon), never colour alone. */
export function StatusIcon({ status, label, size = 18 }: StatusIconProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg className={`status status--${status}`} width={size} height={size} viewBox="0 0 20 20" fill="none" {...a11y}>
      {status === 'queued' && <circle cx="10" cy="10" r="7.5" strokeDasharray="3 3" />}
      {status === 'working' && (
        <>
          <circle cx="10" cy="10" r="7.5" className="status__ring" />
          <circle cx="10" cy="10" r="3.5" className="status__dot" />
        </>
      )}
      {status === 'waiting' && (
        <>
          <circle cx="10" cy="10" r="7.5" />
          <path d="M8 7v6M12 7v6" />
        </>
      )}
      {status === 'failed' && (
        <>
          <path d="M10 2.8l7.6 13.4H2.4z" strokeLinejoin="round" />
          <path d="M10 8v3.6M10 13.8v.1" strokeLinecap="round" />
        </>
      )}
      {status === 'retrying' && (
        <>
          <path d="M16 10a6 6 0 1 1-1.8-4.3" strokeLinecap="round" />
          <path d="M16 3.5v3.2h-3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {status === 'done' && (
        <>
          <circle cx="10" cy="10" r="7.5" />
          <path d="M6.8 10.2l2.2 2.2 4.2-4.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
