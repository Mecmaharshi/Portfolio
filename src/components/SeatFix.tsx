import { useState } from 'react';
import {
  canLeave,
  canTap,
  canWait,
  HOLD_MINUTES,
  isOver,
  isStuck,
  other,
  paidThePrice,
  run,
  type Fix,
  type Move,
  type SeatState,
  type Who,
} from '../lib/seat';
import { play } from '../scripts/sound';
import { people, PhoneCard, SeatRow } from './SeatParts';

type RealFix = Exclude<Fix, 'none'>;

const fixes: { id: RealFix; name: string; how: string; price: string }[] = [
  {
    id: 'lock',
    name: 'Lock the seat',
    how: 'Once someone checks it, nobody else can touch it until they finish.',
    price: 'If someone walks away, the seat is stuck.',
  },
  {
    id: 'recheck',
    name: 'Check twice',
    how: 'Anyone can look. The site checks again at the moment you book.',
    price: 'Someone who was told “it’s free” gets turned away at the end.',
  },
  {
    id: 'hold',
    name: `Hold it for ${HOLD_MINUTES} minutes`,
    how: 'Checking saves the seat for you, but only until the time runs out.',
    price: 'The seat can sit unsold while the clock runs.',
  },
];

const nameOf = (who: Who) => people[who].name;

function describe(fix: RealFix, s: SeatState, started: boolean, priceKnown: boolean): string {
  const { phone, tickets, holder } = s;
  if (!started) return 'Start with the moves that broke it before. Then find out what this fix costs.';

  if (isStuck(fix, s)) {
    const gone = holder!;
    return `The seat is stuck. ${nameOf(gone)} is gone, ${nameOf(other(gone))} is still waiting, and nobody can buy it.`;
  }

  if (isOver(fix, s)) {
    if (tickets.length === 0) return 'Both of them walked away, so nobody bought the seat.';
    const buyer = tickets[0];
    const rest = other(buyer);
    if (phone[rest] === 'late')
      return `No double sale. But ${nameOf(rest)} was told the seat was free, and got turned away at the very last step.`;
    if (s.unsoldMinutes > 0)
      return `No double sale. But the seat sat unsold for ${s.unsoldMinutes} minutes while the clock ran.`;
    if (fix === 'recheck')
      return phone[rest] === 'left'
        ? `One ticket sold. ${nameOf(rest)} walking away did no harm here.`
        : `One ticket sold, and nobody was let down. ${priceKnown ? '' : 'Try the moves that broke it before.'}`;
    return `One ticket, no double sale. ${priceKnown ? '' : 'Now see what happens when someone walks away.'}`;
  }

  if (tickets.length === 1) {
    const rest = other(tickets[0]);
    return phone[rest] === 'free'
      ? `${nameOf(tickets[0])} has booked it. ${nameOf(rest)}’s phone still says it’s free.`
      : `${nameOf(tickets[0])} has booked it. What does ${nameOf(rest)} see now?`;
  }

  if (fix === 'recheck') {
    if (phone.a === 'left' || phone.b === 'left') {
      const gone = phone.a === 'left' ? 'a' : 'b';
      return `${nameOf(gone)} has walked away. The seat is still open to ${nameOf(other(gone))}.`;
    }
    return phone.a === 'free' && phone.b === 'free'
      ? 'Both have been told the seat is free, just like before.'
      : 'The seat isn’t saved for anyone yet. Who moves next?';
  }

  if (!holder) return `Time’s up, so the seat is open again. It sat unsold for ${s.unsoldMinutes} minutes.`;
  const rest = other(holder);
  if (phone[holder] === 'left')
    return fix === 'lock'
      ? `${nameOf(holder)} has walked away, but the site doesn’t know that. What happens to ${nameOf(rest)}?`
      : `${nameOf(holder)} has walked away, but the seat stays saved until the time runs out.`;
  if (s.unsoldMinutes > 0)
    return `Time’s up. The seat is saved for ${nameOf(holder)} now, after ${s.unsoldMinutes} minutes unsold.`;
  if (phone[rest] === 'waiting')
    return fix === 'lock'
      ? `${nameOf(rest)} has to wait until ${nameOf(holder)} finishes. What if that never happens?`
      : `${nameOf(rest)} has to wait, but only until the time runs out.`;
  return fix === 'lock'
    ? `The seat is locked for ${nameOf(holder)}.`
    : `The seat is saved for ${nameOf(holder)} for ${HOLD_MINUTES} minutes.`;
}

// Second game: pick a fix, see that the double sale is gone, then find what the fix costs.
export default function SeatFix() {
  const [fix, setFix] = useState<RealFix>('lock');
  const [moves, setMoves] = useState<Move[]>([]);
  const [found, setFound] = useState<RealFix[]>([]);
  const state = run(fix, moves);
  const { phone, tickets, holder } = state;
  const price = paidThePrice(fix, state);
  // Red only at the moments that show the price, not for every move after it
  const showingPrice = price && (isOver(fix, state) || moves.at(-1) === 'time passes');

  const move = (next: Move) => {
    const after = run(fix, [...moves, next]);
    const paid = paidThePrice(fix, after);
    setMoves([...moves, next]);
    if (paid && !found.includes(fix)) setFound([...found, fix]);
    if (paid && !price) play('fail');
    else if (isOver(fix, after)) play('chime');
    else play('ok', { step: moves.length });
  };

  const choose = (id: RealFix) => {
    setFix(id);
    setMoves([]);
    play('select');
  };

  const card = (who: Who) => (
    <PhoneCard
      who={who}
      status={phone[who]}
      reserved={holder === who}
      onTap={canTap(state, who) ? () => move(who) : undefined}
      leave={canLeave(state, who) ? () => move(`${who} leaves`) : null}
    />
  );

  const siteSays =
    tickets.length > 0
      ? `sold to ${tickets.map(nameOf).join(' and ')}`
      : holder
        ? `${fix === 'lock' ? 'locked' : 'saved'} for ${nameOf(holder)}`
        : 'seat 14 is free';

  return (
    <section
      aria-label="Game: fix the booking site"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div
        className="grid gap-2 border-b border-border bg-bg/40 p-4 sm:grid-cols-3 sm:gap-3 sm:p-6"
        role="group"
        aria-label="Choose a fix"
      >
        {fixes.map(({ id, name, how, price: cost }) => (
          <button
            key={id}
            type="button"
            aria-pressed={fix === id}
            onClick={() => choose(id)}
            className="flex flex-col rounded-xl border-2 border-border bg-surface p-3 text-left transition hover:border-muted aria-pressed:border-text"
          >
            <span className="font-semibold">{name}</span>
            {/* Phones only have room to explain the chosen fix */}
            <span className={`mt-1 text-sm leading-snug text-muted ${fix === id ? '' : 'max-sm:hidden'}`}>{how}</span>
            <span className="mt-auto block pt-1 text-sm sm:pt-3 leading-snug">
              {found.includes(id) ? (
                <span className="toy-cell block font-medium text-danger">{cost}</span>
              ) : (
                <span className="block text-muted">Price: not found yet</span>
              )}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-[1fr_1.35fr_1fr] sm:gap-5 sm:p-6">
        <div className="col-span-2 flex flex-col items-center justify-center sm:order-2 sm:col-span-1">
          <SeatRow tickets={tickets} reserved={holder} />
          <p className="mt-2 text-center text-sm text-muted">
            The booking site says <strong className="font-semibold text-text">{siteSays}</strong>
          </p>
          {fix === 'hold' && (
            <button
              type="button"
              onClick={canWait(fix, state) ? () => move('time passes') : undefined}
              aria-disabled={!canWait(fix, state)}
              className="mt-3 min-h-11 rounded-xl border border-border px-4 text-sm font-medium transition active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:active:scale-100"
            >
              Let {HOLD_MINUTES} minutes pass
            </button>
          )}
        </div>
        <div className="grid sm:order-1">{card('a')}</div>
        <div className="grid sm:order-3">{card('b')}</div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p
          className={`min-h-[4.5rem] flex-1 sm:min-h-12 ${showingPrice ? 'font-medium text-danger' : ''}`}
          aria-live="polite"
        >
          {describe(fix, state, moves.length > 0, found.includes(fix))}
        </p>
        <button
          type="button"
          onClick={() => setMoves([])}
          aria-disabled={moves.length === 0}
          className="min-h-11 shrink-0 rounded-lg bg-text px-5 text-sm font-medium text-bg transition aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          {isOver(fix, state) ? 'Play again' : 'Start over'}
        </button>
      </div>

      <p className="border-t border-border bg-bg/40 px-4 py-4 text-sm text-muted sm:px-6">
        {found.length < fixes.length
          ? `Prices you’ve found: ${found.length} of ${fixes.length}`
          : 'That’s all 3. None of these fixes sells the seat twice, and none of them is free.'}
      </p>
    </section>
  );
}
