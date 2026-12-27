// Vlastní karty na konci levého panelu správy webu (zaplnění úložiště, stav nasazení).
// Decap vlastní stránku ani panel přidat neumí, proto se karty vkládají do jeho panelu s kolekcemi (<aside>).
// Kdyby se panel po aktualizaci Decapu změnil, karty jen zmizí a zbytek správy webu funguje dál.

export function prvek<K extends keyof HTMLElementTagNameMap>(jmeno: K, trida = '', ...obsah: (Node | string)[]) {
  const e = document.createElement(jmeno);
  if (trida) e.className = trida;
  e.append(...obsah);
  return e;
}

const karty: { karta: HTMLElement; poradi: number }[] = [];

// Decap panel při přechodu mezi stránkami vytváří znovu, proto se karty vždy vrátí na jeho konec.
function srovnat() {
  const panel = document.querySelector('#nc-root aside');
  if (!panel) return;
  const maji = karty.map((k) => k.karta);
  const jsou = [...panel.children].slice(-maji.length);
  if (maji.some((k, i) => k !== jsou[i])) panel.append(...maji);
}

/** Přidá kartu do levého panelu; menší pořadí je výš. */
export function pridatDoPanelu(karta: HTMLElement, poradi: number) {
  if (!karty.length) new MutationObserver(srovnat).observe(document.body, { childList: true, subtree: true });
  karta.classList.add('panel-karta');
  karty.push({ karta, poradi });
  karty.sort((a, b) => a.poradi - b.poradi);
  srovnat();
}

export const pridatStyly = (css: string) => document.head.append(prvek('style', '', css));

pridatStyly(`
.panel-karta { flex: none; display: block; box-sizing: border-box; width: 100%; margin: 12px 0 0; padding: 14px 20px 0; border: 0; border-top: 1px solid #e7e7ee; background: none; color: #5d626f; font-size: 13px; font-weight: 400; line-height: 1.4; font-family: inherit; text-align: left; }
.panel-karta:last-child { padding-bottom: 6px; }
/* Nízké okno (menší notebook): karty se zmenší a kdyby se panel ani tak nevešel, posouvá se celý, aby z nabídky nic nezmizelo. */
@media (min-width: 800px) and (max-height: 720px) {
  .panel-karta { margin-top: 4px; padding-top: 10px; }
  .panel-karta + .panel-karta { margin-top: 10px; }
  #nc-root aside:has(.panel-karta) { max-height: calc(100vh - 92px); overflow-y: auto; }
  #nc-root aside:has(.panel-karta) > * { flex: none; }
}
`);
