/**
 * Handtekeningen voor wat enkel het bord mag sturen (de gedeelde voortgang van een team). Het bord
 * maakt bij de start een sleutelpaar: het geheime deel blijft op de laptop van de leerkracht, het
 * publieke deel gaat met de vragen naar de laptops. Een laptop aanvaardt enkel berichten met een
 * geldige handtekening, zodat een leerling geen valse voortgang naar een team kan sturen.
 */
const ALGORITME = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ONDERTEKENEN = { name: 'ECDSA', hash: 'SHA-256' } as const;

/** Een bericht met de tekst (JSON) en de handtekening erover. */
export interface GetekendBericht {
  t: string;
  s: string;
}

export const isGetekend = (x: unknown): x is GetekendBericht =>
  !!x && typeof x === 'object' && typeof (x as GetekendBericht).t === 'string' && typeof (x as GetekendBericht).s === 'string';

const naarBase64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const uitBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function maakSleutelpaar(): Promise<{ geheim: JsonWebKey; publiek: JsonWebKey }> {
  const paar = await crypto.subtle.generateKey(ALGORITME, true, ['sign', 'verify']);
  return { geheim: await crypto.subtle.exportKey('jwk', paar.privateKey), publiek: await crypto.subtle.exportKey('jwk', paar.publicKey) };
}

export async function onderteken(geheim: JsonWebKey, tekst: string): Promise<GetekendBericht> {
  const sleutel = await crypto.subtle.importKey('jwk', geheim, ALGORITME, false, ['sign']);
  return { t: tekst, s: naarBase64(await crypto.subtle.sign(ONDERTEKENEN, sleutel, new TextEncoder().encode(tekst))) };
}

/** Is het bericht echt van het bord (geldige handtekening met de publieke sleutel)? */
export async function isEcht(publiek: JsonWebKey, bericht: unknown): Promise<boolean> {
  if (!isGetekend(bericht)) return false;
  try {
    const sleutel = await crypto.subtle.importKey('jwk', publiek, ALGORITME, false, ['verify']);
    return await crypto.subtle.verify(ONDERTEKENEN, sleutel, uitBase64(bericht.s), new TextEncoder().encode(bericht.t));
  } catch {
    return false;
  }
}
