// Rules behind "Stop refreshing". A shop answers requests strictly in order, one per tick, and can't tell
// that a person has refreshed since. So every refresh leaves work in the line that helps nobody.

export const PEOPLE = 10;
export const TICKS_PER_SECOND = 5;
export const DOWN_SECONDS = 5;
// The shop stops accepting requests here, which also keeps the longest game reasonably short
export const LINE_LIMIT = 120;

export interface Request {
  id: number;
  who: number;
}

export interface Crowd {
  ticks: number;
  line: Request[];
  // Each person only looks at the answer to their most recent request
  latest: number[];
  served: boolean[];
  refreshes: number;
  wasted: number;
  nextId: number;
}

const everyone = Array.from({ length: PEOPLE }, (_, who) => who);

// The sale opens and all of them ask for the page at once
export const openSale = (): Crowd => ({
  ticks: 0,
  line: everyone.map((who) => ({ id: who, who })),
  latest: [...everyone],
  served: everyone.map(() => false),
  refreshes: 0,
  wasted: 0,
  nextId: PEOPLE,
});

export const isDown = (c: Crowd) => c.ticks < DOWN_SECONDS * TICKS_PER_SECOND;
export const isWanted = (c: Crowd, request: Request) => c.latest[request.who] === request.id;
export const isDone = (c: Crowd) => c.served.every(Boolean);
export const seconds = (ticks: number) => ticks / TICKS_PER_SECOND;
export const waiting = (c: Crowd) => c.served.filter((served) => !served).length;
export const canRefresh = (c: Crowd) => !isDone(c) && c.line.length + waiting(c) <= LINE_LIMIT;

// Everyone still waiting asks again and joins the back of the line
export function refresh(c: Crowd): Crowd {
  if (!canRefresh(c)) return c;
  const again = everyone.filter((who) => !c.served[who]).map((who, i) => ({ id: c.nextId + i, who }));
  const latest = [...c.latest];
  for (const { id, who } of again) latest[who] = id;
  return { ...c, latest, line: [...c.line, ...again], refreshes: c.refreshes + 1, nextId: c.nextId + again.length };
}

export function tick(c: Crowd): Crowd {
  if (isDone(c)) return c;
  const next = { ...c, ticks: c.ticks + 1 };
  if (isDown(c) || c.line.length === 0) return next;
  const [request, ...line] = c.line;
  if (!isWanted(c, request)) return { ...next, line, wasted: c.wasted + 1 };
  return { ...next, line, served: c.served.map((served, who) => served || who === request.who) };
}
