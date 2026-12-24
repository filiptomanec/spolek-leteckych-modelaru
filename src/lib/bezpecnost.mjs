// Ochrana před vložením skriptu přes obsah ze správy webu (Decap CMS).
// Členové spolku smí měnit texty, ne kód stránek: HTML v Markdownu se zobrazí jako obyčejný text
// a odkazy smí vést jen na https/http, e-mail, telefon nebo na adresu v rámci webu.

/** Je adresa bezpečná pro href/src? Povoleno: relativní cesta, #kotva, https:, http:, mailto:, tel:. */
export function jeBezpecnaAdresa(adresa) {
  if (typeof adresa !== 'string') return false;
  // Prohlížeč ignoruje bílé a řídicí znaky, proto je před kontrolou schématu odstraníme.
  const a = adresa.replace(/[\u0000- \u007f-\u009f]/g, '');
  if (a.startsWith('//')) return false; // adresa bez schématu na cizí doménu
  const schema = /^([a-z][a-z0-9+.-]*):/i.exec(a);
  return !schema || ['https', 'http', 'mailto', 'tel'].includes(schema[1].toLowerCase());
}

/** Odkaz na cizí web zadaný ve správě (Facebook, mapa): jen https://. */
export const jeHttpsOdkaz = (v) => typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v);

/** Obrázek z obsahu: soubor na webu (/media/…) nebo https:// adresa. */
export const jeAdresaObrazku = (v) => typeof v === 'string' && (/^\/(?!\/)[^\s"'<>]*$/.test(v) || jeHttpsOdkaz(v));

/** Video v galerii: MP4 uložené na webu (/media/…); cizí adresy by stejně zablokovalo CSP. */
export const jeAdresaVidea = (v) => typeof v === 'string' && /^\/media\/[^\s"'<>]+\.mp4$/i.test(v);

/**
 * Hast plugin pro Markdown (Sätteri): surové HTML → text, nebezpečné href/src → odstranit.
 * Platí pro všechna těla stránek i polský text aktualit (ctx.renderMarkdown).
 */
export const bezpecnyMarkdown = {
  name: 'bezpecny-markdown',
  raw(node, ctx) {
    ctx.replaceNode(node, { type: 'text', value: node.value });
  },
  element: {
    filter: [], // všechny prvky
    visit(node, ctx) {
      for (const klic of ['href', 'src', 'action', 'formAction', 'poster', 'srcSet']) {
        const hodnota = node.properties?.[klic];
        if (hodnota != null && !jeBezpecnaAdresa(String(hodnota))) ctx.setProperty(node, klic, undefined);
      }
    },
  },
};
