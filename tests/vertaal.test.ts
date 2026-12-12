import { describe, expect, it } from 'vitest';
import { vertaal } from '../src/live/supabase';
import { LiveFout } from '../src/live/types';

const code = (e: Parameters<typeof vertaal>[0]) => {
  try {
    vertaal(e);
  } catch (f) {
    return f instanceof LiveFout ? f.code : 'iets anders';
  }
};

describe('fouten van Supabase', () => {
  it('te veel aanmeldingen vanop één netwerk (school): een duidelijke melding, niet "geen verbinding"', () => {
    expect(code({ message: 'Request rate limit reached', status: 429, code: 'over_request_rate_limit' })).toBe('te_veel_laptops');
    expect(code({ message: 'Too Many Requests', status: 429 })).toBe('te_veel_laptops');
  });

  it('andere fouten blijven zoals ze waren', () => {
    expect(code({ message: 'te_snel' })).toBe('te_snel');
    expect(code({ message: 'Anonymous sign-ins are disabled' })).toBe('anoniem_uit');
    expect(code({ message: 'Failed to fetch' })).toBe('verbinding');
  });
});
