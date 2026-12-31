// Styly náhledu ve správě webu (/admin/nahled.css). Skládají se při sestavení přímo ze stylů webu,
// takže když se změní vzhled stránky, změní se i náhled. Šablony náhledu jsou v src/cms/nahled.ts.
import b400 from '@fontsource/barlow/400.css?inline';
import b500 from '@fontsource/barlow/500.css?inline';
import b600 from '@fontsource/barlow/600.css?inline';
import c700 from '@fontsource/barlow-condensed/700.css?inline';
import c800 from '@fontsource/barlow-condensed/800.css?inline';
import c900 from '@fontsource/barlow-condensed/900.css?inline';
import m400 from '@fontsource/jetbrains-mono/400.css?inline';
import m500 from '@fontsource/jetbrains-mono/500.css?inline';
import globalni from '../../styles/global.css?inline';
import hlavicka from '../../components/PageHead.astro?raw';
import karta from '../../components/AktualitaCard.astro?raw';
import album from '../../components/AlbumNahled.astro?raw';
import akce from '../akce/[id].astro?raw';
import aktualita from '../aktuality/[id].astro?raw';
import galerie from '../galerie.astro?raw';
import stranka from '../ochrana-osobnich-udaju.astro?raw';

/**
 * Blok <style> z .astro souboru uzavřený pod třídu (obdoba toho, jak Astro styly komponent odděluje).
 * Používá vnořování CSS, které umí prohlížeče od roku 2023.
 */
function styl(trida: string, zdroj: string) {
  const css = zdroj.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  if (!css) throw new Error(`Náhled ve správě webu: v šabloně pro .${trida} chybí <style>`);
  return `.${trida} {${css.replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, '$1')}}`;
}

const navic = `
/* Náhled nemá animace: nástup prvků by se jinak přehrával při každé úpravě. */
.in { animation: none !important; }
.n-koren { min-height: 100vh; padding-bottom: 64px; }
.n-lista {
  position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 64px 8px var(--pad);
  background: var(--shadow); color: var(--mint); font: 500 0.875rem/1.3 var(--sans);
}
.n-lista button {
  padding: 6px 12px; border: 1.5px solid var(--line-dark); border-radius: var(--r-btn); background: transparent;
  color: var(--paper); font: 600 0.875rem/1.2 var(--sans); cursor: pointer;
}
.n-lista button[aria-pressed='true'] { background: var(--yellow); border-color: var(--yellow); color: var(--deep); }
/* Nastavení webu: skutečná stránka v rámu (src/cms/nahled-webu.ts). */
.n-web { display: flex; flex-direction: column; height: 100vh; }
.n-web iframe { flex: 1; min-height: 0; width: 100%; border: 0; background: var(--deep); }
.n-karta { margin-top: 64px; padding-top: 24px; border-top: 2px solid var(--line-light); }
.n-karta > .mono { margin-bottom: 16px; }
.n-karta > div { max-width: 520px; }
`;

export const GET = () => new Response([
  b400, b500, b600, c700, c800, c900, m400, m500, globalni,
  styl('n-hlavicka', hlavicka), styl('n-karta-styl', karta), styl('n-album', album),
  styl('n-akce', akce), styl('n-aktualita', aktualita), styl('n-galerie', galerie), styl('n-stranka', stranka),
  navic,
].join('\n'), { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
