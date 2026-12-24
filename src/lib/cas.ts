/** Čas a sváteční režim webu. Obojí připraví skript v hlavičce Layout.astro ještě před vykreslením stránky. */
export type Faze = '' | 'odpocet' | 'noc' | 'rano';

declare global {
  interface Window {
    /** Pražský čas „RRRR-MM-DDTHH:MM:SS.mmm“; s ?cas=… nebo ?silvestr=… v adrese zkušební. */
    casWebu(): string;
    /** Znovu určí režim podle času. Vrací true, když se změnil. */
    nastavRezim(): boolean;
  }
}

export const casWebu = () => window.casWebu();
export const fazeWebu = () => (document.documentElement.dataset.faze ?? '') as Faze;
/** Rok, který se slaví: 31. 12. ten příští, 1. 1. už letošní. */
export const novyRok = () => { const c = casWebu(); return Number(c.slice(0, 4)) + (c.slice(5, 7) === '12' ? 1 : 0); };
