# Spolek leteckých modelářů – web

Statický web (Astro) pro spolekleteckychmodelaru.cz podle návrhu **E · Dráha 50 × 252** (vybrali ho členové 16. 12. 2026; písma Barlow, Barlow Condensed a JetBrains Mono).
Obsah je v Markdownu a JSON, členové ho upravují přes **/admin** (Decap CMS, přihlášení e-mailem přes DecapBridge → commit do GitHubu → Vercel web znovu nasadí). Fotky větší než 2000 px se zmenšují při buildu (`astro.config.mjs`), ty zmenšené už při nahrání se nechávají být; hotové se ukládají do `node_modules/.cache/fotky`, takže se při dalším nasazení převádějí jen nové.

## Kde je co

| Obsah | Soubory | V administraci |
|---|---|---|
| Aktuality (vč. archivu 2016–2026 ze starého webu) | `src/content/aktuality/*.md` | Aktuality |
| Akce klubu (akce, schůze) | `src/content/akce/*.md` | Akce klubu |
| Galerie | `src/content/galerie/*.md` | Galerie |
| Letiště a historie, Pravidla | `src/content/stranky/*.md` | Stránky |
| Úvod, blok pravidel, příjezd, kontakty | `src/data/web.json` | Nastavení webu |
| Obrázky ze starého webu | `public/media/stary-web/` | – |
| Nahrané obrázky | `public/media/uploads/` | Média |

Aktualitu s fotkami z akce propojuje pole `album` (název souboru alba bez `.md`): pod textem se ukážou náhledy a odkaz do galerie, bez vlastní fotky se jako titulní použije první fotka alba. Video v albu je položka s `video` (MP4) a náhledovým obrázkem v `src`.

Pole v `public/admin/config.yml` musí odpovídat schématu v `src/content.config.ts`.

Tlačítko „Nahrát víc fotek najednou“ v galerii je v `src/cms/fotky.ts`: fotky zmenší na 2000 px už v prohlížeči, pojmenuje je podle alba a přidá na konec. Rozšiřuje vestavěný seznam Decapu, proto ho po aktualizaci Decapu znovu vyzkoušej.

Každý soubor nahraný přes správu webu se před odesláním na GitHub zbaví polohy a dalších údajů (EXIF, XMP, IPTC), obraz se nemění: `src/cms/poloha.ts` a `src/lib/metadata.mjs`. Napojuje se na backend Decapu, proto ho po aktualizaci Decapu také vyzkoušej. Soubory přidané přímo do repozitáře se nečistí.

Zaplnění úložiště fotek ukazuje levý panel správy webu (`src/cms/uloziste.ts`, čísla počítá při sestavení `src/pages/admin/uloziste.json.ts`). Limit počtu fotek je v konstantě `MAX_FOTEK`.

Pod ním je stav nasazení (`src/cms/nasazeni.ts`): po uložení se ukáže, jestli se změna ještě nasazuje, už je na webu, nebo nasazení selhalo. Čte se z GitHubu, kam ho zapisuje Vercel; bez přihlášení jde o nejvýš 60 dotazů za hodinu z jedné adresy.

Náhled ve správě webu ukazuje stránku tak, jak bude na webu: šablony jsou v `src/cms/nahled.ts`, styly se berou při buildu přímo z komponent (`src/pages/admin/nahled.css.ts`). Při změně HTML detailu akce, aktuality, karty nebo galerie uprav i šablonu náhledu.

## Meteostanice

Stanice na letišti posílá měření na samostatný server `meteo-server/` (Cloudflare Worker + databáze D1), web je čte přes `api/meteo.js` a ukazuje na stránce `/meteo/` (`src/components/Meteostanice.astro`, budíky kreslí `src/lib/budiky.ts`, hodnoty a grafy `src/scripts/meteostanice.ts`). Podobu zpráv určuje `meteo-server/src/protokol.js`; stanice ji má napevno v programu, proto se smí jen rozšiřovat.

- Adresa `https://meteostanice.house-engine.workers.dev` a název Workeru se nesmí změnit, stanice je má v programu.
- Hlavní adresa stanice `https://meteo.spolekleteckychmodelaru.cz` jde přes samostatný projekt `meteostanice-adresa` na Vercelu (`meteo-server/adresa/vercel.json`), který zprávy jen předává Workeru. U WEDOSu k ní patří záznam CNAME `meteo` → `787eeeda31c1b1ab.vercel-dns-017.com`. Po přesunu DNS na Cloudflare ji připojit přímo k Workeru (Custom Domain) a projekt na Vercelu zrušit; pak začne fungovat i nešifrovaná adresa `http://`.
- Klíč stanice je jen v tajné proměnné `KLIC_LETISTE1` na Cloudflare, nikdy ne v repozitáři.
- Interval odesílání, opravu severu a koeficient větru určuje řádek stanice v tabulce `stanice`. Uložená měření zůstávají tak, jak přišla.
- V náhledu ukáže `/meteo/?ukazka=1` vzhled s vymyšlenými daty.
- V `meteo-server/`: `npm test`, `npx cf dev`, nasazení `npx cf deploy` (nejdřív `npx cf d1 migrations apply <id databáze>`).

## Vývoj

```bash
npm install
npm run dev      # http://localhost:4321, administrace na /admin/
npm run build    # výstup v dist/
```

## Logo, ikony a obrázek pro sdílení

Logo je v `src/components/Logo.astro` a `public/favicon.svg`. Po změně loga přegeneruj PNG ikony,
`favicon.ico` a `og.jpg` (1200×630, předloha `scripts/og.html`): `node scripts/ikony.mjs`.

## Před spuštěním naostro

1. ✓ Repozitář `filiptomanec/spolek-leteckych-modelaru` (veřejný – u soukromého Vercel na tarifu Hobby blokuje úpravy ostatních členů) napojený na Vercel – push do `main` = nasazení.
2. ✓ DecapBridge (PKCE) – web založen, `backend` v configu. Členy zvát v DecapBridge → Manage collaborators.
3. ✓ Doména spolekleteckychmodelaru.cz (registrace i DNS u WEDOSu: A 216.198.79.1 a 64.29.17.1, www CNAME na Vercel) připojená ve Vercelu, www přesměrovává na hlavní adresu. V DecapBridge je potřeba mít novou adresu webu.
4. Jednou denně přestavět web, aby se proběhlé akce přesunuly mezi „Proběhlé“ (prohlížeč je skrývá i bez toho).
5. Přesměrovat staré adresy modelklub-orlova.cz (/akce/, /o-klubu/, /pravidla/, /kontakt/, /archiv) na nové.

## Návrhy na později

### Fotky v úložišti Cloudflare R2

Dnes jsou fotky přímo v repozitáři, zmenšené na 2000 px. Originály se neukládají a při asi 3 700 fotkách hrozí, že se web nestihne nasadit (limit Vercelu je 45 minut na sestavení).

Cíl: originály i zmenšeniny v R2, galerie se načítá odtud a u fotky je tlačítko „Stáhnout originál“. V repozitáři zůstane jen seznam fotek.

- **Nahrávání:** prohlížeč odstraní polohu (`src/lib/metadata.mjs`), vytvoří zmenšeniny a pošle vše do R2 přes podepsanou adresu z funkce ve složce `api/`, která ověří přihlášení člena.
- **Mazání:** správa webu fotku jen odebere z alba, z R2 ji natrvalo smaže správce.
- **Záloha:** týdenní kopie originálů do Backblaze B2, která nikdy nic nemaže.
- **Zaplnění:** ukazatel v administraci přepnout na R2, upozornit od 80 % a nahrávání zastavit těsně před 10 GB (víc se už platí).

Co připravit (nejdřív po 1. 1. 2027, změna DNS může trvat až 48 hodin):

1. Cloudflare: přidat doménu na tarifu Free. Záznamy A `@` → `216.198.79.1` a `64.29.17.1`, CNAME `www` → `4ea02bfb260495de.vercel-dns-017.com`, vše „DNS only“, a záznam `meteo` (viz Meteostanice). Nalezené adresy `185.8.237.x` smazat (patří WEDOSu).
2. WEDOS: **nejdřív vypnout DNSSEC** a počkat, až se to projeví. Teprve potom nastavit vlastní NSSET se servery od Cloudflare.
3. R2: zapnout, vytvořit bucket `fotky-spolek` a připojit k němu `fotky.spolekleteckychmodelaru.cz`.
4. Přístupový klíč „Object Read and Write“ jen pro tento bucket uložit do proměnných ve Vercelu: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Nikdy ne do repozitáře, je veřejný.
