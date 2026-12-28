import { useEffect, useRef, useState } from 'react';
import { flip, found, isSolved, newKitchen, THINGS, togglePlug, type Kitchen, type Thing } from '../lib/fuse';
import { play } from '../scripts/sound';

const FLASH_MS = 400;

const icons: Record<Thing, string[]> = {
  kettle: ['M7 9h9l2 11H5z', 'M8 9a3.5 3.5 0 0 1 7 0', 'M17 13l4-3', 'M11.5 5.5V4'],
  toaster: ['M4 19v-8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8z', 'M8 8V4h8v4', 'M20 12h2v3', 'M7 19v2M17 19v2'],
  fridge: ['M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M5 10h14', 'M9 6v1.5M9 13v3'],
};

const same = [
  ['The switch turns itself off', 'Stop asking the Expert'],
  ['You flip it back to see if it holds', 'Check on the Expert again'],
  ['The kitchen works without the broken one', 'The Regular answers instead'],
];

function describe(kitchen: Kitchen): string {
  const broken = found(kitchen);
  const name = broken && `the ${broken}`;
  switch (kitchen.last) {
    case 'start':
      return 'The kitchen has just gone dark. One of these three is broken, but which? Tap a thing to unplug it. Tap the switch to try again.';
    case 'tripped':
      if (broken)
        return `Off again, so it has to be ${name}. Unplug it${kitchen.plugged.length < THINGS.length ? ', plug the others in,' : ''} and flip the switch.`;
      return 'Click. It turned itself off again, so the broken one is still plugged in.';
    case 'holds':
      if (isSolved(kitchen)) return `It holds. It was ${name}, and the rest of the kitchen works without it.`;
      if (broken) return `It holds, so it has to be ${name}. Now plug the others back in.`;
      return 'It holds, so the broken one is something you unplugged. Plug them back in, one at a time.';
    case 'off':
      return 'You turned the kitchen off.';
    case 'unplugged':
      if (kitchen.on) return 'Unplugged. The rest still has power.';
      return 'Unplugged. Now flip the switch and see if it holds.';
    case 'plugged':
      return 'Plugged in. Now flip the switch and see if it holds.';
  }
}

function Lever({ on }: { on: boolean }) {
  return (
    <span
      className={`flex h-20 w-12 rounded-lg border-2 border-border p-1 transition-colors ${on ? 'bg-ok' : 'bg-danger'}`}
      aria-hidden="true"
    >
      <span className={`h-8 w-full rounded bg-surface shadow transition-transform ${on ? '' : 'translate-y-8.5'}`} />
    </span>
  );
}

// Payoff of "The AI that wouldn't answer": the circuit breaker everyone already has at home.
export default function KitchenSwitch() {
  const [kitchen, setKitchen] = useState(newKitchen);
  // The lights come on for a moment before the switch trips
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const lit = kitchen.on || flash;
  const solved = isSolved(kitchen);

  const settle = (next: Kitchen) => {
    setFlash(false);
    setKitchen(next);
    if (next.last === 'tripped') play('fail');
    else if (isSolved(next)) play('chime');
    else play(next.last === 'holds' ? 'ok' : 'switch');
  };

  const flipSwitch = () => {
    if (flash) return;
    const next = flip(kitchen);
    if (next.last !== 'tripped' || matchMedia('(prefers-reduced-motion: reduce)').matches) return settle(next);
    play('switch');
    setFlash(true);
    timer.current = setTimeout(() => settle(next), FLASH_MS);
  };

  const plug = (thing: Thing) => {
    if (!flash) settle(togglePlug(kitchen, thing));
  };

  return (
    <section
      aria-label="Game: the dark kitchen"
      className="not-prose my-10 overflow-hidden rounded-2xl border border-border bg-surface text-base lg:-mx-16"
    >
      <div className="grid sm:grid-cols-[17rem_1fr]">
        <div className="grid grid-cols-3 justify-items-center gap-2 border-b border-border p-4 sm:border-r sm:border-b-0 sm:py-6">
          <button
            type="button"
            role="switch"
            aria-checked={kitchen.on}
            onClick={flipSwitch}
            className="grid w-full touch-manipulation justify-items-center gap-2 rounded-xl py-2 text-sm font-semibold transition hover:bg-surface-2 active:scale-95"
          >
            <Lever on={lit} />
            Kitchen
          </button>
          {['Bedroom', 'Hallway'].map((room) => (
            <div key={room} className="grid justify-items-center gap-2 py-2 text-sm text-muted">
              <span className="opacity-60">
                <Lever on />
              </span>
              {room}
            </div>
          ))}
        </div>
        {/* The room keeps its own colors in both themes: it is lit or dark because of the switch */}
        <div
          className={`grid grid-cols-3 gap-2 p-4 transition-colors duration-150 sm:gap-3 sm:p-6 ${lit ? 'bg-[#ffe9b8] text-[#1c1917]' : 'bg-[#1b1a1f] text-[#b5afa6]'}`}
        >
          {THINGS.map((thing) => {
            const plugged = kitchen.plugged.includes(thing);
            return (
              <button
                key={thing}
                type="button"
                aria-pressed={plugged}
                onClick={() => plug(thing)}
                className={`grid touch-manipulation content-center justify-items-center gap-1 rounded-xl border-2 border-current/40 py-4 transition active:scale-95 ${plugged ? '' : 'border-dashed'}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`size-10 transition-opacity ${plugged ? '' : 'opacity-40'}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {icons[thing].map((d) => (
                    <path key={d} d={d} />
                  ))}
                </svg>
                <span className="font-semibold capitalize">{thing}</span>
                <span className="text-sm">{plugged ? 'plugged in' : 'unplugged'}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="min-h-34 border-t border-border px-4 py-4 sm:min-h-22 sm:px-6" aria-live="polite">
        <span key={`${kitchen.checks}-${kitchen.last}`} className="log-line block">
          {describe(kitchen)}
        </span>
      </p>

      {solved && (
        <div className="border-t border-border bg-bg/40 px-4 py-4 sm:px-6">
          <p className="font-medium">You and that switch just did what a circuit breaker in software does.</p>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="w-1/2 py-1 pr-4 font-normal">In your kitchen</th>
                <th className="py-1 font-normal">In the chat</th>
              </tr>
            </thead>
            <tbody>
              {same.map(([home, chat]) => (
                <tr key={home} className="border-t border-border align-top">
                  <td className="py-2 pr-4">{home}</td>
                  <td className="py-2 font-medium">{chat}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => {
              play('select');
              setKitchen(newKitchen());
            }}
            className="mt-3 min-h-11 rounded-xl border border-border px-4 text-sm font-medium transition hover:border-muted active:scale-95"
          >
            Break something else
          </button>
        </div>
      )}
    </section>
  );
}
