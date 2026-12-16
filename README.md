# Spolek leteckých modelářů – web

Statický web (Astro) pro spolekleteckychmodelaru.cz podle návrhu **E · Dráha 50 × 252** (vybrali ho členové 16. 12. 2026; písma Barlow, Barlow Condensed a JetBrains Mono).
Obsah je v Markdownu a JSON, členové ho upravují přes **/admin** (Decap CMS, přihlášení e-mailem přes DecapBridge → commit do GitHubu → Vercel web znovu nasadí). Velké fotky se zmenšují při buildu (`astro.config.mjs`).

## Kde je co

| Obsah | Soubory | V administraci |
|---|---|---|
| Aktuality (vč. archivu 2016–2026 ze starého webu) | `src/content/aktuality/*.md` | Aktuality |
| Plán letu (akce, schůze) | `src/content/akce/*.md` | Plán letu |
| Galerie | `src/content/galerie/*.md` | Galerie |
| Letiště a historie, Pravidla | `src/content/stranky/*.md` | Stránky |
| Úvod, blok pravidel, příjezd, kontakty | `src/data/web.json` | Nastavení webu |
| Obrázky ze starého webu | `public/media/stary-web/` | – |
| Nahrané obrázky | `public/media/uploads/` | Média |

Pole v `public/admin/config.yml` musí odpovídat schématu v `src/content.config.ts`.

## Vývoj

```bash
npm install
npm run dev      # http://localhost:4321, administrace na /admin/index.html
npm run build    # výstup v dist/
```

## Logo, ikony a obrázek pro sdílení

Logo je v `src/components/Logo.astro` a `public/favicon.svg`. Po změně loga přegeneruj PNG ikony,
`favicon.ico` a `og.jpg` (1200×630, předloha `scripts/og.html`): `node scripts/ikony.mjs`.

## Před spuštěním naostro

1. ✓ Repozitář `filiptomanec/spolek-leteckych-modelaru` (soukromý) napojený na Vercel – push do `main` = nasazení.
2. ✓ DecapBridge (PKCE) – web založen, `backend` v configu. Členy zvát v DecapBridge → Manage collaborators.
3. Připojit doménu spolekleteckychmodelaru.cz ve Vercelu a změnit `site` v `astro.config.mjs`, Sitemap v `public/robots.txt` a `site_url`/`display_url` v `public/admin/config.yml`.
4. Jednou denně přestavět web, aby se proběhlé akce přesunuly mezi „Proběhlé“ (prohlížeč je skrývá i bez toho).
5. Přesměrovat staré adresy modelklub-orlova.cz (/akce/, /o-klubu/, /pravidla/, /kontakt/, /archiv) na nové.
