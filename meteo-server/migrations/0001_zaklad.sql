-- Stanice a jejich nastavení. Sever a koeficient větru se použijí až při čtení, uložená měření se nemění.
CREATE TABLE stanice (
  id TEXT PRIMARY KEY,
  nazev TEXT NOT NULL,
  interval_s INTEGER NOT NULL DEFAULT 300,   -- za kolik sekund se má stanice ozvat příště
  sever INTEGER NOT NULL DEFAULT 0,          -- oprava směru ve stupních (přičte se k úhlu od stanice)
  koef_vitru REAL NOT NULL DEFAULT 1,        -- oprava rychlosti větru (násobí se)
  prikaz_i INTEGER NOT NULL DEFAULT 0,       -- číslo příkazu, 0 = žádný
  prikaz TEXT,                               -- název příkazu, např. restart
  prikaz_zbyva INTEGER NOT NULL DEFAULT 0,   -- kolikrát se má ještě poslat
  prijato INTEGER,                           -- čas serveru při poslední důvěryhodné zprávě
  cas INTEGER,                               -- čas stanice v této zprávě
  fw TEXT,
  stav TEXT,                                 -- poslední pole "d" (JSON)
  start_prijato INTEGER,                     -- poslední zpráva po startu (stanice ještě nezná čas)
  start_stav TEXT                            -- její "fw" a "d": důvod restartu a počítadla poruch
) WITHOUT ROWID;

-- Měření po 5 minutách, jak je stanice poslala (celá čísla: ×10, napětí v mV). cas = konec intervalu.
CREATE TABLE mereni (
  stanice TEXT NOT NULL,
  cas INTEGER NOT NULL,
  teplota INTEGER,
  vlhkost INTEGER,
  vitr INTEGER,
  naraz INTEGER,
  smer INTEGER,
  baterie INTEGER,
  prijato INTEGER NOT NULL,
  PRIMARY KEY (stanice, cas)
) WITHOUT ROWID;

-- Hodinové souhrny pro grafy. cas = začátek hodiny. sx, sy = součty sin a cos směru.
CREATE TABLE hodiny (
  stanice TEXT NOT NULL,
  cas INTEGER NOT NULL,
  n INTEGER NOT NULL,
  teplota REAL, teplota_min INTEGER, teplota_max INTEGER,
  vlhkost REAL,
  vitr REAL, naraz INTEGER,
  sx REAL, sy REAL,
  baterie_min INTEGER,
  PRIMARY KEY (stanice, cas)
) WITHOUT ROWID;

-- Denní souhrny. cas = místní půlnoc (Europe/Prague), kterou den začíná.
CREATE TABLE dny (
  stanice TEXT NOT NULL,
  cas INTEGER NOT NULL,
  n INTEGER NOT NULL,
  teplota REAL, teplota_min INTEGER, teplota_max INTEGER,
  vlhkost REAL,
  vitr REAL, naraz INTEGER,
  sx REAL, sy REAL,
  baterie_min INTEGER,
  PRIMARY KEY (stanice, cas)
) WITHOUT ROWID;

INSERT INTO stanice (id, nazev) VALUES ('letiste1', 'Letiště Nová Ves');
