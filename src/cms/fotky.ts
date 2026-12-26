// Seznam fotek alba: malý náhled u každé fotky bez rozkliknutí a tlačítko „Nahrát víc fotek najednou“.
// Náhledy má každý seznam, jehož první pole je obrázek; tlačítko se zapíná v public/admin/config.yml volbou hromadne_nahrani: true.
// Rozšiřuje vestavěný seznam Decapu, takže řazení, popisky, mazání i ukládání fungují beze změny; ostatních seznamů se netýká.
declare const CMS: any, h: any;

/** Větší dávku by mohl GitHub při uložení odmítnout (omezuje počet nahraných souborů za minutu). */
const MAX_NAJEDNOU = 50;
/** Delší strana v px; stejně jako zmensitFotky() v astro.config.mjs. */
const MAX_ROZMER = 2000;
const KVALITA = 0.86;
/** Bez HEIC: iPhone díky tomu fotky při výběru sám převede na JPEG. */
const TYPY = 'image/jpeg,image/png,image/webp';

const fotek = (n: number) => `${n} ${n === 1 ? 'fotka' : n >= 2 && n <= 4 ? 'fotky' : 'fotek'}`;

/** Načte fotku otočenou tak, jak byla vyfocená. */
async function nacist(soubor: File): Promise<ImageBitmap | HTMLImageElement> {
  // Na rozdíl od <img> nečeká na vykreslení stránky, takže se nahrávání v kartě na pozadí nezastaví.
  try {
    return await createImageBitmap(soubor, { imageOrientation: 'from-image' });
  } catch { /* starší prohlížeč: zkusí se obyčejný obrázek */ }
  const url = URL.createObjectURL(soubor);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Zmenší fotku a uloží ji jako JPEG. Překreslením zmizí i údaje o místě pořízení. */
async function zmensit(soubor: File, nazev: string): Promise<File> {
  const img = await nacist(soubor);
  const pomer = Math.min(1, MAX_ROZMER / Math.max(img.width, img.height));
  const sirka = Math.max(1, Math.round(img.width * pomer));
  const vyska = Math.max(1, Math.round(img.height * pomer));
  const platno = document.createElement('canvas');
  platno.width = sirka;
  platno.height = vyska;
  const c = platno.getContext('2d')!;
  c.fillStyle = '#fff'; // průhledné PNG by jinak mělo v JPEG černé pozadí
  c.fillRect(0, 0, sirka, vyska);
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, sirka, vyska);
  if ('close' in img) img.close();
  const data = await new Promise<Blob | null>((ok) => platno.toBlob(ok, 'image/jpeg', KVALITA));
  platno.width = platno.height = 0; // uvolní paměť hned, telefony jí mají málo
  if (!data) throw new Error('Fotku se nepodařilo převést');
  return new File([data], nazev, { type: 'image/jpeg' });
}

/** „Groble Open 2027“ → „groble-open-2027“ */
const slug = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'album';

/** Zmenšenina, kterou k fotce vytváří sestavení webu (webpObrazky v astro.config.mjs), ať se kvůli náhledům nestahují velké fotky. */
const zmensenina = (src: string) => src.replace(/^(\/media\/.+)\.(?:jpe?g|png)$/i, '$1-400.webp');

const Seznam = CMS.getWidget('list').control;

class SeznamFotek extends Seznam {
  constructor(props: any) {
    super(props);
    this.state = { ...this.state, nahrava: null, zprava: '', bezZmenseniny: {} };
    // Dokud se fotky nahrávají, album nejde uložit – chyběly by v něm.
    const puvodni = this.validateSize;
    this.validateSize = () => (this.state.nahrava
      ? [{ type: 'CUSTOM', message: 'Počkejte, až se nahrají všechny fotky.' }]
      : puvodni());
  }

  componentWillUnmount() {
    super.componentWillUnmount?.();
    this.konec = true;
  }

  nahrat = async (vybrane: File[]) => {
    if (!vybrane.length || this.state.nahrava) return;
    const { field, getEntry, config, onPersistMedia } = this.props;
    // Pořadí podle názvu (IMG_0001, IMG_0002…), což u fotek z telefonu i foťáku odpovídá času pořízení.
    const soubory = vybrane.sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true })).slice(0, MAX_NAJEDNOU);
    const zaklad = `${slug(String(getEntry().getIn(['data', 'title']) ?? ''))}-${Date.now().toString(36)}`;
    const slozka = String(config?.public_folder ?? config?.get?.('public_folder') ?? '/media/uploads').replace(/\/$/, '');
    const pole = field.get('fields').find((f: any) => f.get('name') === 'src');
    const nove: string[] = [];
    const chyby: string[] = [];
    for (const [i, soubor] of soubory.entries()) {
      if (this.konec) return;
      this.setState({ nahrava: { hotovo: i, celkem: soubory.length }, zprava: '' });
      try {
        const foto = await zmensit(soubor, `${zaklad}-${String(i + 1).padStart(2, '0')}.jpg`);
        const cesta = (await onPersistMedia(foto, { field: pole }))?.payload?.path;
        if (typeof cesta !== 'string') throw new Error('Soubor se neuložil');
        nove.push(`${slozka}/${cesta.split('/').pop()}`);
      } catch (e) {
        console.error(soubor.name, e);
        chyby.push(soubor.name);
      }
    }
    if (this.konec) return;
    const zprava = [
      nove.length && `Přidáno: ${fotek(nove.length)}. Album teď uložte tlačítkem Publikovat.`,
      chyby.length && `Nepodařilo se načíst: ${chyby.join(', ')}. Použijte JPG, PNG nebo WebP.`,
      vybrane.length > MAX_NAJEDNOU && `Najednou jde přidat nejvýš ${MAX_NAJEDNOU} fotek. Album uložte a zbylé (${vybrane.length - MAX_NAJEDNOU}) přidejte potom.`,
    ].filter(Boolean).join(' ');
    // Nové fotky patří na konec, aby první fotka alba (titulní) zůstala stejná. Klíče a sbalení si seznam vede vedle hodnot.
    this.setState((s: any) => ({
      nahrava: null, zprava,
      keys: [...s.keys, ...nove.map(() => crypto.randomUUID())],
      itemsCollapsed: [...s.itemsCollapsed, ...nove.map(() => true)],
    }));
    this.props.onValidateObject(this.props.forID, []); // zruší případné „Počkejte…“
    if (nove.length) {
      const polozka = getEntry().clear(); // prázdná Immutable.Map (Decap knihovnu nezveřejňuje)
      this.props.onChange(this.props.value.concat(nove.map((src) => polozka.set('src', src))));
    }
  };

  /** Popisek sbalené položky: náhled a název souboru místo celé cesty. */
  objectLabel(polozka: any) {
    const popisek = super.objectLabel(polozka);
    const pole = this.props.field.get('fields')?.first();
    const src = pole?.get('widget') === 'image' ? polozka?.get?.(pole.get('name')) : null;
    if (typeof src !== 'string' || !src) return popisek;
    // Právě nahraná fotka na webu ještě není, proto se vezme přímo ze správy webu.
    const adresa = this.state.bezZmenseniny[src] ? String(this.props.getAsset(src, pole) ?? '') : zmensenina(src);
    return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
      h('img', {
        src: adresa, alt: '', loading: 'lazy', draggable: false,
        style: { flex: 'none', width: '80px', height: '60px', objectFit: 'contain', background: '#fff', borderRadius: '3px' },
        onError: () => {
          if (!this.state.bezZmenseniny[src]) this.setState((s: any) => ({ bezZmenseniny: { ...s.bezZmenseniny, [src]: true } }));
        },
      }),
      h('span', { style: { minWidth: 0, overflowWrap: 'anywhere' } }, src.split('/').pop()));
  }

  render() {
    const seznam = super.render();
    if (!this.props.field.get('hromadne_nahrani')) return seznam;
    const { nahrava, zprava } = this.state;
    return h('div', {},
      h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 14px', padding: '14px 16px', background: '#fff', border: '2px solid #dfdfe3', borderBottom: 0, borderRadius: '0 5px 0 0' } },
        h('label', {
          style: {
            position: 'relative', padding: '8px 14px', borderRadius: '5px', fontSize: '14px', fontWeight: 500,
            background: nahrava ? '#dfdfe3' : '#3a69c7', color: nahrava ? '#5d626f' : '#fff', cursor: nahrava ? 'default' : 'pointer',
          },
        },
          nahrava ? `Nahrávám ${nahrava.hotovo + 1} z ${nahrava.celkem}…` : 'Nahrát víc fotek najednou',
          h('input', {
            type: 'file', accept: TYPY, multiple: true, disabled: !!nahrava, 'aria-label': 'Nahrát víc fotek najednou',
            style: { position: 'absolute', inset: 0, width: '100%', opacity: 0, fontSize: 0, cursor: 'inherit' },
            onChange: (e: any) => { const f = [...e.target.files] as File[]; e.target.value = ''; this.nahrat(f); },
          })),
        h('span', { role: 'status', style: { flex: '1 1 220px', fontSize: '13px', lineHeight: 1.4, color: '#5d626f' } },
          zprava || (nahrava ? 'Nezavírejte prosím stránku.' : `Označte nejvýš ${MAX_NAJEDNOU} fotek. Popisky nejsou potřeba.`))),
      seznam);
  }
}

const { preview, schema } = CMS.getWidget('list');
CMS.registerWidget('list', SeznamFotek, preview, schema);
