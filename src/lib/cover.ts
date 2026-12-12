/** Grootte van een coverafbeelding (16:9), klein genoeg voor de browseropslag en de cloud. */
const BREEDTE = 800;
const HOOGTE = 450;

export class CoverFout extends Error {}

/**
 * Leest een afbeelding en maakt er een cover van: bijgesneden tot 16:9, verkleind tot 800 × 450
 * en bewaard als JPEG (data-URL van enkele tientallen kB).
 */
export async function maakCover(bestand: File): Promise<string> {
  if (!bestand.type.startsWith('image/')) throw new CoverFout('Kies een afbeelding (jpg, png, webp …).');
  let beeld: ImageBitmap;
  try {
    beeld = await createImageBitmap(bestand);
  } catch {
    throw new CoverFout('Deze afbeelding kon niet gelezen worden.');
  }
  // Midden van de afbeelding in 16:9.
  const doel = BREEDTE / HOOGTE;
  const bron = beeld.width / beeld.height;
  const sw = bron > doel ? beeld.height * doel : beeld.width;
  const sh = bron > doel ? beeld.height : beeld.width / doel;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(BREEDTE, Math.round(sw));
  canvas.height = Math.round(canvas.width / doel);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new CoverFout('Deze browser kan de afbeelding niet verwerken.');
  ctx.drawImage(beeld, (beeld.width - sw) / 2, (beeld.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  beeld.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}

/** Een foto voor de puzzel: verhouding behouden, langste zijde hoogstens 900 px, als JPEG. */
export async function maakPuzzelFoto(bestand: File): Promise<string> {
  if (!bestand.type.startsWith('image/')) throw new CoverFout('Kies een afbeelding (jpg, png, webp …).');
  let beeld: ImageBitmap;
  try {
    beeld = await createImageBitmap(bestand);
  } catch {
    throw new CoverFout('Deze afbeelding kon niet gelezen worden.');
  }
  const schaal = Math.min(1, 900 / Math.max(beeld.width, beeld.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(beeld.width * schaal);
  canvas.height = Math.round(beeld.height * schaal);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new CoverFout('Deze browser kan de afbeelding niet verwerken.');
  ctx.drawImage(beeld, 0, 0, canvas.width, canvas.height);
  beeld.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}

/** Breedte gedeeld door hoogte van een afbeelding (data-URL). */
export function verhoudingVan(data: string): Promise<number> {
  return new Promise((ok, fout) => {
    const img = new Image();
    img.onload = () => ok(img.naturalWidth / img.naturalHeight);
    img.onerror = () => fout(new CoverFout('Deze afbeelding kon niet gelezen worden.'));
    img.src = data;
  });
}

/**
 * Een afbeelding bij een vraag (schets, schermafdruk, foto): langste zijde hoogstens 900 px, als
 * WebP (scherp bij tekst en lijnen) of anders JPEG op een witte achtergrond. Klein gehouden, want
 * de afbeelding gaat in een live spel naar elke laptop: hoogstens ± 150 kB.
 */
export async function maakVraagAfbeelding(bestand: Blob): Promise<string> {
  if (!bestand.type.startsWith('image/')) throw new CoverFout('Kies een afbeelding (jpg, png, webp …).');
  let beeld: ImageBitmap;
  try {
    beeld = await createImageBitmap(bestand);
  } catch {
    throw new CoverFout('Deze afbeelding kon niet gelezen worden.');
  }
  let maat = 900;
  let uit = '';
  for (let poging = 0; poging < 4; poging++) {
    const schaal = Math.min(1, maat / Math.max(beeld.width, beeld.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(beeld.width * schaal));
    canvas.height = Math.max(1, Math.round(beeld.height * schaal));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new CoverFout('Deze browser kan de afbeelding niet verwerken.');
    // Wit onder doorzichtige delen (een schets uit een tekenprogramma), ook in de donkere modus leesbaar.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(beeld, 0, 0, canvas.width, canvas.height);
    uit = canvas.toDataURL('image/webp', 0.82);
    if (!uit.startsWith('data:image/webp')) uit = canvas.toDataURL('image/jpeg', 0.8);
    if (uit.length < 200_000) break;
    maat = Math.round(maat * 0.75);
  }
  beeld.close();
  return uit;
}
