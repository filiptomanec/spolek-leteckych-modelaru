/**
 * Popis cesty z CMS rozdělený na trasy a kroky (Prijezd.astro a náhled ve správě webu).
 * Poslední položka („Přes Novou Ves“) je společný konec všech tras.
 */
export interface Usek { title: string; text: string }

/** Text se rozdělí na kroky po větách. Krátké věty („Jste na místě.“) se připojí k sousední, aby kroky odpovídaly úsekům cesty. */
function kroky(t: string) {
  const vety = t.split(/(?<=\.)\s+(?=[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽĄĆĘŁŃŚŹŻ])/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  let cekajici = '';
  vety.forEach((v, i) => {
    const veta = cekajici ? `${cekajici} ${v}` : v;
    cekajici = '';
    if (veta.length < 30 && i < vety.length - 1) cekajici = veta;
    else if (veta.length < 30 && out.length) out[out.length - 1] += ` ${veta}`;
    else out.push(veta);
  });
  if (cekajici) out.push(cekajici);
  return out;
}

export function trasy(prijezd: Usek[]) {
  const spolecne = prijezd.length > 1 ? kroky(prijezd[prijezd.length - 1].text) : [];
  return (prijezd.length > 1 ? prijezd.slice(0, -1) : prijezd).map((p) => ({ title: p.title, steps: [...kroky(p.text), ...spolecne] }));
}
