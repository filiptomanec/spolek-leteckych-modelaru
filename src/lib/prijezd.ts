/** Popis cesty z CMS (Prijezd.astro a náhled ve správě webu). Body v „konec“ má každá trasa na konci. */
export interface Cesta { trasy: { title: string; body: string[] }[]; konec?: string[] }

export function trasy({ trasy, konec = [] }: Cesta) {
  return trasy.map((t) => ({ title: t.title, steps: [...t.body, ...konec].filter((b) => b.trim()) }));
}
