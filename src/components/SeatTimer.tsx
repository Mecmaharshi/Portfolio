import { useEffect, useState } from 'react';
import { HOLD_MINUTES } from '../lib/seat';

const TOTAL = HOLD_MINUTES * 60;

// The countdown bar people know from booking sites, running for real from the moment it scrolls into view.
export default function SeatTimer() {
  const [left, setLeft] = useState(TOTAL);

  useEffect(() => {
    const end = Date.now() + TOTAL * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="not-prose my-8 overflow-hidden rounded-2xl border border-border bg-surface text-base">
      <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <p>
          <span className="block font-semibold">{left > 0 ? 'Seat 14 is saved for you' : 'Time’s up'}</span>
          <span className="block text-sm text-muted">
            {left > 0 ? 'Finish booking in time to keep it' : 'Seat 14 has gone to the next person'}
          </span>
        </p>
        <span role="timer" className="font-display text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="h-1.5 bg-surface-2" aria-hidden="true">
        <div className="h-full bg-accent" style={{ width: `${(left / TOTAL) * 100}%` }} />
      </div>
    </div>
  );
}
