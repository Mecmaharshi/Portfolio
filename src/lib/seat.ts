// Rules behind the "one seat, two people" games. Turn-based: every move is one thing one person does,
// so the reader decides the order. `none` is the broken site; the others are three ways to fix it.

export type Who = 'a' | 'b';
export type Fix = 'none' | 'lock' | 'recheck' | 'hold';
export type Move = Who | 'a leaves' | 'b leaves' | 'time passes';
export type Phone = 'idle' | 'free' | 'waiting' | 'booked' | 'sold' | 'late' | 'left' | 'expired';

export const HOLD_MINUTES = 5;

export interface SeatState {
  phone: Record<Who, Phone>;
  tickets: Who[];
  // Who the seat is locked or held for
  holder: Who | null;
  // Minutes the seat spent held without being bought
  unsoldMinutes: number;
}

export const other = (who: Who): Who => (who === 'a' ? 'b' : 'a');

const start: SeatState = { phone: { a: 'idle', b: 'idle' }, tickets: [], holder: null, unsoldMinutes: 0 };
const reserves = (fix: Fix) => fix === 'lock' || fix === 'hold';

export const canTap = (s: SeatState, who: Who) => ['idle', 'free', 'expired'].includes(s.phone[who]);
export const canLeave = (s: SeatState, who: Who) => s.phone[who] === 'free';
export const canWait = (fix: Fix, s: SeatState) => fix === 'hold' && s.holder !== null;

function apply(fix: Fix, s: SeatState, move: Move): SeatState {
  if (move === 'time passes') {
    if (!canWait(fix, s)) return s;
    const from = s.holder!;
    const next = other(from);
    const phone = { ...s.phone };
    if (phone[from] === 'free') phone[from] = 'expired';
    const promoted = phone[next] === 'waiting';
    if (promoted) phone[next] = 'free';
    return { ...s, phone, holder: promoted ? next : null, unsoldMinutes: s.unsoldMinutes + HOLD_MINUTES };
  }

  if (move === 'a leaves' || move === 'b leaves') {
    const who = move === 'a leaves' ? 'a' : 'b';
    // The site can't tell that someone put their phone down, so a lock or hold stays in place
    return canLeave(s, who) ? { ...s, phone: { ...s.phone, [who]: 'left' } } : s;
  }

  const who = move;
  if (!canTap(s, who)) return s;
  const sold = s.tickets.length > 0;

  if (s.phone[who] !== 'free') {
    if (sold) return { ...s, phone: { ...s.phone, [who]: 'sold' } };
    if (reserves(fix) && s.holder && s.holder !== who) return { ...s, phone: { ...s.phone, [who]: 'waiting' } };
    return { ...s, phone: { ...s.phone, [who]: 'free' }, holder: reserves(fix) ? who : null };
  }

  if (fix === 'recheck' && sold) return { ...s, phone: { ...s.phone, [who]: 'late' } };
  const phone = { ...s.phone, [who]: 'booked' as Phone };
  if (phone[other(who)] === 'waiting') phone[other(who)] = 'sold';
  return { ...s, phone, tickets: [...s.tickets, who], holder: null };
}

export const run = (fix: Fix, moves: Move[]) => moves.reduce((s, move) => apply(fix, s, move), start);

// A lock with nobody left to release it
export const isStuck = (fix: Fix, s: SeatState) =>
  fix === 'lock' && s.holder !== null && s.phone[s.holder] === 'left' && s.phone[other(s.holder)] === 'waiting';

const finished = (s: SeatState, who: Who) => ['booked', 'sold', 'late', 'left'].includes(s.phone[who]);
export const isOver = (fix: Fix, s: SeatState) => isStuck(fix, s) || (finished(s, 'a') && finished(s, 'b'));

// Has this game shown what the fix costs?
export function paidThePrice(fix: Fix, s: SeatState) {
  if (fix === 'lock') return isStuck(fix, s);
  if (fix === 'recheck') return s.phone.a === 'late' || s.phone.b === 'late';
  return fix === 'hold' && s.unsoldMinutes > 0;
}
