import { expect, it, vi } from 'vitest';

let antwoord: unknown;
const anoniem = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getSession: async () => antwoord, signInAnonymously: anoniem } }) }));
const { supabaseClient } = await import('../src/live/supabase');

it('geen verbinding is niet hetzelfde als afgemeld', async () => {
  const c = supabaseClient('https://voorbeeld.test', 'sleutel');
  antwoord = { data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } };
  await expect(c.gebruiker()).rejects.toThrow();
  // Ook niet stil als anonieme gebruiker verdergaan.
  await expect(c.uid()).rejects.toThrow();
  expect(anoniem).not.toHaveBeenCalled();
  antwoord = { data: { session: null }, error: { name: 'AuthApiError', message: 'Invalid Refresh Token' } };
  await expect(c.gebruiker()).resolves.toBeNull();
});
