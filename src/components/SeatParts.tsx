import type { Phone, Who } from '../lib/seat';

export const people = {
  a: { name: 'Asha', color: 'var(--signal)' },
  b: { name: 'Ravi', color: 'var(--accent-ink)' },
} as const;

const labels: Record<Phone, { screen: string; action: string }> = {
  idle: { screen: 'Is it free?', action: 'Check the seat' },
  free: { screen: 'It’s free', action: 'Book it' },
  waiting: { screen: 'Wait…', action: 'In line' },
  booked: { screen: 'Booked!', action: 'Has a ticket' },
  sold: { screen: 'Sold out', action: 'Too late' },
  late: { screen: 'Just sold', action: 'Turned away' },
  left: { screen: 'Gone', action: 'Walked away' },
  expired: { screen: 'Time’s up', action: 'Check again' },
};

interface PhoneCardProps {
  who: Who;
  status: Phone;
  reserved?: boolean;
  onTap?: () => void;
  // Adds the "Walk away" button; `leave: null` shows it switched off so the layout doesn't jump
  leave?: (() => void) | null;
}

// Buttons use aria-disabled rather than disabled, so keyboard focus isn't lost when a move runs out.
export function PhoneCard({ who, status, reserved = false, onTap, leave }: PhoneCardProps) {
  const { name, color } = people[who];
  const { action } = labels[status];
  const screen = status === 'free' && reserved ? 'Saved' : labels[status].screen;
  return (
    <div className="flex flex-col rounded-3xl border-2 bg-bg p-3 sm:p-4" style={{ borderColor: color }}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden="true" />
        {name}
      </p>
      <div className="my-3 grid flex-1 place-content-center rounded-xl bg-surface-2 px-2 py-5 text-center">
        <p className="text-xs text-muted">Seat 14</p>
        <p key={screen} className="toy-cell font-display text-xl font-semibold tracking-tight">
          {screen}
        </p>
      </div>
      <button
        type="button"
        onClick={onTap}
        aria-disabled={!onTap}
        aria-label={`${name}: ${action}`}
        className="min-h-11 rounded-xl px-2 text-sm font-semibold transition active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:active:scale-100"
        style={onTap ? { background: color, color: 'var(--bg)' } : { background: 'var(--surface-2)' }}
      >
        {action}
      </button>
      {leave !== undefined && (
        <button
          type="button"
          onClick={leave ?? undefined}
          aria-disabled={!leave}
          aria-label={`${name}: Walk away`}
          className="mt-2 min-h-11 rounded-xl border border-border px-2 text-sm font-medium transition active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:active:scale-100"
        >
          Walk away
        </button>
      )}
    </div>
  );
}

// A row of cinema seats with only number 14 left. Ticket holders sit down in it, both of them if it comes to that.
// `reserved` draws a dashed outline of the person the seat is being kept for.
export function SeatRow({ tickets, reserved = null }: { tickets: Who[]; reserved?: Who | null }) {
  const double = tickets.length === 2;
  return (
    <svg viewBox="0 22 320 110" className="block w-full max-w-sm" aria-hidden="true">
      {[12, 13, 14, 15, 16].map((number, i) => {
        const last = number === 14;
        const x = 32 + i * 64;
        return (
          <g key={number} transform={`translate(${x} 0)`} opacity={last ? 1 : 0.45}>
            <g style={last && double ? { animation: 'shake 450ms ease-in-out' } : undefined}>
              <rect
                x={-25}
                y={48}
                width={50}
                height={62}
                rx={12}
                fill={last ? 'var(--accent)' : 'var(--border)'}
                stroke={last && double ? 'var(--danger)' : 'none'}
                strokeWidth={4}
              />
              {last && reserved && (
                <g
                  key={`for-${reserved}`}
                  className="toy-cell"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                >
                  <circle
                    cy={46}
                    r={19}
                    fill="var(--surface)"
                    stroke={people[reserved].color}
                    strokeWidth={3}
                    strokeDasharray="6 4"
                  />
                  <text
                    y={52}
                    textAnchor="middle"
                    fill={people[reserved].color}
                    style={{ font: '600 17px var(--font-sans)' }}
                  >
                    {people[reserved].name[0]}
                  </text>
                </g>
              )}
              {last &&
                tickets.map((who, n) => {
                  const cx = double ? (n === 0 ? -15 : 15) : 0;
                  return (
                    <g key={who} className="toy-cell" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
                      <circle cx={cx} cy={46} r={19} fill={people[who].color} stroke="var(--surface)" strokeWidth={3} />
                      <text
                        x={cx}
                        y={52}
                        textAnchor="middle"
                        fill="var(--bg)"
                        style={{ font: '600 17px var(--font-sans)' }}
                      >
                        {people[who].name[0]}
                      </text>
                    </g>
                  );
                })}
              <rect x={-29} y={96} width={58} height={24} rx={8} fill={last ? 'var(--accent-ink)' : 'var(--muted)'} />
              <text y={113} textAnchor="middle" fill="var(--bg)" style={{ font: '600 13px var(--font-mono)' }}>
                {number}
              </text>
            </g>
          </g>
        );
      })}
      <rect x={8} y={124} width={304} height={4} rx={2} fill="var(--border)" />
    </svg>
  );
}
