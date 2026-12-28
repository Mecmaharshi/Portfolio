// Rules behind the second refresh game: the crowd refreshes by itself and the reader runs the shop.
// Same shop as in crowd.ts (one request per tick, oldest first), plus three fixes that can be combined.
import { DOWN_SECONDS, LINE_LIMIT, PEOPLE, TICKS_PER_SECOND, type Request } from './crowd';

// shed: refuse new requests when the line is long. skip: check that someone still waits before making a page.
// space: everyone waits longer after each failed try.
export type Lever = 'shed' | 'skip' | 'space';
export type Levers = Record<Lever, boolean>;

export const SHORT_LINE = 5;
// Requests the shop can check in the time it takes to make one page
const CHECKS_PER_TICK = 4;
const LONGEST_PAUSE = 8 * TICKS_PER_SECOND;

export interface Person {
  state: 'asking' | 'busy' | 'pausing' | 'served';
  // Tick at which they give up on this try, or start the next one
  until: number;
  request: number | null;
  // How many times in a row they have been made to wait longer
  level: number;
}

export interface Storm {
  ticks: number;
  line: Request[];
  people: Person[];
  nextId: number;
  // What each fix has cost so far: people refused, ticks spent checking, and ticks when the shop was
  // working while someone was still being made to wait
  refused: number;
  checking: number;
  held: number;
}

// Between 1.4 and 2.2 seconds, so the crowd doesn't move in step. Together they ask faster than the shop can answer
const patience = (who: number) => 7 + ((who * 3) % 5);
const pause = (level: number) => Math.min(TICKS_PER_SECOND * 2 ** (level - 1), LONGEST_PAUSE);

export const isLive = (s: Storm, request: Request) => s.people[request.who].request === request.id;
export const isRescued = (s: Storm) => s.people.every((person) => person.state === 'served');
export const isDown = (s: Storm) => s.ticks < DOWN_SECONDS * TICKS_PER_SECOND;

function ask(s: Storm, who: number, levers: Levers) {
  const person = s.people[who];
  if (s.line.length >= (levers.shed ? SHORT_LINE : LINE_LIMIT)) {
    const level = levers.space ? person.level + 1 : 0;
    s.people[who] = {
      state: 'busy',
      until: s.ticks + (levers.space ? pause(level) : patience(who)),
      request: null,
      level,
    };
    if (levers.shed) s.refused++;
    return;
  }
  const id = s.nextId++;
  s.line.push({ id, who });
  s.people[who] = { ...person, state: 'asking', until: s.ticks + patience(who), request: id };
}

export function openStorm(levers: Levers): Storm {
  const person: Person = { state: 'pausing', until: 0, request: null, level: 0 };
  const s: Storm = {
    ticks: 0,
    line: [],
    people: Array.from({ length: PEOPLE }, () => person),
    nextId: 0,
    refused: 0,
    checking: 0,
    held: 0,
  };
  for (let who = 0; who < PEOPLE; who++) ask(s, who, levers);
  return s;
}

export function tickStorm(before: Storm, levers: Levers): Storm {
  if (isRescued(before)) return before;
  const working = !isDown(before);
  const s: Storm = { ...before, ticks: before.ticks + 1, line: [...before.line], people: [...before.people] };

  s.people.forEach((person, who) => {
    if (person.state === 'served' || s.ticks < person.until) return;
    if (person.state === 'asking' && levers.space) {
      const level = person.level + 1;
      s.people[who] = { state: 'pausing', until: s.ticks + pause(level), request: null, level };
    } else ask(s, who, levers);
  });

  if (!working) return s;
  if (levers.space && s.people.some(({ state }) => state === 'pausing' || state === 'busy')) s.held++;
  if (s.line.length === 0) return s;
  if (isLive(s, s.line[0])) {
    const { who } = s.line.shift()!;
    s.people[who] = { ...s.people[who], state: 'served', request: null };
  } else if (levers.skip) {
    for (let i = 0; i < CHECKS_PER_TICK && s.line.length > 0 && !isLive(s, s.line[0]); i++) s.line.shift();
    s.checking++;
  } else s.line.shift();
  return s;
}

export const costs: Record<Lever, (s: Storm) => number> = {
  shed: (s) => s.refused,
  skip: (s) => s.checking / TICKS_PER_SECOND,
  space: (s) => s.held / TICKS_PER_SECOND,
};
