# Spolek leteckých modelářů – web

Statický web (Astro) pro spolekleteckychmodelaru.cz podle návrhu **B1 · Tráva**.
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

## Před spuštěním naostro

1. ✓ Repozitář `filiptomanec/spolek-leteckych-modelaru` (soukromý) napojený na Vercel – push do `main` = nasazení.
2. DecapBridge: účet, „Create site“ (GitHub token jen pro toto repo s právy Contents read/write, login URL `…/admin/index.html`),
   vygenerovaný blok `backend` vložit do `public/admin/config.yml`, pak pozvat členy e-mailem.
3. Připojit doménu spolekleteckychmodelaru.cz ve Vercelu a změnit `site_url`/`display_url` v configu.
4. Jednou denně přestavět web, aby se proběhlé akce přesunuly mezi „Proběhlé“ (prohlížeč je skrývá i bez toho).
5. Přesměrovat staré adresy modelklub-orlova.cz (/akce/, /o-klubu/, /pravidla/, /kontakt/, /archiv) na nové.
