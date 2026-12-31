// Spuštění správy webu. Skript běží před Decap CMS (oba jsou odložené a drží pořadí ze stránky),
// proto stihne vypnout jeho samospuštění: nejdřív se zaregistruje vlastní pole a náhledy, pak se CMS spustí.
const okno = window as any;
okno.CMS_MANUAL_INIT = true;

// Decap se při otevření položky, která má v prohlížeči nepublikované změny, ptá oknem window.confirm.
// Popisky tlačítek (OK, Zrušit) určuje prohlížeč, proto text vysvětluje, co každé z nich udělá.
const NEULOZENE_ZMENY = `Máte tu neuložené změny z minula.

V tomto prohlížeči jste něco rozepsali, ale nepublikovali. Na webu to není. Pozor, změny mohou být starší než verze na webu.

OK = VRÁTIT SE K NIM
Změny se načtou do formuláře. Na webu se nic nezmění, dokud nedáte Publikovat.

ZRUŠIT = ZAHODIT JE
Změny se natrvalo smažou a zůstane to, co je na webu.`;

function upravitCestinu(CMS: any) {
  const cs = CMS.getLocale('cs');
  CMS.registerLocale('cs', { ...cs, editor: { ...cs.editor, editor: { ...cs.editor.editor, confirmLoadBackup: NEULOZENE_ZMENY } } });
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await Promise.all([import('./poloha'), import('./misto'), import('./fotky'), import('./nahled'), import('./nahled-webu'), import('./nasazeni').catch(console.error)]);
    try { upravitCestinu(okno.CMS); } catch (e) { console.error(e); } // při chybě zůstane původní text
    okno.CMS.init();
    import('./uloziste').catch(console.error); // stejně jako nasazeni jen doplněk, bez kterého správa webu funguje dál
  } catch (e) {
    console.error(e);
    document.body.textContent = 'Správu webu se nepodařilo načíst. Zkontrolujte připojení a obnovte stránku.';
  }
});
