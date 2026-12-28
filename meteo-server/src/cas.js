// Místní dny (Europe/Prague) v sekundách UTC, včetně dnů se změnou času.
const f = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Prague', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function posun(utc) {
  const p = Object.fromEntries(f.formatToParts(new Date(utc * 1000)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000 - utc;
}

/** Místní půlnoc dne, do kterého čas patří. */
export function pulnoc(utc) {
  const mistni = utc + posun(utc);
  const den = mistni - (((mistni % 86400) + 86400) % 86400);
  const odhad = den - posun(utc);
  return den - posun(odhad); // v den změny času platí o půlnoci jiný posun než přes den
}

/** Půlnoc následujícího dne. */
export const dalsiPulnoc = (p) => pulnoc(p + 86400 + 7200);
