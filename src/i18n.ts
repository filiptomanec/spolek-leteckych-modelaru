// Dvojjazyčný web: čeština je výchozí (adresy beze změny), polština je pod /pl/ se stejnými adresami.
// Polské stránky v src/pages/pl/ jen vykreslí české stránky; jazyk se pozná z adresy.
// Polské překlady je dobré nechat zkontrolovat rodilým mluvčím.

import web from './data/web.json';
import webPl from './data/web.pl.json';

export type Jazyk = 'cs' | 'pl';

export const jazyk = (url: URL): Jazyk => (/^\/pl(\/|$)/.test(url.pathname) ? 'pl' : 'cs');

/** Odkaz v daném jazyce: „/akce/“ → „/pl/akce/“. */
export const odkaz = (lang: Jazyk, cesta: string) => (lang === 'pl' ? `/pl${cesta === '/' ? '/' : cesta}` : cesta);

/** Česká adresa stránky bez jazykové předpony: „/pl/akce/“ → „/akce/“. */
export const bezJazyka = (cesta: string) => cesta.replace(/^\/pl(?=\/|$)/, '') || '/';

/** Texty webu z CMS (src/data/web.json) s polskými překlady ze src/data/web.pl.json. */
export function texty(lang: Jazyk) {
  if (lang === 'cs') return web;
  return {
    ...web,
    hero: { ...web.hero, ...webPl.hero },
    letiste: { ...web.letiste, ...webPl.letiste },
    pilot: { ...web.pilot, ...webPl.pilot },
    prijezd: webPl.prijezd?.length ? webPl.prijezd : web.prijezd,
    kontakt: { ...web.kontakt, rejstrik: webPl.kontakt?.rejstrik || web.kontakt.rejstrik },
  };
}

/** Místa akcí jsou v CMS pevný výběr, překládají se tady. */
const MISTA: Record<string, string> = {
  'Klubové letiště - Nová Ves': 'Lotnisko klubowe – Nová Ves',
  'Restaurace Kuželna Bohumín': 'Restauracja Kuželna Bohumín',
  'Tělocvična Bohumín': 'Sala gimnastyczna Bohumín',
};
export const misto = (lang: Jazyk, m: string) => (lang === 'pl' ? MISTA[m] ?? m : m);

const KATEGORIE: Record<string, string> = {
  Pozvánka: 'Zaproszenie',
  Brigáda: 'Prace porządkowe',
  Schůze: 'Zebranie',
  Informace: 'Informacja',
};
export const kategorie = (lang: Jazyk, k: string) => (lang === 'pl' ? KATEGORIE[k] ?? k : k);

const cs = {
  nazev: web.kontakt.name,
  skip: 'Přeskočit na obsah',
  uvodAria: 'úvod',
  menu: 'Menu',
  menuAria: 'Hlavní menu',
  navAktuality: 'Aktuality',
  navAkce: 'Akce klubu',
  navGalerie: 'Galerie',
  navOKlubu: 'O klubu',
  navPravidla: 'Pravidla pro létání',
  fbSpolku: 'Facebook spolku',
  navKontakt: 'Kontakt',
  jazykAria: 'Jazyk',
  jazykDruhy: 'Wersja polska',
  ico: 'IČO',
  ucet: 'účet',
  rejstrik: 'Spolek zapsaný ve spolkovém rejstříku, spisová značka',
  registrace: 'Registrační číslo spolku',
  animaceStop: 'Zastavit animace',
  animaceStart: 'Spustit animace',
  ochrana: 'Ochrana osobních údajů',
  kalendarFeed: 'Akce klubu (kalendář)',
  ogAlt: 'RC letiště Bohumín – Nová Ves',

  // úvod
  heroH1: ['Spolek', 'leteckých', 'modelářů'],
  kalendarAkci: 'Kalendář akcí',
  jakSeDostat: 'Jak se k nám dostat',
  fazeAria: 'Ukázky v animaci',
  fazePrejit: 'Přejít na ukázku',
  faze: ['Termika', 'Akrobacie', 'Okruh'],
  planAria: 'Plán letiště shora podle situačního plánku: vzletová a přistávací plocha 252 × 50 metrů, příjezdová komunikace, stojánka modelů s ochrannou sítí, prostor pro diváky, parkoviště P1 pro piloty a P2 pro diváky, stožár s kamerovým systémem a větrným rukávem. Animace plánek natočí do prostoru a ve smyčce ukáže tři ukázky: větroň krouží v termickém proudu pod kupovitým mrakem a stoupá, motorový model předvede přemet a nakonec letí letový okruh – vzlet proti větru, okruh na straně od diváků a přistání proti větru.',
  stojanka: 'Stojánka modelů',
  parkoviste: 'Parkoviště P1 pro piloty, P2 pro diváky',
  divaci: 'Prostor pro diváky',
  rukav: 'Větrný rukáv',
  nejblizsi: ['Nejbližší', 'akce'],
  dnes: 'dnes',
  zitra: 'zítra',
  zaDny: 'za {n} dny',
  zaDni: 'za {n} dní',
  vsechnyUdalosti: 'Zobrazit všechny události →',
  zadneTerminy: 'Termíny na další sezónu zatím nejsou zveřejněné.',
  porterAlt: 'Model letadla Pilatus Porter stojící na trávě',
  aktuality: 'Aktuality',
  archiv: 'Starší příspěvky – archiv →',
  oKlubu: 'O klubu',
  historieOdkaz: 'Historie klubu a plánek letiště →',
  cisla: ['založení klubu', 'členů ke konci roku 2024', 'plocha letiště 50 × 252 m', 'nejvyšší povolená výška letu (DO2)'],
  pruh1Alt: 'Letiště mezi poli při pohledu z dálky',
  pruh2Alt: 'Travnatá plocha letiště se stojánkou a slunečníkem',
  celaPravidla: 'Úplné znění pravidel →',
  kontakt: 'Kontakt',
  bankovniSpojeni: 'Bankovní spojení',
  registracniCislo: 'Registrační číslo',
  sidlo: 'Sídlo',
  galerie: 'Galerie',
  galerieZaloha: 'Fotky a plakáty z akcí',

  // akce
  pridatDoKalendare: 'Přidat do kalendáře',
  akceTitle: 'Akce klubu',
  akceDesc: 'Kalendář akcí a událostí Spolku leteckých modelářů.',
  akcePozn: 'Změny termínů a nové akce se do kalendáře v telefonu propíšou samy.',
  nasledujici: 'Následující události',
  zatimNe: 'Termíny zatím nejsou zveřejněné.',
  probehle: 'Proběhlé události',

  // aktuality
  aktualityDesc: 'Pozvánky na akce, termíny brigád a schůzí Spolku leteckých modelářů.',
  aktualityLabel: 'Pozvánky, brigády, schůze',
  archivRoky: 'Archiv podle roku',
  vlozeno: 'Vloženo',
  cistDal: 'Číst dál',
  plakat: 'Plakát',
  dalsiAktuality: 'Další aktuality',
  jenCesky: '',
  jenCeskyText: '',

  // galerie
  galerieDesc: 'Fotky a plakáty z akcí Spolku leteckých modelářů.',
  zvetsit: 'Zvětšit',
  obrazek: 'obrázek',
  nahled: 'Náhled obrázku',
  zavrit: 'Zavřít',

  // kontakt, letiště, pravidla, ochrana
  spravceWebu: 'Správce webu',
  telefon: 'Telefon',
  email: 'E-mail',
  spolek: 'Spolek',
  spolkovyRejstrik: 'Spolkový rejstřík',
  kontaktDesc: (k: typeof web.kontakt) => `${k.name}, ${k.address}. E-mail ${k.email}, tel. ${k.phone}.`,
  odkud: 'Odkud jedete',
  mapyCom: 'Zobrazit v Mapy.com ↗',
  googleMaps: 'Zobrazit v Google Maps ↗',
  mapkaAlt: 'Mapka příjezdu: z Ostravy po D1 a exitem Nový Bohumín, z Karviné a Orlové po hlavní silnici, obojí na kruhový objezd s výjezdem na Bohumín-Nová Ves. Dál po Opletalově do ulice Martinovská, před statkem doleva na polní cestu, přes most nad dálnicí D1 až k letišti.',
  mapkaZvetsit: 'Mapku zvětšíte klepnutím.',
  letisteTitle: 'Letiště a historie',
  letisteDesc: 'Klubové letiště v Bohumíně – Nové Vsi: současný stav, historie klubu a jak se k nám dostat.',
  letisteLabel: 'O klubu · od roku 1997',
  letisteH1: 'Klubové letiště – Nová Ves',
  mapaProvozu: 'Mapa provozu letiště',
  pravidlaTitle: 'Pravidla',
  pravidlaDesc: 'Pravidla pro létání a provozování modelářského letiště Spolku leteckých modelářů.',
  pravidlaLabel: 'Pravidla pro létání',
  obsahPravidel: 'Obsah pravidel',
  obsah: 'Obsah',
  ochranaDesc: 'Jak Spolek leteckých modelářů zachází s osobními údaji a co web ukládá v prohlížeči.',
  pravniInfo: 'Právní informace',

  // plánek letiště
  planek: {
    aria: 'Situační plánek letiště: vzletová a přistávací plocha 252 krát 50 metrů, příjezdová cesta, stojánka modelů, parkoviště pro piloty a diváky, hranice prostorů provozu DO1 a DO2',
    letiste: 'RC LETIŠTĚ',
    sever: 'S',
    komunikace: 'Příjezdová komunikace',
    smer: 'Směr pro start a přistání',
    stojanka: 'Stojánka modelů',
    sit: 'Ochranná síť',
    divaci: 'Prostor pro diváky',
    parkoviste: 'Parkoviště P1 pro piloty, P2 pro diváky',
    kamery: 'Kamerový systém, větrný rukáv, místo pro poskytnutí 1. P.',
    tabule: 'Informační tabule',
    do1dalnice: 'Prostor DO1 (do 120 m), hranice s ochranným pásmem dálnice',
    do1: 'Prostor DO1 (do 120 m)',
    do2: 'Prostor DO2 (do 300 m)',
    popis: 'PLOCHA 1,25 HA · K.Ú. DOLNÍ LUTYNĚ, P. Č. 3976/3 · PODLE SITUAČNÍ MAPY LETIŠTĚ',
  },
};

type Slovnik = typeof cs;

const pl: Slovnik = {
  nazev: 'Stowarzyszenie Modelarzy Lotniczych',
  skip: 'Przejdź do treści',
  uvodAria: 'strona główna',
  menu: 'Menu',
  menuAria: 'Menu główne',
  navAktuality: 'Aktualności',
  navAkce: 'Wydarzenia klubu',
  navGalerie: 'Galeria',
  navOKlubu: 'O klubie',
  navPravidla: 'Zasady latania',
  fbSpolku: 'Facebook stowarzyszenia',
  navKontakt: 'Kontakt',
  jazykAria: 'Język',
  jazykDruhy: 'Česká verze',
  ico: 'IČO',
  ucet: 'konto',
  rejstrik: 'Stowarzyszenie wpisane do rejestru stowarzyszeń, sygnatura',
  registrace: 'Numer rejestracyjny stowarzyszenia',
  animaceStop: 'Zatrzymaj animacje',
  animaceStart: 'Uruchom animacje',
  ochrana: 'Ochrona danych osobowych',
  kalendarFeed: 'Wydarzenia klubu (kalendarz)',
  ogAlt: 'lotnisko RC Bohumín – Nová Ves',

  heroH1: ['Stowarzyszenie', 'modelarzy', 'lotniczych'],
  kalendarAkci: 'Kalendarz wydarzeń',
  jakSeDostat: 'Jak do nas dojechać',
  fazeAria: 'Pokazy w animacji',
  fazePrejit: 'Przejdź do pokazu',
  faze: ['Termika', 'Akrobacja', 'Krąg'],
  planAria: 'Plan lotniska z góry według planu sytuacyjnego: pas startowo-lądowy 252 × 50 metrów, droga dojazdowa, stanowisko modeli z siatką ochronną, strefa dla widzów, parking P1 dla pilotów i P2 dla widzów, maszt z systemem kamer i rękawem wiatrowym. Animacja obraca plan w przestrzeni i w pętli pokazuje trzy pokazy: szybowiec krąży w kominie termicznym pod chmurą kłębiastą i wznosi się, model z napędem wykonuje pętlę, a na koniec leci po kręgu nadlotniskowym – start pod wiatr, krąg po stronie przeciwnej do widzów i lądowanie pod wiatr.',
  stojanka: 'Stanowisko modeli',
  parkoviste: 'Parking P1 dla pilotów, P2 dla widzów',
  divaci: 'Strefa dla widzów',
  rukav: 'Rękaw wiatrowy',
  nejblizsi: ['Najbliższe', 'wydarzenie'],
  dnes: 'dziś',
  zitra: 'jutro',
  zaDny: 'za {n} dni',
  zaDni: 'za {n} dni',
  vsechnyUdalosti: 'Zobacz wszystkie wydarzenia →',
  zadneTerminy: 'Terminy na kolejny sezon nie zostały jeszcze opublikowane.',
  porterAlt: 'Model samolotu Pilatus Porter stojący na trawie',
  aktuality: 'Aktualności',
  archiv: 'Starsze wpisy – archiwum →',
  oKlubu: 'O klubie',
  historieOdkaz: 'Historia klubu i plan lotniska →',
  cisla: ['założenie klubu', 'członków na koniec 2024 roku', 'powierzchnia lotniska 50 × 252 m', 'maksymalna dozwolona wysokość lotu (DO2)'],
  pruh1Alt: 'Lotnisko wśród pól widziane z daleka',
  pruh2Alt: 'Trawiasta płyta lotniska ze stanowiskiem modeli i parasolem',
  celaPravidla: 'Pełna treść zasad →',
  kontakt: 'Kontakt',
  bankovniSpojeni: 'Konto bankowe',
  registracniCislo: 'Numer rejestracyjny',
  sidlo: 'Siedziba',
  galerie: 'Galeria',
  galerieZaloha: 'Zdjęcia i plakaty z wydarzeń',

  pridatDoKalendare: 'Dodaj do kalendarza',
  akceTitle: 'Wydarzenia klubu',
  akceDesc: 'Kalendarz wydarzeń Stowarzyszenia Modelarzy Lotniczych.',
  akcePozn: 'Zmiany terminów i nowe wydarzenia same pojawią się w kalendarzu w telefonie.',
  nasledujici: 'Nadchodzące wydarzenia',
  zatimNe: 'Terminy nie zostały jeszcze opublikowane.',
  probehle: 'Minione wydarzenia',

  aktualityDesc: 'Zaproszenia na wydarzenia, terminy prac porządkowych i zebrań Stowarzyszenia Modelarzy Lotniczych.',
  aktualityLabel: 'Zaproszenia, prace porządkowe, zebrania',
  archivRoky: 'Archiwum według roku',
  vlozeno: 'Dodano',
  cistDal: 'Czytaj dalej',
  plakat: 'Plakat',
  dalsiAktuality: 'Inne aktualności',
  jenCesky: 'po czesku',
  jenCeskyText: 'Ten wpis jest dostępny tylko po czesku.',

  galerieDesc: 'Zdjęcia i plakaty z wydarzeń Stowarzyszenia Modelarzy Lotniczych.',
  zvetsit: 'Powiększ',
  obrazek: 'obraz',
  nahled: 'Podgląd obrazu',
  zavrit: 'Zamknij',

  spravceWebu: 'Administrator strony',
  telefon: 'Telefon',
  email: 'E-mail',
  spolek: 'Stowarzyszenie',
  spolkovyRejstrik: 'Rejestr stowarzyszeń',
  kontaktDesc: (k) => `${k.name}, ${k.address}. E-mail ${k.email}, tel. ${k.phone}.`,
  odkud: 'Skąd jedziecie',
  mapyCom: 'Pokaż w Mapy.com ↗',
  googleMaps: 'Pokaż w Google Maps ↗',
  mapkaAlt: 'Mapka dojazdu: z Ostrawy autostradą D1 i zjazdem Nový Bohumín, z Karwiny i Orłowej drogą główną, w obu przypadkach do ronda ze zjazdem na Bohumín-Nová Ves. Dalej ulicą Opletalova do ulicy Martinovská, przed gospodarstwem w lewo na drogę polną, przez most nad autostradą D1 aż do lotniska.',
  mapkaZvetsit: 'Kliknij, aby powiększyć mapkę.',
  letisteTitle: 'Lotnisko i historia',
  letisteDesc: 'Lotnisko klubowe w Bohumínie – Nová Ves: stan obecny, historia klubu i jak do nas dojechać.',
  letisteLabel: 'O klubie · od 1997 roku',
  letisteH1: 'Lotnisko klubowe – Nová Ves',
  mapaProvozu: 'Mapa stref ruchu lotniska',
  pravidlaTitle: 'Zasady',
  pravidlaDesc: 'Zasady latania i korzystania z lotniska modelarskiego Stowarzyszenia Modelarzy Lotniczych.',
  pravidlaLabel: 'Zasady latania',
  obsahPravidel: 'Spis treści zasad',
  obsah: 'Spis treści',
  ochranaDesc: 'Jak Stowarzyszenie Modelarzy Lotniczych przetwarza dane osobowe i co strona zapisuje w przeglądarce.',
  pravniInfo: 'Informacje prawne',

  planek: {
    aria: 'Plan sytuacyjny lotniska: pas startowo-lądowy 252 na 50 metrów, droga dojazdowa, stanowisko modeli, parkingi dla pilotów i widzów, granice stref operacyjnych DO1 i DO2',
    letiste: 'LOTNISKO RC',
    sever: 'N',
    komunikace: 'Droga dojazdowa',
    smer: 'Kierunek startu i lądowania',
    stojanka: 'Stanowisko modeli',
    sit: 'Siatka ochronna',
    divaci: 'Strefa dla widzów',
    parkoviste: 'Parking P1 dla pilotów, P2 dla widzów',
    kamery: 'System kamer, rękaw wiatrowy, miejsce udzielania pierwszej pomocy',
    tabule: 'Tablica informacyjna',
    do1dalnice: 'Strefa DO1 (do 120 m), granica ze strefą ochronną autostrady',
    do1: 'Strefa DO1 (do 120 m)',
    do2: 'Strefa DO2 (do 300 m)',
    popis: 'POWIERZCHNIA 1,25 HA · OBRĘB DOLNÍ LUTYNĚ, DZ. NR 3976/3 · WEDŁUG MAPY SYTUACYJNEJ LOTNISKA',
  },
};

export const slovnik = (lang: Jazyk): Slovnik => (lang === 'pl' ? pl : cs);
