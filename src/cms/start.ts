// Spuštění správy webu. Skript běží před Decap CMS (oba jsou odložené a drží pořadí ze stránky),
// proto stihne vypnout jeho samospuštění: nejdřív se zaregistruje vlastní pole a náhledy, pak se CMS spustí.
const okno = window as any;
okno.CMS_MANUAL_INIT = true;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await Promise.all([import('./poloha'), import('./misto'), import('./fotky'), import('./nahled'), import('./nasazeni').catch(console.error)]);
    okno.CMS.init();
    import('./uloziste').catch(console.error); // stejně jako nasazeni jen doplněk, bez kterého správa webu funguje dál
  } catch (e) {
    console.error(e);
    document.body.textContent = 'Správu webu se nepodařilo načíst. Zkontrolujte připojení a obnovte stránku.';
  }
});
