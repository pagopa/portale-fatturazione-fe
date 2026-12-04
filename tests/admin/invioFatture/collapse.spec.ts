// spec: specs/invioFatture.md (sezione 6 + bug 13 e 14)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)
// Debounce dei filtri collapse (2000 ms): page.clock.install() + page.clock.fastForward()

import { test, expect } from "../../fixtures";
import {
  FATTURE_DA, FATTURE_INV, MSG, RIGA_DA, RIGA_INV, TIP_DA, TIP_ELAB, TIP_INV, dettaglioKey, makeFattura, makeFatture,
  locators, mockAll, openPage, openRow, pick,
} from "../../utils/invioFattureMock/invioFattureMock";

const KEY_INV = dettaglioKey(2026, 10, TIP_INV, "INVIATE");
const DEBOUNCE = 2500;

test.describe("Collapse delle righe e caricamento dettaglio", () => {
  test("Apertura riga: caricamento dettaglio", async ({ page }) => {
    const state = await mockAll(page, { delay: { dettaglio: 500 } });
    const l = await openPage(page);

    // 1. Cliccare 'expand row' sulla riga INVIATE
    await l.expand(TIP_INV).click();
    // expect: Durante il caricamento spinner sul checkbox principale e 'Caricamento...' nel collapse
    await expect(l.mainRow(TIP_INV).getByRole("progressbar")).toBeVisible();
    await expect(l.caricamento).toBeVisible();
    await expect(l.caricamento).toBeHidden();
    // expect: POST /dettaglio con il body atteso
    expect(state.requests.dettaglio).toEqual([
      { annoRiferimento: 2026, meseRiferimento: 10, tipologiaFattura: TIP_INV, statoInvio: "INVIATE", page: 1, pageSize: 500 },
    ]);
    // expect: blocco 'Dettaglio Fatture' con le intestazioni
    await expect(page.getByText("Dettaglio Fatture")).toBeVisible();
    for (const h of ["Progressivo", "T. Fattura", "Stato Invio", "Ragione Sociale", "Importo", "FK ID Doc.", "D. Fat.", "D. Ultima Gen.", "File JSON", "Date Invio"]) {
      await expect(l.detailTable.getByRole("columnheader", { name: h, exact: true })).toBeVisible();
    }
    // expect: Chip stato dettaglio: 'Inviata' (numeroInvii 1) e 'Re-Inviata' (numeroInvii > 1)
    await expect(l.detailRow("Comune di Torino").getByText("Inviata", { exact: true })).toBeVisible();
    await expect(l.detailRow("Roma Capitale").getByText("Re-Inviata", { exact: true })).toBeVisible();

    // 2. Richiudere la riga
    await l.expand(TIP_INV).click();
    // expect: Il collapse si chiude (unmountOnExit)
    await expect(l.detailTable).toHaveCount(0);

    // Chip per DA_INVIARE e IN_ELABORAZIONE
    await openRow(l, TIP_DA);
    await expect(l.detailTable.getByText("Da inviare", { exact: true })).toHaveCount(3);
    await l.expand(TIP_DA).click();
    await expect(l.detailTable).toHaveCount(0);
    await openRow(l, TIP_ELAB);
    await expect(l.detailTable.getByText("Elaborazione", { exact: true })).toBeVisible();
  });

  test("Dettaglio multipagina (pageSize 500)", async ({ page }) => {
    // 1. Mock dettaglio con count 1200 (3 pagine: 500, 500, 200) e aprire la riga
    const state = await mockAll(page, {
      delay: { dettaglio: 150 },
      dettagli: { [KEY_INV]: makeFatture(RIGA_INV, 1200) },
    });
    const l = await openPage(page);
    await l.expand(TIP_INV).click();

    // expect: Chiamate sequenziali page 1, 2, 3
    await expect.poll(() => state.requests.dettaglio.map((b) => b.page)).toEqual([1, 2, 3]);
    // expect: Totale righe nel collapse = 1200
    await expect(l.collapseLabel).toHaveText(/^1[–-]10 of 1200$/);
  });

  test("Cache dei dettagli gia' caricati", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire la riga, chiuderla e riaprirla
    await openRow(l, TIP_INV);
    await l.expand(TIP_INV).click();
    await expect(l.detailTable).toHaveCount(0);
    await l.expand(TIP_INV).click();
    // expect: Nessuna nuova chiamata /dettaglio alla riapertura
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    expect(state.requests.dettaglio).toHaveLength(1);
    // expect: I filtri del collapse ripartono vuoti e la lista e' quella completa
    await expect(l.ragioneSociale).toHaveValue("");
    await expect(l.progressivo).toHaveValue("");
    await expect(l.detailRow("Roma Capitale")).toBeVisible();

    // 2. Aprire la stessa riga dopo un 'Filtra'
    await l.filtra.click();
    await expect(l.detailTable).toHaveCount(0);
    await openRow(l, TIP_INV);
    // expect: La cache viene azzerata: nuova chiamata /dettaglio
    expect(state.requests.dettaglio).toHaveLength(2);
  });

  test("Filtro Ragione Sociale (debounce 2000 ms, min 3 caratteri)", async ({ page }) => {
    await page.clock.install();
    const state = await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Digitare 'ro' e avanzare di 2500 ms
    await l.ragioneSociale.fill("ro");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Nessun filtro applicato (minimo 3 caratteri)
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toBeVisible();

    // 2. Digitare 'roma' e avanzare di 2500 ms
    await l.ragioneSociale.fill("roma");
    // expect: Il loader di collapse e' visibile durante il debounce
    await expect(l.caricamento).toBeVisible();
    await page.clock.fastForward(DEBOUNCE);
    // expect: solo le fatture con ragioneSociale che contiene 'roma' (case-insensitive)
    await expect(l.detailRow("Roma Capitale")).toBeVisible();
    await expect(l.detailRow("Comune di Torino")).toHaveCount(0);
    // expect: Nessuna chiamata di rete aggiuntiva
    expect(state.requests.dettaglio).toHaveLength(1);

    // 3. Svuotare il campo e avanzare di 2500 ms
    await l.ragioneSociale.fill("");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Tornano tutte le fatture
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toBeVisible();
  });

  test("Bug 14 - Filtro testuale con 1-2 caratteri ripristina la lista", async ({ page }) => {
    // BUG 14 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    await page.clock.install();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 4. Applicare 'rom' (3 caratteri), poi ridurre a 'ro'
    await l.ragioneSociale.fill("rom");
    await page.clock.fastForward(DEBOUNCE);
    await expect(l.detailRow("Comune di Torino")).toHaveCount(0);
    await l.ragioneSociale.fill("ro");
    await page.clock.fastForward(DEBOUNCE);

    // expect: ripristino della lista completa (attuale: resta filtrata per 'rom')
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toBeVisible();
  });

  test("Filtro Progressivo", async ({ page }) => {
    await page.clock.install();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_DA);

    // 1. Digitare '123' nel campo Progressivo e attendere il debounce
    await l.progressivo.fill("123");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Sono mostrate le fatture il cui progressivo contiene '123'
    await expect(l.detailRow("Comune di Roma")).toBeVisible();
    await expect(l.detailRow("Comune di Milano")).toHaveCount(0);
    await expect(l.detailRow("Comune di Napoli")).toHaveCount(0);

    // 2. Digitare 12 (2 caratteri) partendo dalla lista completa
    await l.progressivo.fill("");
    await page.clock.fastForward(DEBOUNCE);
    await expect(l.detailRow("Comune di Napoli")).toBeVisible();
    await l.progressivo.fill("12");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Nessun filtro applicato
    await expect(l.detailRow("Comune di Roma")).toBeVisible();
    await expect(l.detailRow("Comune di Milano")).toBeVisible();
    await expect(l.detailRow("Comune di Napoli")).toBeVisible();
  });

  test("Filtro Data Fattura", async ({ page }) => {
    await page.clock.install();
    await mockAll(page, {
      dettagli: {
        [KEY_INV]: [...FATTURE_INV, makeFattura(2003, RIGA_INV, { progressivo: 2003, ragioneSociale: "Senza Data", dataFattura: null })],
      },
    });
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Selezionare una data nel filtro Data Fattura
    await l.dataFatturaFiltro.fill("15/10/2026");
    await page.clock.fastForward(DEBOUNCE);

    // expect: solo le fatture con quella data
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toHaveCount(0);
    // expect: Fatture senza dataFattura escluse
    await expect(l.detailRow("Senza Data")).toHaveCount(0);
  });

  test("Filtro Tipologia Invio (Tutte / Inviate / Re-inviate)", async ({ page }) => {
    await page.clock.install();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Nella riga INVIATE selezionare 'Inviate'
    await pick(page, l.tipologiaInvioCollapse, "Inviate");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Solo fatture con numeroInvii < 2
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toHaveCount(0);

    // 2. Selezionare 'Re-inviate'
    await pick(page, l.tipologiaInvioCollapse, "Re-inviate");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Solo fatture con numeroInvii > 1
    await expect(l.detailRow("Roma Capitale")).toBeVisible();
    await expect(l.detailRow("Comune di Torino")).toHaveCount(0);

    // 3. Selezionare 'Tutte'
    await pick(page, l.tipologiaInvioCollapse, "Tutte");
    await page.clock.fastForward(DEBOUNCE);
    // expect: Tutte le fatture
    await expect(l.detailRow("Comune di Torino")).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toBeVisible();
    // 4 combobox filtri principali + rows per page (grid) + Tipologia Invio e rows per page del collapse
    await expect(page.getByRole("combobox")).toHaveCount(7);

    // 4. Aprire la riga DA_INVIARE
    await openRow(l, TIP_DA);
    // expect: Il filtro Tipologia Invio del collapse DA_INVIARE e' nascosto (un combobox in meno per quel collapse)
    await expect(page.getByRole("combobox")).toHaveCount(8);
  });

  test("Filtri combinati e nessun risultato", async ({ page }) => {
    await page.clock.install();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Combinare Ragione Sociale + 'Inviate' (numeroInvii < 2) con valori incompatibili
    await l.ragioneSociale.fill("roma");
    await pick(page, l.tipologiaInvioCollapse, "Inviate");
    await page.clock.fastForward(DEBOUNCE);

    // expect: Messaggio 'Nessuna fattura disponibile' nel collapse
    await expect(l.empty).toBeVisible();
    await expect(l.detailRow("Roma Capitale")).toHaveCount(0);
    // expect: Il paginatore del collapse mostra 0
    await expect(l.collapseLabel).toHaveText(/^0[–-]0 of 0$/);
  });

  test("Filtri disabilitati durante il caricamento del dettaglio", async ({ page }) => {
    await mockAll(page, { delay: { dettaglio: 1200 } });
    const l = await openPage(page);

    // 1. Ritardare la risposta /dettaglio e aprire la riga
    await l.expand(TIP_INV).click();

    // expect: filtri e 'Generazione Json' disabilitati finche' il caricamento non termina
    await expect(l.caricamento).toBeVisible();
    await expect(l.ragioneSociale).toBeDisabled();
    await expect(l.progressivo).toBeDisabled();
    await expect(l.dataFatturaFiltro).toBeDisabled();
    await expect(l.tipologiaInvioCollapse).toBeDisabled();
    await expect(l.genera).toBeDisabled();
    await expect(l.caricamento).toBeHidden();
    await expect(l.ragioneSociale).toBeEnabled();
    await expect(l.progressivo).toBeEnabled();
  });

  test("Reset dei collapse al click su Filtra", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire due righe e cliccare 'Filtra'
    await openRow(l, TIP_DA);
    await openRow(l, TIP_INV);
    await expect(page.getByRole("table", { name: "purchases" })).toHaveCount(2);
    await l.filtra.click();

    // expect: Tutte le righe collapse sono chiuse
    await expect(page.getByRole("table", { name: "purchases" })).toHaveCount(0);
    await expect(page.getByText("Dettaglio Fatture")).toHaveCount(0);
  });

  test("Errore sul caricamento del dettaglio", async ({ page }) => {
    // 1. Mockare /dettaglio con 500 e aprire la riga
    const s1 = await mockAll(page, { status: { dettaglio: 500 } });
    const l = await openPage(page);
    await l.expand(TIP_INV).click();
    // expect: Alert 'Dettaglio momentaneamente non disponibile'
    await expect(page.getByText(MSG.dettaglio)).toBeVisible();
    // expect: Loader di collapse rimosso, spinner sul checkbox rimosso, tabella dettaglio vuota
    await expect(l.caricamento).toBeHidden();
    await expect(l.mainRow(TIP_INV).getByRole("progressbar")).toHaveCount(0);
    await expect(l.detailTable.getByRole("row").filter({ has: page.getByRole("checkbox") })).toHaveCount(0);
    expect(s1.requests.dettaglio).toHaveLength(1);
  });

  test("Errore 401 / di rete sul dettaglio", async ({ page }) => {
    // 2. Mockare /dettaglio con 401
    await mockAll(page, { status: { dettaglio: 401 } });
    const l = await openPage(page);
    await l.expand(TIP_INV).click();
    // expect: manageError (alert di autenticazione)
    await expect(page.getByText(MSG.e401)).toBeVisible();

    // errore di rete
    const page2 = await page.context().newPage();
    await mockAll(page2, { abort: new Set(["dettaglio"]) });
    const l2 = await openPage(page2);
    await l2.expand(TIP_INV).click();
    // expect: manageError (Network Error)
    await expect(page2.getByText(MSG.network)).toBeVisible();
  });

  test("Dettaglio parziale se una pagina successiva fallisce", async ({ page }) => {
    // 3. Mockare page 1 ok e page 2 con 500 (count 1200)
    const state = await mockAll(page, {
      dettagli: { [KEY_INV]: makeFatture(RIGA_INV, 1200) },
      dettaglioStatusByPage: { 2: 500 },
    });
    const l = await openPage(page);
    await l.expand(TIP_INV).click();

    // expect: Resta visibile il dettaglio parziale (500 righe), alert 'Dettaglio momentaneamente non disponibile'
    await expect(page.getByText(MSG.dettaglio)).toBeVisible();
    await expect(l.collapseLabel).toHaveText(/^1[–-]10 of 500$/);
    const chiamate = state.requests.dettaglio.length;

    // expect: la riga non e' marcata come completa: una nuova apertura rifa' la chiamata
    await l.expand(TIP_INV).click();
    await expect(l.detailTable).toHaveCount(0);
    await l.expand(TIP_INV).click();
    await expect.poll(() => state.requests.dettaglio.length).toBeGreaterThan(chiamate);
  });

  test("Bug 13 - Loader di collapse per riga (non condiviso)", async ({ page }) => {
    // BUG 13 (risolto) - vedi specs/invioFatture.md "Possibili bug"
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire la riga A (caricata) e poi la riga B con risposta ritardata
    await openRow(l, TIP_DA);
    await expect(page.getByText("Comune di Roma", { exact: true })).toBeVisible();
    state.delay.dettaglio = 1500;
    await l.expand(TIP_INV).click();
    await expect(l.mainRow(TIP_INV).getByRole("progressbar")).toBeVisible();

    // expect: A resta visibile mentre B carica (attuale: anche A mostra 'Caricamento...')
    await expect(page.getByText("Comune di Roma", { exact: true })).toBeVisible();
  });

  test("Copia nome file JSON e pulsante Date Invio", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockAll(page, {
      dettagli: {
        [KEY_INV]: [
          ...FATTURE_INV,
          makeFattura(2003, RIGA_INV, { progressivo: 2003, ragioneSociale: "Senza File Null", nomeFile: null }),
          makeFattura(2004, RIGA_INV, { progressivo: 2004, ragioneSociale: "Senza File Vuoto", nomeFile: "" }),
        ],
      },
    });
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Cliccare l'icona 'File JSON' di una fattura con nomeFile
    await l.detailRow("Comune di Torino").getByRole("button", { name: "FATTURE_2026_10_a.json" }).click();
    // expect: Snackbar 'Nome del file copiato!' e nome nella clipboard
    await expect(page.getByText("Nome del file copiato!")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("FATTURE_2026_10_a.json");

    // 2. Verificare fatture con nomeFile null o ''
    // expect: Icona disabilitata
    await expect(l.detailRow("Senza File Null").getByRole("button").first()).toBeDisabled();
    await expect(l.detailRow("Senza File Vuoto").getByRole("button").first()).toBeDisabled();

    // 3. Verificare il pulsante 'Date di invio'
    // expect: abilitato con storicoInvii, disabilitato se vuoto
    await expect(l.storicoButton("Comune di Torino")).toBeEnabled();
    await expect(l.storicoButton("Senza File Null")).toBeDisabled();
    // expect: disabilitato se statoInvio e' DA_INVIARE
    await l.expand(TIP_INV).click();
    await expect(l.detailTable).toHaveCount(0);
    await openRow(l, TIP_DA);
    await expect(l.storicoButton("Comune di Roma")).toBeDisabled();
  });
});
