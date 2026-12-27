// Ukazatel zaplnění úložiště fotek: malý v levém panelu správy webu, po kliknutí okno s podrobnostmi a grafem podle alb.
// Decap vlastní stránku ani panel přidat neumí, proto se ukazatel vkládá na konec jeho panelu s kolekcemi (<aside>).
// Kdyby se panel po aktualizaci Decapu změnil, ukazatel jen zmizí a zbytek správy webu funguje dál.
// Čísla počítá src/pages/admin/uloziste.json.ts při sestavení webu.

/**
 * Kolik fotek web bezpečně zvládne. Když se ztratí mezipaměť, převádí Vercel všechny fotky znovu (naměřeno asi 2 s na novou fotku)
 * a sestavení delší než 45 minut zruší. Po přesunu fotek do jiného úložiště tenhle limit odpadne.
 */
const MAX_FOTEK = 1400;
/** Doporučené maximum GitHubu: https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits */
const MAX_GITHUB = 10 * 1024 ** 3;
const REPOZITAR = 'https://api.github.com/repos/filiptomanec/spolek-leteckych-modelaru';

type Data = { cas: string; fotek: number; bajtu: number; polozky: { nazev: string; obsah: string; bajtu: number }[] };

const cislo = (n: number, mist = 0) => n.toLocaleString('cs-CZ', { maximumFractionDigits: mist });
const velikost = (b: number) => {
  const mb = b / 1024 ** 2;
  return mb >= 1024 ? `${cislo(mb / 1024, 1)} GB` : `${cislo(mb, mb < 10 ? 1 : 0)} MB`;
};

function prvek<K extends keyof HTMLElementTagNameMap>(jmeno: K, trida = '', ...obsah: (Node | string)[]) {
  const e = document.createElement(jmeno);
  if (trida) e.className = trida;
  e.append(...obsah);
  return e;
}

/** Vodorovný ukazatel; od 80 % zežloutne a od 95 % zčervená, vždy i s textem. */
function ukazatel(nazev: string, hodnota: number, max: number, popis: string) {
  const podil = hodnota / max;
  const procent = podil * 100;
  const stav = podil >= 0.95 ? 'plno' : podil >= 0.8 ? 'pozor' : '';
  const vypln = prvek('span');
  vypln.style.width = `${Math.min(100, procent)}%`;
  const draha = prvek('span', `ul-draha ${stav}`, vypln);
  draha.setAttribute('role', 'meter');
  draha.setAttribute('aria-label', nazev);
  draha.setAttribute('aria-valuemin', '0');
  draha.setAttribute('aria-valuemax', String(max));
  draha.setAttribute('aria-valuenow', String(Math.min(hodnota, max)));
  draha.setAttribute('aria-valuetext', popis);
  const text = prvek('span', 'ul-popis', `${popis} · ${cislo(procent, procent < 10 ? 1 : 0)} %`);
  if (stav) text.append(prvek('strong', '', podil >= 1 ? ' ⚠ Plno' : stav === 'plno' ? ' ⚠ Skoro plno' : ' ⚠ Blíží se limit'));
  return [draha, text];
}

const STYLY = `
.ul-karta { display: block; box-sizing: border-box; width: 100%; margin: 12px 0 0; padding: 14px 20px 6px; border: 0; border-top: 1px solid #e7e7ee; background: none; color: #5d626f; font: 400 13px/1.4 inherit; font-family: inherit; text-align: left; cursor: pointer; }
.ul-karta b { display: flex; justify-content: space-between; color: #313d3e; font-size: 14px; font-weight: 500; }
.ul-karta b span { color: #3a69c7; font-size: 13px; }
.ul-karta:hover b span { text-decoration: underline; }
.ul-karta:focus-visible, .ul-okno button:focus-visible { outline: 2px solid #3a69c7; outline-offset: 2px; }
.ul-draha { display: block; height: 8px; margin: 8px 0 6px; border-radius: 4px; background: #d8e3f8; overflow: hidden; }
.ul-draha span { display: block; height: 100%; min-width: 4px; border-radius: 4px; background: #3a69c7; }
.ul-draha.pozor { background: #fdebc4; } .ul-draha.pozor span { background: #fbb315; }
.ul-draha.plno { background: #f8d5d5; } .ul-draha.plno span { background: #dc3c3d; }
.ul-popis { display: block; } .ul-popis strong { color: #313d3e; white-space: nowrap; }
.ul-okno { box-sizing: border-box; width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); padding: 24px; border: 0; border-radius: 8px; background: #fff; color: #5d626f; font: 400 14px/1.45 Inter, system-ui, sans-serif; }
.ul-okno::backdrop { background: rgba(28, 32, 45, .5); }
.ul-okno h2, .ul-okno h3 { margin: 0; color: #313d3e; font-weight: 600; }
.ul-okno h2 { padding-right: 48px; font-size: 20px; } .ul-okno h3 { margin-top: 24px; font-size: 15px; }
.ul-okno p { margin: 4px 0 0; font-size: 13px; }
.ul-okno ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 12px; }
.ul-okno li { display: grid; grid-template-columns: 1fr auto; gap: 4px 16px; }
.ul-okno li > span:first-child { color: #313d3e; overflow-wrap: anywhere; }
.ul-okno li > span:nth-child(2) { text-align: right; font-variant-numeric: tabular-nums; }
.ul-okno i { grid-column: 1 / -1; height: 8px; min-width: 2px; border-radius: 0 4px 4px 0; background: #3a69c7; }
.ul-okno form { position: sticky; top: 0; z-index: 1; display: flex; justify-content: flex-end; height: 0; margin: 0; }
.ul-okno form button { flex: none; width: 40px; height: 40px; margin: -8px -8px 0 0; border: 0; border-radius: 5px; background: #eff0f4; color: #313d3e; font-size: 16px; cursor: pointer; }
@media (forced-colors: active) { .ul-draha { border: 1px solid; } .ul-draha span, .ul-okno i { forced-color-adjust: none; } }
`;

function okno(data: Data) {
  const popisFotek = `${cislo(data.fotek)} z asi ${cislo(MAX_FOTEK)} fotek`;
  const github = prvek('div', '', ...ukazatel('Místo na GitHubu', data.bajtu, MAX_GITHUB, `${velikost(data.bajtu)} z ${velikost(MAX_GITHUB)}`));
  const nejvic = Math.max(...data.polozky.map((p) => p.bajtu));
  const seznam = prvek('ul', '', ...data.polozky.map((p) => {
    const sloupec = prvek('i');
    sloupec.style.width = `${(p.bajtu / nejvic) * 100}%`;
    return prvek('li', '', prvek('span', '', p.nazev), prvek('span', '', `${velikost(p.bajtu)} · ${p.obsah}`), sloupec);
  }));
  const zavrit = prvek('button', '', '✕');
  zavrit.setAttribute('aria-label', 'Zavřít');
  const formular = prvek('form', '', zavrit);
  formular.method = 'dialog';
  const d = prvek('dialog', 'ul-okno', formular,
    prvek('h2', '', 'Úložiště fotek'),
    prvek('h3', '', 'Počet fotek'), ...ukazatel('Počet fotek', data.fotek, MAX_FOTEK, popisFotek),
    prvek('p', '', 'S víc fotkami by se web nemusel stihnout nasadit. Než se limit naplní, je potřeba přesunout fotky do jiného úložiště.'),
    prvek('h3', '', 'Místo na GitHubu'), github,
    prvek('p', '', 'Počítají se i dříve smazané fotky, GitHub uchovává celou historii.'),
    prvek('h3', '', 'Co zabírá místo'), seznam,
    prvek('p', '', `Stav z posledního nasazení webu ${new Date(data.cas).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' })}.`));
  d.setAttribute('aria-label', 'Úložiště fotek');
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  // Skutečná velikost repozitáře i s historií; když GitHub neodpoví, zůstane součet dnešních souborů.
  fetch(REPOZITAR).then((r) => r.json()).then(({ size }) => {
    if (size > 0) github.replaceChildren(...ukazatel('Místo na GitHubu', size * 1024, MAX_GITHUB, `${velikost(size * 1024)} z ${velikost(MAX_GITHUB)}`));
  }).catch(() => {});
  return d;
}

const odpoved = await fetch('/admin/uloziste.json');
if (!odpoved.ok) throw new Error(`Zaplnění úložiště se nepodařilo načíst (${odpoved.status})`);
const data: Data = await odpoved.json();

document.head.append(prvek('style', '', STYLY));
const karta = prvek('button', 'ul-karta',
  prvek('b', '', 'Úložiště fotek', prvek('span', '', 'Podrobnosti')),
  ...ukazatel('Zaplnění úložiště fotek', data.fotek, MAX_FOTEK, `${cislo(data.fotek)} z asi ${cislo(MAX_FOTEK)} fotek`));
karta.type = 'button';
let podrobnosti: HTMLDialogElement | undefined;
karta.addEventListener('click', () => (podrobnosti ??= okno(data)).showModal());

// Decap panel při přechodu mezi stránkami vytváří znovu, proto se ukazatel vždy vrátí na jeho konec.
const vlozit = () => {
  const panel = document.querySelector('#nc-root aside');
  if (panel && karta.parentElement !== panel) panel.append(karta);
};
new MutationObserver(vlozit).observe(document.body, { childList: true, subtree: true });
vlozit();
