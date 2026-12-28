// Rules behind the kitchen game: one of three things is broken and trips the switch whenever it has power.
// The reader finds it by unplugging things and flipping the switch back on.
export type Thing = 'kettle' | 'toaster' | 'fridge';
export const THINGS: Thing[] = ['kettle', 'toaster', 'fridge'];

export interface Kitchen {
  on: boolean;
  plugged: Thing[];
  // Decided the first time the switch is flipped with something unplugged, among what is still plugged in,
  // so that everyone sees at least one check fail
  broken: Thing | null;
  // What could still be the broken one, judging by what the reader has seen
  suspects: Thing[];
  // Times the switch was flipped back on
  checks: number;
  last: 'start' | 'tripped' | 'holds' | 'off' | 'plugged' | 'unplugged';
}

export const newKitchen = (): Kitchen => ({
  on: false,
  plugged: THINGS,
  broken: null,
  suspects: THINGS,
  checks: 0,
  last: 'start',
});

// Power reaches everything that is plugged in: either the switch trips, or it holds
function power(kitchen: Kitchen): Kitchen {
  const { plugged, broken, suspects } = kitchen;
  const trips = broken === null || plugged.includes(broken);
  return {
    ...kitchen,
    on: !trips,
    suspects: suspects.filter((thing) => plugged.includes(thing) === trips),
    last: trips ? 'tripped' : 'holds',
  };
}

export function flip(kitchen: Kitchen, random: () => number = Math.random): Kitchen {
  if (kitchen.on) return { ...kitchen, on: false, last: 'off' };
  const { plugged } = kitchen;
  const choices = plugged.length > 0 ? plugged : THINGS;
  const broken =
    kitchen.broken ?? (plugged.length < THINGS.length ? choices[Math.floor(random() * choices.length)] : null);
  return power({ ...kitchen, broken, checks: kitchen.checks + 1 });
}

export function togglePlug(kitchen: Kitchen, thing: Thing): Kitchen {
  const unplug = kitchen.plugged.includes(thing);
  const plugged = THINGS.filter((other) => (other === thing ? !unplug : kitchen.plugged.includes(other)));
  const next: Kitchen = { ...kitchen, plugged, last: unplug ? 'unplugged' : 'plugged' };
  return kitchen.on && !unplug ? power(next) : next;
}

// The one the reader can be sure about, once there is only one left
export const found = ({ suspects }: Kitchen) => (suspects.length === 1 ? suspects[0] : null);

export const isSolved = (kitchen: Kitchen) =>
  kitchen.on && found(kitchen) !== null && kitchen.plugged.length === THINGS.length - 1;
