import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/index.js' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'meteostanice', // neměnit: je součástí záložní adresy, kterou má stanice napevno v programu
    entrypoint,
    compatibilityDate: '2026-12-28',
    workersDev: true, // záložní adresa stanice, musí zůstat zapnutá i po přidání vlastní domény
    previewUrls: false,
    env: {
      DB: bindings.d1({ id: '4e4f260e-81e5-41c5-8f06-270cbfa35084', name: 'meteostanice' }),
      KLIC_LETISTE1: bindings.secret(),
    },
    observability: { enabled: true, traces: { enabled: true } },
  },
});
