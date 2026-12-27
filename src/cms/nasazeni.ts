// Stav nasazení: jestli už je poslední změna na webu, ještě se nasazuje, nebo nasazení selhalo.
// Je v levém panelu správy webu. Editor panel nemá, proto se tam po uložení ukáže bublina v rohu.
// Vercel zapisuje stav ke každé změně na GitHubu, odkud ho jde u veřejného repozitáře číst bez přihlášení –
// ale jen 60× za hodinu z jedné adresy. Proto se zjišťuje po uložení a dokud nasazení běží, jinak jen občas.
import { prvek, pridatDoPanelu, pridatStyly } from './panel';

declare const CMS: any;

const ADRESA = 'https://api.github.com/repos/filiptomanec/spolek-leteckych-modelaru/commits/main/status';
const S = 1000;
/** Dřív Vercel web nasadit nestihne; do té doby může GitHub ještě vracet stav předchozí změny. */
const PRVNI_KONTROLA = 25 * S;
const DALSI_KONTROLA = 15 * S;
/** Jak dlouho může po ohlášeném úspěchu trvat, než novou verzi začne vracet i web. */
const PREPNUTI = 3 * 60 * S;
/** Když se převádějí všechny fotky znovu, trvá nasazení několik minut; delší čekání už je podezřelé. */
const DLOUHO = 10 * 60 * S;

type Stav = { druh: 'zjistuji' | 'bezi' | 'hotovo' | 'chyba' | 'neznamo'; nadpis: string; popis: string; odkaz?: [string, string] };

const cas = (d: string | number) => new Date(d).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' }).replaceAll(' ', '\u00a0');

const BEZI: Stav = { druh: 'bezi', nadpis: 'Nasazuje se na web…', popis: 'Obvykle do minuty, někdy až 5 minut.' };

const karta = prvek('div');
const obsahBubliny = prvek('div');
const zavrit = prvek('button', '', '✕');
zavrit.type = 'button';
zavrit.setAttribute('aria-label', 'Zavřít');
const bublina = prvek('div', 'nz-bublina', obsahBubliny, zavrit);
bublina.hidden = true;
zavrit.addEventListener('click', () => { bublina.hidden = true; });
for (const e of [karta, obsahBubliny]) e.setAttribute('role', 'status');

let stav: Stav;
let ulozeno = 0; // kdy se naposledy něco uložilo z tohoto okna
let beziOd = 0;
let zjisteno = 0;
let casovac: ReturnType<typeof setTimeout>;
let skryti: ReturnType<typeof setTimeout>;

function vykreslit(novy: Stav) {
  const nasazenoTed = stav?.druh === 'bezi' && novy.druh === 'hotovo';
  if (JSON.stringify(novy) === JSON.stringify(stav)) return; // čtečka by jinak hlásila totéž znovu
  stav = novy;
  for (const e of [karta, obsahBubliny]) {
    const znak = prvek('span', `nz-znak nz-${stav.druh}`, { hotovo: '✓', chyba: '✕', neznamo: '?' }[stav.druh as string] ?? '');
    znak.setAttribute('aria-hidden', 'true');
    const popis = prvek('span', 'nz-popis', stav.popis);
    if (stav.odkaz) {
      const a = prvek('a', '', stav.odkaz[0]);
      a.href = stav.odkaz[1];
      a.target = '_blank';
      a.rel = 'noopener';
      popis.append(' ', a);
    }
    e.replaceChildren(prvek('b', '', znak, stav.nadpis), popis);
  }
  clearTimeout(skryti);
  if (stav.druh === 'hotovo') skryti = setTimeout(() => { bublina.hidden = true; }, 20 * S);
  if (nasazenoTed) dispatchEvent(new Event('web-nasazen')); // přepočítá zaplnění úložiště
}

function naplanovat(za: number) {
  clearTimeout(casovac);
  casovac = setTimeout(zjistit, za);
}

async function zjistit() {
  zjisteno = Date.now();
  const posledniUlozeni = ulozeno;
  try {
    const [r, web] = await Promise.all([
      fetch(ADRESA, { cache: 'no-store' }),
      fetch('/admin/uloziste.json', { cache: 'no-store' }).then((o) => o.json()).catch(() => ({})),
    ]);
    if (posledniUlozeni !== ulozeno) return; // mezitím se uložila další změna, ta má vlastní kontrolu
    if (!r.ok) {
      const obnoveni = Number(r.headers.get('x-ratelimit-reset')) * S;
      const vycerpano = r.headers.get('x-ratelimit-remaining') === '0' && obnoveni > Date.now();
      vykreslit({ druh: 'neznamo', nadpis: 'Stav nasazení teď nejde zjistit', popis: vycerpano ? `Zkusí se to znovu v ${new Date(obnoveni).toLocaleTimeString('cs-CZ', { timeStyle: 'short' })}.` : 'Za chvíli se to zkusí znovu.' });
      return naplanovat(vycerpano ? obnoveni - Date.now() + 5 * S : 60 * S);
    }
    const { sha, statuses = [] } = await r.json();
    const vercel = statuses.find((s: any) => String(s.context).startsWith('Vercel'));
    // Rozhoduje verze, kterou web opravdu má: Vercel ke stejné změně zapisuje i stav náhledů z vývojových větví.
    const naWebu = !!web.verze && web.verze === sha;
    const prepinaSe = vercel?.state === 'success' && !!web.verze && !naWebu && Date.now() - Date.parse(vercel.updated_at) < PREPNUTI;
    if (naWebu || (vercel?.state === 'success' && !prepinaSe)) {
      beziOd = 0;
      return vykreslit({ druh: 'hotovo', nadpis: 'Nasazeno na web', popis: `Poslední změna ${cas(naWebu ? web.cas : vercel.updated_at)}` });
    }
    if (vercel && !prepinaSe && vercel.state !== 'pending') {
      beziOd = 0;
      const duvod = /blocked/i.test(vercel.description) ? 'Vercel ho zablokoval.' : /cancel/i.test(vercel.description) ? 'Bylo zrušeno.' : 'Při sestavení webu nastala chyba.';
      return vykreslit({
        druh: 'chyba', nadpis: 'Nasazení selhalo', popis: `${duvod} Na webu zůstala předchozí verze. Dejte vědět správci webu.`,
        odkaz: /^https:\/\/vercel\.com\//.test(vercel.target_url) ? ['Podrobnosti pro správce', vercel.target_url] : undefined,
      });
    }
    beziOd ||= vercel ? Date.parse(vercel.created_at) : Date.now();
    const dlouho = Date.now() - beziOd > DLOUHO;
    vykreslit(dlouho ? { ...BEZI, popis: 'Trvá to neobvykle dlouho. Pokud se to nezmění, dejte vědět správci webu.' } : BEZI);
    naplanovat(dlouho ? 60 * S : DALSI_KONTROLA);
  } catch {
    if (posledniUlozeni !== ulozeno) return;
    vykreslit({ druh: 'neznamo', nadpis: 'Stav nasazení teď nejde zjistit', popis: 'Zkontrolujte připojení. Za chvíli se to zkusí znovu.' });
    naplanovat(60 * S);
  }
}

// Každé uložení nebo smazání (záznam i soubor v Médiích) vede přes backend a spustí nové nasazení.
const backend = CMS.getBackend('git-gateway');
const puvodniInit = backend.init;
backend.init = (...parametry: any[]) => {
  const b = puvodniInit(...parametry);
  for (const akce of ['persistEntry', 'persistMedia', 'deleteFiles']) {
    const puvodni = b[akce];
    b[akce] = async (...a: any[]) => {
      const vysledek = await puvodni.apply(b, a);
      ulozeno = beziOd = Date.now();
      bublina.hidden = false;
      vykreslit(BEZI);
      naplanovat(PRVNI_KONTROLA);
      return vysledek;
    };
  }
  return b;
};

// Nasadit web mohl mezitím i někdo jiný: po návratu do okna a při přechodu mezi stránkami se stav obnoví, nejvýš jednou za 2 minuty.
const obnovit = () => {
  if (!document.hidden && stav.druh !== 'bezi' && stav.druh !== 'neznamo' && Date.now() - zjisteno > 120 * S) zjistit();
};
document.addEventListener('visibilitychange', obnovit);
addEventListener('hashchange', obnovit);

pridatStyly(`
.nz-bublina { position: fixed; z-index: 1000; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; left: 16px; bottom: 16px; box-sizing: border-box; width: 300px; max-width: calc(100vw - 32px); padding: 12px 16px; border-radius: 8px; background: #fff; color: #5d626f; font: 400 13px/1.4 Inter, system-ui, sans-serif; box-shadow: 0 2px 6px rgba(28, 32, 45, .15), 0 8px 24px rgba(28, 32, 45, .2); }
.nz-bublina[hidden], body:has(#nc-root aside) .nz-bublina { display: none; }
/* Editor je na mobilu širší než displej a spodní okraj by byl mimo obrazovku. */
@media (max-width: 799px) { .nz-bublina { top: 76px; bottom: auto; } }
.nz-bublina > button { flex: none; width: 32px; height: 32px; margin: -6px -10px 0 0; border: 0; border-radius: 5px; background: none; color: #5d626f; font-size: 14px; cursor: pointer; }
:is(.panel-karta, .nz-bublina > div) > b { display: flex; align-items: center; gap: 8px; color: #313d3e; font-size: 14px; font-weight: 500; }
.nz-popis { display: block; margin-top: 4px; }
.nz-popis a { color: #3a69c7; font: inherit; text-decoration: underline; }
.nz-znak { flex: none; display: grid; place-items: center; box-sizing: border-box; width: 18px; height: 18px; border-radius: 50%; background: #767d8c; color: #fff; font-size: 11px; font-weight: 700; line-height: 1; }
.nz-hotovo { background: #0a7d1b; }
.nz-chyba { background: #c92a2b; }
.nz-zjistuji, .nz-bezi { border: 3px solid #d8e3f8; border-top-color: #3a69c7; background: none; animation: nz-toceni 1s linear infinite; }
@keyframes nz-toceni { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .nz-zjistuji, .nz-bezi { animation-duration: 4s; } }
`);
vykreslit({ druh: 'zjistuji', nadpis: 'Stav nasazení', popis: 'Zjišťuji…' });
document.body.append(bublina);
pridatDoPanelu(karta, 2);
zjistit();
