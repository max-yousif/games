import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AfstandBord, useAfstand, usePauzeKnop } from '../src/live/AfstandBord';
import type { LiveBackend, LiveSessie } from '../src/live/types';

const START = Date.parse('2026-12-16T09:00:00.000Z');
let server: LiveSessie;
let lukt = true;
const opVerder = vi.fn();
const be = {
  zetAfstand: async () => undefined,
  volgOpdrachten: () => () => undefined,
  wijzigSessie: async (_id: string, p: Partial<LiveSessie>) => {
    if (!lukt) throw new Error('geen verbinding');
    server = { ...server, ...p };
  },
} as unknown as LiveBackend;

function Spel() {
  useAfstand({}, {}, server, opVerder);
  const p = usePauzeKnop()!;
  return <button onClick={() => p.zet(true)}>pauze</button>;
}
const bord = () => (
  <AfstandBord be={be} sessieId="s" spel="Live quiz" titel="T" code="C">
    <Spel />
  </AfstandBord>
);
const later = async (rerender: (e: React.ReactElement) => void, ms: number) => {
  rerender(bord());
  await act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
};
const klik = (naam: string | RegExp) => act(async () => screen.getByRole('button', { name: naam }).click());
const opgeschoven = () => (Date.parse(server.vraagStart!) - START) / 1000;

describe('pauze op het bord', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: START + 10_000 });
    sessionStorage.clear();
    opVerder.mockClear();
    lukt = true;
    server = { status: 'vraag', vraagStart: new Date(START).toISOString(), pauze: false } as LiveSessie;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('schuift de klok op met de duur van de pauze', async () => {
    const { rerender } = render(bord());
    await later(rerender, 500);
    await klik('pauze');
    await later(rerender, 180_000);
    await klik(/Verder/);
    expect(server.pauze).toBe(false);
    expect(opgeschoven()).toBe(180);
    expect(opVerder).toHaveBeenCalledExactlyOnceWith(180_000);
  });

  it('een vraag die tijdens de pauze begint, krijgt niet de hele pauze erbij', async () => {
    const { rerender } = render(bord());
    await later(rerender, 500);
    await klik('pauze');
    await later(rerender, 180_000);
    const begin = Date.now();
    server = { ...server, vraagStart: new Date(begin).toISOString() };
    await later(rerender, 5000);
    await klik(/Verder/);
    expect(Date.parse(server.vraagStart!) - begin).toBe(5000);
  });

  it('mislukt Verder, dan telt bij een nieuwe poging nog altijd de hele pauze', async () => {
    const { rerender } = render(bord());
    await later(rerender, 500);
    await klik('pauze');
    await later(rerender, 180_000);
    lukt = false;
    await klik(/Verder/);
    expect(server.pauze).toBe(true);
    await later(rerender, 20_000);
    lukt = true;
    await klik(/Verder/);
    expect(opgeschoven()).toBe(200);
    expect(opVerder.mock.calls).toEqual([[180_000], [20_000]]);
  });

  it('een mislukte pauze telt later niet mee', async () => {
    const { rerender } = render(bord());
    await later(rerender, 500);
    lukt = false;
    await klik('pauze');
    await later(rerender, 60_000);
    lukt = true;
    await klik('pauze');
    await later(rerender, 30_000);
    await klik(/Verder/);
    expect(opgeschoven()).toBe(30);
  });
});
