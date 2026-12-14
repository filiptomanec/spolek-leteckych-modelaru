# Spolek leteckých modelářů – web

Statický web (Astro) pro spolekleteckychmodelaru.cz podle návrhu **B1 · Tráva**.
Obsah je v Markdownu a JSON, členové ho upravují přes **/admin** (Sveltia CMS → commit do GitHubu → nové nasazení).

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

1. Repozitář na GitHubu a doplnit `backend.repo` v `public/admin/config.yml`.
2. OAuth pro přihlášení do administrace (Cloudflare Worker `sveltia-cms-auth`) a doplnit `backend.base_url`.
3. Hosting (Cloudflare Workers static assets) s buildem po každém commitu.
4. Jednou denně přestavět web, aby se proběhlé akce přesunuly mezi „Proběhlé“ (prohlížeč je skrývá i bez toho).
5. Přesměrovat staré adresy modelklub-orlova.cz (/akce/, /o-klubu/, /pravidla/, /kontakt/, /archiv) na nové.
