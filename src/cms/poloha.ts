// Fotky a videa se na GitHub ukládají bez údaje o místě pořízení, ať je člen nahraje jakkoli
// (jednotlivě u aktuality, akce nebo alba, v Médiích i tlačítkem „Nahrát víc fotek najednou“).
// Decap ukládá soubory dvěma cestami – hned (persistMedia), nebo až s celým záznamem (persistEntry) – a obě vedou přes backend.
import { bezMetadat } from '../lib/metadata.mjs';

declare const CMS: any;

async function vycistit(soubor: any) {
  const puvodni = soubor?.fileObj;
  if (!(puvodni instanceof Blob)) return; // soubor, který už na GitHubu je
  const nazev = (puvodni as File).name ?? String(soubor.path).split('/').pop();
  let data: Uint8Array<ArrayBuffer>;
  try {
    data = bezMetadat(new Uint8Array(await puvodni.arrayBuffer())) as Uint8Array<ArrayBuffer>;
  } catch (e) {
    throw new Error(`${nazev}: ${e instanceof Error ? e.message : e}`);
  }
  // Decap čte obsah z adresy url, údaje o souboru z fileObj.
  soubor.fileObj = new File([data], nazev, { type: puvodni.type });
  soubor.url = URL.createObjectURL(soubor.fileObj);
}

const backend = CMS.getBackend('git-gateway');
const puvodniInit = backend.init;
backend.init = (...parametry: any[]) => {
  const b = puvodniInit(...parametry);
  const { persistMedia, persistEntry } = b;
  b.persistMedia = async (soubor: any, ...dalsi: any[]) => {
    await vycistit(soubor);
    return persistMedia.call(b, soubor, ...dalsi);
  };
  b.persistEntry = async (zaznam: any, ...dalsi: any[]) => {
    for (const soubor of zaznam.assets ?? []) await vycistit(soubor);
    return persistEntry.call(b, zaznam, ...dalsi);
  };
  return b;
};
