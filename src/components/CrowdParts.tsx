// Pieces shared by the two "Why won't it load?" games.

// A number is a person who has been told to try again in that many seconds
export type PhoneState = 'idle' | 'asking' | 'busy' | 'served' | number;

const phoneStyles = (state: PhoneState) =>
  state === 'served' ? 'border-ok bg-ok' : state === 'busy' ? 'border-danger bg-bg' : 'border-muted bg-bg';

export function Phones({ people }: { people: PhoneState[] }) {
  const served = people.filter((state) => state === 'served').length;
  return (
    <ul
      className="grid w-full max-w-lg grid-cols-10 gap-1.5 sm:gap-3"
      aria-label={`${served} of ${people.length} people have their page`}
    >
      {people.map((state, who) => (
        <li
          key={who}
          className={`grid aspect-[9/16] place-content-center rounded-md border-2 transition-colors sm:rounded-lg ${phoneStyles(state)}`}
          aria-hidden="true"
        >
          {state === 'asking' && (
            <span className="size-3 animate-spin rounded-full border-2 border-border border-t-text sm:size-4" />
          )}
          {(state === 'served' || state === 'busy') && (
            <svg
              viewBox="0 0 16 16"
              className={`toy-cell size-4 sm:size-5 ${state === 'served' ? 'text-bg' : 'text-danger'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={state === 'served' ? 'm3 8.5 3.5 3.5L13 5' : 'm4 4 8 8M12 4l-8 8'} />
            </svg>
          )}
          {typeof state === 'number' && <span className="font-mono text-sm text-muted sm:text-base">{state}</span>}
        </li>
      ))}
    </ul>
  );
}

const statuses = {
  closed: 'The shop is about to open',
  down: 'The shop is down',
  working: 'The shop is working',
} as const;

interface ShopLineProps {
  status: keyof typeof statuses;
  seconds: number;
  line: { id: number; live: boolean }[];
  legend?: boolean;
}

// One dot per request, front of the line first
export function ShopLine({ status, seconds, line, legend = true }: ShopLineProps) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="font-semibold">
          <span
            className={`mr-2 inline-block size-2.5 rounded-full ${status === 'down' ? 'bg-danger' : 'bg-ok'}`}
            aria-hidden="true"
          />
          {statuses[status]}
        </p>
        <p className="text-sm text-muted tabular-nums">
          {Math.floor(seconds)} seconds, {line.length} in line
        </p>
      </div>
      {/* Tall enough for a full line, so nothing below moves */}
      <div className="mt-3 flex min-h-[88px] flex-wrap content-start gap-1 sm:min-h-[60px]" aria-hidden="true">
        {line.map(({ id, live }) => (
          <span
            key={id}
            className={`size-2.5 rounded-full border-2 ${live ? 'border-accent bg-accent' : 'border-muted opacity-50'}`}
          />
        ))}
      </div>
      {legend && (
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-accent" aria-hidden="true" />
            someone is waiting for this
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full border-2 border-muted opacity-50" aria-hidden="true" />
            nobody is, they refreshed
          </span>
        </p>
      )}
    </>
  );
}
