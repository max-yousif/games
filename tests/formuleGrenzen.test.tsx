import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichText } from '../src/components/RichText';

describe('formules in antwoorden van leerlingen', () => {
  it('geen reuzenvormen of reuzentekst, wel gewone formules', () => {
    const groot = render(<RichText text={'$\\rule{100em}{100em}$ en $\\Huge x$'} />).container.innerHTML;
    const beperkt = render(<RichText text={'$\\rule{100em}{100em}$ en $\\Huge x$'} beperkt />).container.innerHTML;
    // In de opmaak (niet in de verborgen brontekst): de vorm is begrensd.
    expect(groot).toContain('border-right-width:100em');
    expect(beperkt).not.toContain('border-right-width:100em');
    expect(beperkt).toContain('border-right-width:3em');
    expect(groot).toMatch(/size11/);
    expect(beperkt).not.toMatch(/size11/);
    expect(render(<RichText text={'$x^2+1$'} beperkt />).container.querySelector('.katex')).not.toBeNull();
  });
});
