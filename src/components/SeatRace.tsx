import { useState } from 'react';
import { isOver, other, run, canTap, type Who } from '../lib/seat';
import { play } from '../scripts/sound';
import { people, PhoneCard, SeatRow } from './SeatParts';

// Every order that can happen. After "aab" Ravi is told the seat is sold, so there is no fourth step.
const TOTAL_ORDERS = 6;

const isDouble = (order: string) => run('none', [...order] as Who[]).tickets.length === 2;

// Playable race condition: the reader controls both buyers and tries to sell one seat twice.
export default function SeatRace() {
  const [order, setOrder] = useState<Who[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const state = run('none', order);
  const { phone, tickets } = state;
  const over = isOver('none', state);
  const double = tickets.length === 2;

  const tap = (who: Who) => {
    const next = [...order, who];
    const result = run('none', next);
    setOrder(next);
    if (!isOver('none', result)) {
      play('ok', { step: next.length - 1 });
      return;
    }
    play(result.tickets.length === 2 ? 'fail' : 'chime');
    const key = next.join('');
    if (!found.includes(key)) setFound([...found, key]);
  };

  const message = (() => {
    if (order.length === 0) return 'Tap a phone. Each tap moves that person one step, and you decide who goes next.';
    if (double)
      return 'You sold one seat twice. Both of them checked, and both were told it was free. That was true when they looked.';
    if (over) {
      const buyer = people[tickets[0]].name;
      const late = people[other(tickets[0])].name;
      return `One seat, one ticket. ${late} looked after ${buyer} had booked, so the site gave the right answer. ${
        found.some(isDouble) ? 'That order is safe.' : 'Can you make it go wrong?'
      }`;
    }
    if (tickets.length === 1) {
      const buyer = people[tickets[0]].name;
      const rest = other(tickets[0]);
      return phone[rest] === 'free'
        ? `${buyer} has booked it. But ${people[rest].name}’s phone still says it’s free.`
        : `${buyer} has booked it. ${people[rest].name} hasn’t looked yet.`;
    }
    if (phone.a === 'free' && phone.b === 'free') return 'Now both of them have been told the seat is free.';
    return `${people[order[0]].name} sees a free seat, but hasn’t booked it yet. Who moves next?`;
  })();

  const card = (who: Who) => (
    <PhoneCard who={who} status={phone[who]} onTap={canTap(state, who) ? () => tap(who) : undefined} />
  );

  return (
    <section
      aria-label="Game: sell one seat to two people"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-[1fr_1.35fr_1fr] sm:gap-5 sm:p-6">
        <div className="col-span-2 flex flex-col items-center justify-center sm:order-2 sm:col-span-1">
          <SeatRow tickets={tickets} />
          <p className="mt-2 text-center text-sm text-muted">
            The booking site says{' '}
            <strong className={`font-semibold ${double ? 'text-danger' : 'text-text'}`}>
              {tickets.length === 0 ? 'seat 14 is free' : `sold to ${tickets.map((t) => people[t].name).join(' and ')}`}
            </strong>
          </p>
        </div>
        <div className="grid sm:order-1">{card('a')}</div>
        <div className="grid sm:order-3">{card('b')}</div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p
          className={`min-h-[4.5rem] flex-1 sm:min-h-12 ${double ? 'font-medium text-danger' : ''}`}
          aria-live="polite"
        >
          {message}
        </p>
        <button
          type="button"
          onClick={() => setOrder([])}
          aria-disabled={order.length === 0}
          className="min-h-11 shrink-0 rounded-lg bg-text px-5 text-sm font-medium text-bg transition aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          {over ? 'Play again' : 'Start over'}
        </button>
      </div>

      <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
        <p className="text-sm text-muted">
          {found.length < TOTAL_ORDERS
            ? `Orders you’ve found: ${found.length} of ${TOTAL_ORDERS}`
            : 'That’s all 6. Four of them sell the seat twice. The only safe ones are where one person finishes before the other starts.'}
        </p>
        <ol className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {Array.from({ length: TOTAL_ORDERS }, (_, i) => {
            const key = found[i];
            if (!key) return <li key={i} className="h-14 rounded-lg border border-dashed border-border" />;
            const bad = isDouble(key);
            return (
              <li
                key={i}
                className={`toy-cell flex h-14 flex-col items-center justify-center gap-1.5 rounded-lg border bg-surface ${bad ? 'border-danger' : 'border-ok'}`}
              >
                <span className="flex gap-1" aria-hidden="true">
                  {[...key].map((who, step) => (
                    <span
                      key={step}
                      className="size-2.5 rounded-full"
                      style={{ background: people[who as Who].color }}
                    />
                  ))}
                </span>
                <span className="sr-only">{[...key].map((who) => people[who as Who].name).join(', ')}:</span>
                <span className={`text-xs font-medium ${bad ? 'text-danger' : 'text-ok'}`}>
                  {bad ? 'sold twice' : 'sold once'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
