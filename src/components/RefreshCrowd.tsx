import { useEffect, useReducer } from 'react';
import {
  canRefresh,
  DOWN_SECONDS,
  isDone,
  isDown,
  isWanted,
  openSale,
  PEOPLE,
  refresh,
  seconds,
  tick,
  TICKS_PER_SECOND,
  type Crowd,
} from '../lib/crowd';
import { play } from '../scripts/sound';
import { Phones, ShopLine } from './CrowdParts';

interface Attempt {
  refreshes: number;
  seconds: number;
}
interface Game {
  crowd: Crowd | null;
  attempts: Attempt[];
}
type Action = 'open' | 'refresh' | 'tick' | 'reset';

const KEEP_ATTEMPTS = 5;

function reducer(game: Game, action: Action): Game {
  if (action === 'open') return { ...game, crowd: openSale() };
  if (action === 'reset') return { ...game, crowd: null };
  if (!game.crowd) return game;
  if (action === 'refresh') return { ...game, crowd: refresh(game.crowd) };
  if (isDone(game.crowd)) return game;
  const crowd = tick(game.crowd);
  if (!isDone(crowd)) return { ...game, crowd };
  const attempt = { refreshes: crowd.refreshes, seconds: seconds(crowd.ticks) };
  return { crowd, attempts: [...game.attempts, attempt].slice(-KEEP_ATTEMPTS) };
}

const times = (n: number) => (n === 1 ? '1 refresh' : `${n} refreshes`);

function describe(crowd: Crowd | null): string {
  if (!crowd) return 'Ten people want the same page the moment the sale opens. You’re all ten of them.';
  if (isDone(crowd)) {
    if (crowd.wasted === 0)
      return `Everyone got their page after ${Math.round(seconds(crowd.ticks))} seconds, because nobody refreshed. Now try it the way people really behave.`;
    return `Everyone got in after ${Math.round(seconds(crowd.ticks))} seconds. The shop was only down for ${DOWN_SECONDS}. It spent ${Math.round(seconds(crowd.wasted))} more making ${crowd.wasted} pages that nobody was waiting for.`;
  }
  if (!canRefresh(crowd)) return 'The line is full. Nothing you tap will help now.';
  if (isDown(crowd))
    return crowd.refreshes < 3
      ? 'The shop has gone down and the page won’t load. Do what you’d normally do.'
      : 'Still nothing. The line is getting longer.';
  return crowd.line.some((request) => !isWanted(crowd, request))
    ? 'The shop is fixed and working at full speed. But it answers the oldest requests first, and nobody is waiting for those any more.'
    : 'The shop is fixed, and everyone still in line is really waiting.';
}

// Playable retry storm: the reader is a crowd whose refreshing keeps a shop down after it has been fixed.
export default function RefreshCrowd() {
  const [{ crowd, attempts }, dispatch] = useReducer(reducer, { crowd: null, attempts: [] });
  const done = crowd !== null && isDone(crowd);
  const running = crowd !== null && !done;
  const down = crowd !== null && isDown(crowd);
  const servedCount = crowd ? crowd.served.filter(Boolean).length : 0;
  const refreshable = crowd !== null && canRefresh(crowd);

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

  const open = () => dispatch('open');
  const refreshAll = () => {
    dispatch('refresh');
    play('tick');
  };
  const main = !crowd
    ? { label: 'Open the sale', onClick: open }
    : done
      ? { label: 'Everyone’s in', onClick: undefined }
      : refreshable
        ? { label: 'Refresh', onClick: refreshAll }
        : { label: 'The line is full', onClick: undefined };

  const slowest = Math.max(...attempts.map((attempt) => attempt.seconds));
  const compared = attempts.some((a) => a.refreshes <= 1) && attempts.some((a) => a.refreshes >= 4);

  return (
    <section
      aria-label="Game: why won’t it load?"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div className="grid justify-items-center gap-5 p-4 sm:p-6">
        <Phones
          people={Array.from({ length: PEOPLE }, (_, who) =>
            !crowd ? 'idle' : crowd.served[who] ? 'served' : 'asking',
          )}
        />
        <button
          type="button"
          onClick={main.onClick}
          aria-disabled={!main.onClick}
          className="min-h-14 w-full max-w-lg touch-manipulation rounded-xl bg-text px-5 text-lg font-semibold text-bg transition select-none active:scale-[0.97] aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:active:scale-100"
        >
          {main.label}
        </button>
      </div>

      <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
        <ShopLine
          status={!crowd ? 'closed' : down ? 'down' : 'working'}
          seconds={crowd ? seconds(crowd.ticks) : 0}
          line={(crowd?.line ?? []).map((request) => ({ id: request.id, live: isWanted(crowd!, request) }))}
        />
      </div>

      <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="min-h-24 flex-1 sm:min-h-12" aria-live="polite">
          {describe(crowd)}
        </p>
        <button
          type="button"
          onClick={() => dispatch('reset')}
          aria-disabled={!crowd}
          className="min-h-11 shrink-0 rounded-lg border border-border px-5 text-sm font-medium transition aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          {done ? 'Play again' : 'Start over'}
        </button>
      </div>

      {attempts.length > 0 && (
        <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
          <p className={compared ? 'font-medium' : 'text-sm text-muted'}>
            {compared
              ? `Same shop, same ${DOWN_SECONDS}-second problem. The only thing that changed is how often you refreshed.`
              : 'Your attempts. Can you make it faster, or slower?'}
          </p>
          <ol className="mt-3 grid gap-2 text-sm">
            {attempts.map((attempt, i) => (
              <li key={i} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
                <span className="text-muted">{times(attempt.refreshes)}</span>
                <span
                  className="h-3 rounded-full bg-accent"
                  style={{ width: `${(attempt.seconds / slowest) * 100}%` }}
                  aria-hidden="true"
                />
                <span className="text-right font-medium tabular-nums">{Math.round(attempt.seconds)}s</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
