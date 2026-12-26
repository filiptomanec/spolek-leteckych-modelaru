// Odstranění polohy a dalších údajů (EXIF, XMP, IPTC) z nahrávaných fotek a videí.
// Telefon do fotky ukládá i GPS souřadnice a repozitář je veřejný, proto se soubor čistí ještě před odesláním (src/cms/poloha.ts).
// Mění se jen údaje kolem obrazu, obraz sám zůstává bajt po bajtu stejný. Otočení fotky se zachová.

const NELZE_PRECIST = 'soubor je poškozený, uložte fotku znovu jako JPG';

const text = (b, od, delka) => String.fromCharCode(...b.subarray(od, od + delka));
const pohled = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

function spojit(casti) {
  const vysledek = new Uint8Array(casti.reduce((n, c) => n + c.length, 0));
  let i = 0;
  for (const c of casti) { vysledek.set(c, i); i += c.length; }
  return vysledek;
}

/** Otočení (1–8) z EXIF bloku začínajícího hlavičkou TIFF; 1 = bez otočení. */
function otoceni(tiff) {
  try {
    const d = pohled(tiff);
    const le = text(tiff, 0, 2) === 'II';
    const ifd = d.getUint32(4, le);
    for (let i = 0; i < d.getUint16(ifd, le); i++) {
      const pole = ifd + 2 + i * 12;
      if (d.getUint16(pole, le) !== 0x0112) continue;
      const o = d.getUint16(pole + 8, le);
      return o >= 1 && o <= 8 ? o : 1;
    }
  } catch { /* nečitelný EXIF se jen zahodí */ }
  return 1;
}

/** Nejmenší možný EXIF: jen otočení. */
const exifOtoceni = (o) => new Uint8Array([
  0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, // hlavička TIFF
  0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, // jediná položka: Orientation
  0, 0, 0, 0,
]);

/** Začátek TIFF hlavičky v EXIF bloku (JPEG a někdy i WebP před ni dávají „Exif\0\0“). */
const tiffZ = (b) => (text(b, 0, 4) === 'Exif' ? b.subarray(6) : b);

function vycistitJpeg(b) {
  const d = pohled(b);
  const casti = [];
  let otoc = 1;
  let i = 2;
  for (;;) {
    if (i + 1 >= b.length || b[i] !== 0xff) throw new Error(NELZE_PRECIST);
    const znacka = b[i + 1];
    if (znacka === 0xff) { i++; continue; } // výplň
    if (znacka === 0xd9) { casti.push(b.subarray(i, i + 2)); break; } // konec obrazu; přílohy za ním (živá fotka, druhý snímek) se zahodí
    if (i + 4 > b.length) throw new Error(NELZE_PRECIST);
    const konec = i + 2 + d.getUint16(i + 2);
    if (konec > b.length) throw new Error(NELZE_PRECIST);
    const obsah = b.subarray(i + 4, konec);
    if (znacka === 0xe1 && text(obsah, 0, 6) === 'Exif\0\0') otoc = otoceni(tiffZ(obsah));
    // Nechá se jen to, co ovlivňuje vzhled: JFIF (E0), barevný profil (E2 ICC_PROFILE) a Adobe (EE).
    const aplikacni = znacka >= 0xe0 && znacka <= 0xef;
    const ponechat = !aplikacni ? znacka !== 0xfe // FE = komentář
      : znacka === 0xe0 || znacka === 0xee || (znacka === 0xe2 && text(obsah, 0, 11) === 'ICC_PROFILE');
    if (ponechat) casti.push(b.subarray(i, konec));
    i = konec;
    if (znacka !== 0xda) continue;
    // Za SOS následují obrazová data až k další značce (FF 00 a FF D0–D7 do nich patří).
    const od = i;
    while (i + 1 < b.length && !(b[i] === 0xff && b[i + 1] !== 0 && !(b[i + 1] >= 0xd0 && b[i + 1] <= 0xd7))) i++;
    if (i + 1 >= b.length) { casti.push(b.subarray(od)); break; } // chybí konec obrazu, prohlížeče takovou fotku zobrazí
    casti.push(b.subarray(od, i));
  }
  if (otoc !== 1) {
    const exif = exifOtoceni(otoc);
    casti.unshift(new Uint8Array([0xff, 0xe1, 0, exif.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0]), exif);
  }
  return spojit([b.subarray(0, 2), ...casti]);
}

function crc32(b) {
  let c = ~0;
  for (const x of b) {
    c ^= x;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

function vycistitPng(b) {
  const d = pohled(b);
  const casti = [b.subarray(0, 8)];
  for (let i = 8; ;) {
    if (i + 12 > b.length) throw new Error(NELZE_PRECIST);
    const konec = i + 12 + d.getUint32(i);
    if (konec > b.length) throw new Error(NELZE_PRECIST);
    const druh = text(b, i + 4, 4);
    if (druh === 'eXIf') {
      const otoc = otoceni(b.subarray(i + 8, konec - 4));
      if (otoc !== 1) {
        const exif = exifOtoceni(otoc);
        const blok = new Uint8Array(exif.length + 12);
        blok.set([0, 0, 0, exif.length, 0x65, 0x58, 0x49, 0x66]);
        blok.set(exif, 8);
        pohled(blok).setUint32(exif.length + 8, crc32(blok.subarray(4, exif.length + 8)));
        casti.push(blok);
      }
    } else if (!['tEXt', 'zTXt', 'iTXt'].includes(druh)) casti.push(b.subarray(i, konec));
    i = konec;
    if (druh === 'IEND') return spojit(casti);
  }
}

function vycistitWebp(b) {
  const d = pohled(b);
  const konecSouboru = Math.min(b.length, 8 + d.getUint32(4, true));
  const casti = [];
  let otoc = 1;
  for (let i = 12; i + 8 <= konecSouboru;) {
    const delka = d.getUint32(i + 4, true);
    const konec = i + 8 + delka + (delka % 2);
    if (i + 8 + delka > konecSouboru) throw new Error(NELZE_PRECIST);
    const druh = text(b, i, 4);
    if (druh === 'EXIF') otoc = otoceni(tiffZ(b.subarray(i + 8, i + 8 + delka)));
    else if (druh !== 'XMP ') casti.push(b.slice(i, konec));
    i = konec;
  }
  if (otoc !== 1) {
    const exif = exifOtoceni(otoc);
    casti.push(new Uint8Array([0x45, 0x58, 0x49, 0x46, exif.length, 0, 0, 0]), exif);
  }
  const hlavicka = casti[0];
  if (hlavicka && text(hlavicka, 0, 4) === 'VP8X') hlavicka[8] = (hlavicka[8] & ~0x0c) | (otoc !== 1 ? 0x08 : 0); // příznaky EXIF a XMP
  const vysledek = spojit([b.slice(0, 12), ...casti]);
  pohled(vysledek).setUint32(4, vysledek.length - 8, true);
  return vysledek;
}

/** Bloky MP4 (a příbuzných formátů) v daném úseku. */
function* bloky(b, od, konec) {
  const d = pohled(b);
  for (let i = od; i + 8 <= konec;) {
    let delka = d.getUint32(i);
    let hlavicka = 8;
    if (delka === 1 && i + 16 <= konec) { delka = Number(d.getBigUint64(i + 8)); hlavicka = 16; }
    if (delka === 0) delka = konec - i;
    if (delka < hlavicka || i + delka > konec) throw new Error('soubor je poškozený, uložte video znovu jako MP4');
    yield { druh: text(b, i + 4, 4), zacatek: i, obsah: i + hlavicka, konec: i + delka };
    i += delka;
  }
}

/** Údaje o videu se přepíšou nulami a označí jako volné místo: délka souboru se nezmění, takže odkazy na obraz a zvuk platí dál. */
function vycistitVideo(b) {
  const vysledek = b.slice();
  const projit = (od, konec, uvnitr) => {
    for (const x of bloky(b, od, konec)) {
      if ((uvnitr && (x.druh === 'udta' || x.druh === 'meta')) || (!uvnitr && x.druh === 'uuid')) {
        vysledek.set([0x66, 0x72, 0x65, 0x65], x.zacatek + 4); // „free“
        vysledek.fill(0, x.obsah, x.konec);
      } else if (x.druh === 'moov' || (uvnitr && x.druh === 'trak')) projit(x.obsah, x.konec, true);
    }
  };
  projit(0, b.length, false);
  return vysledek;
}

/** AVIF a HEIC: údaje nejdou bezpečně vyjmout, proto projdou jen soubory, které žádné nemají. */
function zkontrolovatIsoObrazek(b) {
  for (const x of bloky(b, 0, b.length)) {
    if (x.druh !== 'meta') continue;
    const popis = new TextDecoder('latin1').decode(b.subarray(x.obsah, x.konec));
    if (popis.includes('Exif') || popis.includes('rdf+xml')) throw new Error('v tomto formátu nejde odstranit údaj o místě pořízení, uložte fotku jako JPG');
  }
  return b;
}

/**
 * Vrátí soubor bez polohy a ostatních údajů. Formát pozná podle obsahu, ne podle přípony.
 * Když to nejde, vyhodí chybu s vysvětlením pro člena – radši nic nenahrát než zveřejnit něčí adresu.
 * @param {Uint8Array} b
 * @returns {Uint8Array}
 */
export function bezMetadat(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return vycistitJpeg(b);
  if (b[0] === 0x89 && text(b, 1, 3) === 'PNG') return vycistitPng(b);
  if (text(b, 0, 4) === 'RIFF' && text(b, 8, 4) === 'WEBP') return vycistitWebp(b);
  if (text(b, 0, 3) === 'GIF') return b; // GIF údaj o poloze neobsahuje
  const blok = text(b, 4, 4);
  if (blok === 'ftyp' && /^(avi[fs]|hei[cxms]|hev[cx]|mif1|msf1)$/.test(text(b, 8, 4))) return zkontrolovatIsoObrazek(b);
  if (['ftyp', 'moov', 'wide', 'free', 'mdat', 'skip'].includes(blok)) return vycistitVideo(b);
  throw new Error('tento typ souboru na web nejde nahrát, použijte JPG, PNG, WebP nebo video MP4');
}
