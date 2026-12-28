import { useEffect, useReducer } from 'react';
import { PEOPLE, seconds, TICKS_PER_SECOND } from '../lib/crowd';
import {
  costs,
  isDown,
  isLive,
  isRescued,
  openStorm,
  SHORT_LINE,
  tickStorm,
  type Lever,
  type Levers,
  type Person,
  type Storm,
} from '../lib/storm';
import { play } from '../scripts/sound';
import { Phones, ShopLine, type PhoneState } from './CrowdParts';

const fixes: {
  id: Lever;
  name: string;
  how: string;
  working: string;
  price: string;
  bill: (cost: number) => string;
}[] = [
  {
    id: 'shed',
    name: 'Turn people away',
    how: `Only ${SHORT_LINE} can be in line. Everyone else hears “too busy” straight away.`,
    working: 'New requests are being turned away, so the line can shrink.',
    price: 'People hear “too busy”, even when the shop is working again.',
    bill: (cost) => `${cost} times, someone was told “too busy”.`,
  },
  {
    id: 'skip',
    name: 'Skip dead requests',
    how: 'Before making a page, check that someone is still waiting for it.',
    working: 'The shop is throwing out requests nobody is waiting for.',
    price: 'Checking every request takes time too.',
    bill: (cost) => `The shop spent ${cost.toFixed(1)} seconds just checking who was still there.`,
  },
  {
    id: 'space',
    name: 'Make them wait longer',
    how: 'Every time a page fails, that person’s next try comes later.',
    working: 'People are trying less often, so the line can shrink.',
    price: 'People are kept waiting after the shop is ready for them.',
    bill: (cost) => `For ${cost.toFixed(1)} seconds the shop was working while people were still told to wait.`,
  },
];
const LEVERS = fixes.map((fix) => fix.id);

interface Game {
  storm: Storm | null;
  levers: Levers;
  found: Lever[];
}
type Action = 'open' | 'tick' | 'reset' | { toggle: Lever };

function reducer(game: Game, action: Action): Game {
  if (action === 'open') return { ...game, storm: openStorm(game.levers) };
  if (action === 'reset') return { ...game, storm: null };
  if (action !== 'tick') return { ...game, levers: { ...game.levers, [action.toggle]: !game.levers[action.toggle] } };
  if (!game.storm || isRescued(game.storm)) return game;
  const storm = tickStorm(game.storm, game.levers);
  if (!isRescued(storm)) return { ...game, storm };
  const paid = LEVERS.filter((id) => costs[id](storm) > 0 && !game.found.includes(id));
  return { ...game, storm, found: [...game.found, ...paid] };
}

const phoneState = (storm: Storm, person: Person): PhoneState =>
  person.state === 'pausing' ? Math.max(1, Math.ceil(seconds(person.until - storm.ticks))) : person.state;

function describe(storm: Storm | null, levers: Levers): string {
  const on = fixes.filter((fix) => levers[fix.id]);
  if (!storm)
    return on.length === 0
      ? 'Open the sale and see if you can rescue it, or switch on a fix first.'
      : 'Ready. Open the sale and see how it holds up.';
  if (isRescued(storm)) {
    const bills = fixes.filter((fix) => costs[fix.id](storm) > 0).map((fix) => fix.bill(costs[fix.id](storm)));
    return `Everyone’s in after ${Math.round(seconds(storm.ticks))} seconds. ${bills.join(' ')}`;
  }
  if (isDown(storm)) return 'The shop is down, and the crowd is already refreshing.';
  if (on.length === 1) return on[0].working;
  if (on.length > 1) return 'Your fixes are working together. Watch the line.';
  return seconds(storm.ticks) < 12
    ? 'The shop is fixed, but it’s busy with old requests. Switch on a fix.'
    : 'Still stuck. It will stay like this until you switch something on.';
}

// Second game: the crowd refreshes by itself, and the reader rescues the shop with fixes that each cost something.
export default function ShopRescue() {
  const [{ storm, levers, found }, dispatch] = useReducer(reducer, {
    storm: null,
    levers: { shed: false, skip: false, space: false },
    found: [],
  });
  const done = storm !== null && isRescued(storm);
  const running = storm !== null && !done;
  const down = storm !== null && isDown(storm);
  const servedCount = storm ? storm.people.filter((person) => person.state === 'served').length : 0;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => dispatch('tick'), 1000 / TICKS_PER_SECOND);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (done) play('chime');
    else if (servedCount > 0) play('ok', { step: servedCount });
  }, [servedCount, done]);

  useEffect(() => {
    if (running) play(down ? 'fail' : 'switch');
  }, [running, down]);

  return (
    <section
      aria-label="Game: rescue the shop"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div className="grid justify-items-center gap-4 p-4 sm:p-6">
        <Phones people={storm ? storm.people.map((person) => phoneState(storm, person)) : Array(PEOPLE).fill('idle')} />
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="min-h-24 flex-1 sm:min-h-12" aria-live="polite">
          {describe(storm, levers)}
        </p>
        <button
          type="button"
          onClick={() => dispatch(storm ? 'reset' : 'open')}
          className="min-h-11 shrink-0 rounded-lg bg-text px-5 text-sm font-medium text-bg transition active:scale-[0.97]"
        >
          {!storm ? 'Open the sale' : done ? 'Play again' : 'Start over'}
        </button>
      </div>

      <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
        <ShopLine
          legend={false}
          status={!storm ? 'closed' : down ? 'down' : 'working'}
          seconds={storm ? seconds(storm.ticks) : 0}
          line={(storm?.line ?? []).map((request) => ({ id: request.id, live: isLive(storm!, request) }))}
        />
      </div>

      <div
        className="grid gap-2 border-t border-border p-4 sm:grid-cols-3 sm:gap-3 sm:p-6"
        role="group"
        aria-label="Fixes you can switch on"
      >
        {fixes.map(({ id, name, how, price }) => (
          <button
            key={id}
            type="button"
            role="switch"
            aria-checked={levers[id]}
            onClick={() => {
              dispatch({ toggle: id });
              play('select');
            }}
            className="group flex touch-manipulation flex-col rounded-xl border-2 border-border bg-surface p-3 text-left transition hover:border-muted aria-checked:border-text"
          >
            <span className="flex w-full items-center justify-between gap-3">
              <span className="font-semibold">{name}</span>
              <span
                className="flex h-5 w-9 shrink-0 items-center rounded-full bg-muted p-0.5 transition-colors group-aria-checked:bg-ok"
                aria-hidden="true"
              >
                <span className="size-4 rounded-full bg-surface transition-transform group-aria-checked:translate-x-4" />
              </span>
            </span>
            {/* Hidden on phones during the rescue, so the line and all three switches fit on one screen */}
            <span className={`mt-1 text-sm leading-snug text-muted ${running ? 'max-sm:hidden' : ''}`}>{how}</span>
            <span className="mt-auto block pt-1 text-sm leading-snug sm:pt-3">
              {found.includes(id) ? (
                <span className="toy-cell block font-medium text-danger">{price}</span>
              ) : (
                <span className="block text-muted">Price: not found yet</span>
              )}
            </span>
          </button>
        ))}
      </div>

      <p className="border-t border-border bg-bg/40 px-4 py-4 text-sm text-muted sm:px-6">
        {found.length < fixes.length
          ? `Prices you’ve found: ${found.length} of ${fixes.length}. You can switch on more than one fix.`
          : 'That’s all 3. None of them is free, which is why real systems often mix them.'}
      </p>
    </section>
  );
}
