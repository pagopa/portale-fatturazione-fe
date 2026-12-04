// spec: specs/invioFatture.md (sezione 7 + bug 2, 4, 9, 12)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  TIP_DA, TIP_ELAB, TIP_INV, compilaFattura, mockAll, openPage, openRow, pick, setDataFattura,
} from "../../utils/invioFattureMock/invioFattureMock";

const DEBOUNCE = 2500;
const NOTA = "nota di test valida";

test.describe("Selezione fatture", () => {
  test("Checkbox principale: apre il collapse, carica e seleziona tutto", async ({ page }) => {
    await mockAll(page, { delay: { dettaglio: 600 } });
    const l = await openPage(page);

    // 1. Cliccare il checkbox della riga DA_INVIARE senza aver aperto la riga
    await l.mainCheck(TIP_DA).click();
    // expect: spinner sul checkbox principale durante il caricamento
    await expect(l.mainRow(TIP_DA).getByRole("progressbar")).toBeVisible();
    await expect(l.mainRow(TIP_DA).getByRole("progressbar")).toBeHidden();
    // expect: checkbox principale e tutti i checkbox delle fatture spuntati
    await expect(l.mainCheck(TIP_DA)).toBeChecked();
    for (const r of ["Comune di Roma", "Comune di Milano", "Comune di Napoli"]) await expect(l.detailCheck(r)).toBeChecked();
    // expect: Contatore '3  Selezionate', 'Generazione Json' abilitato
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await expect(l.genera).toBeEnabled();

    // 2. Cliccare di nuovo il checkbox principale
    await l.mainCheck(TIP_DA).click();
    // expect: Tutte le selezioni rimosse, contatore scompare, 'Generazione Json' disabilitato
    await expect(l.mainCheck(TIP_DA)).not.toBeChecked();
    await expect(l.detailCheck("Comune di Roma")).not.toBeChecked();
    await expect(l.counter).toHaveCount(0);
    await expect(l.genera).toBeDisabled();
  });

  test("Checkbox principale con riga gia' caricata", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire la riga, attendere il caricamento e cliccare il checkbox principale
    await openRow(l, TIP_DA);
    await l.mainCheck(TIP_DA).click();

    // expect: Nessuna nuova chiamata /dettaglio, tutte le fatture selezionate
    expect(state.requests.dettaglio).toHaveLength(1);
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await expect(l.mainCheck(TIP_DA)).toBeChecked();
  });

  test("Selezione di una singola fattura", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Aprire la riga e spuntare una sola fattura
    await l.detailCheck("Comune di Torino").check();
    // expect: Contatore '1  Selezionate', checkbox principale NON spuntato, 'Generazione Json' abilitato
    await expect(l.counter).toHaveText(/^1\s+Selezionate$/);
    await expect(l.mainCheck(TIP_INV)).not.toBeChecked();
    await expect(l.genera).toBeEnabled();

    // 2. Spuntare tutte le fatture una per una
    await l.detailCheck("Roma Capitale").check();
    // expect: il checkbox principale diventa spuntato
    await expect(l.mainCheck(TIP_INV)).toBeChecked();
    await expect(l.counter).toHaveText(/^2\s+Selezionate$/);

    // 3. Togliere la spunta a una fattura
    await l.detailCheck("Roma Capitale").uncheck();
    // expect: il checkbox principale si deseleziona, contatore decrementato
    await expect(l.mainCheck(TIP_INV)).not.toBeChecked();
    await expect(l.counter).toHaveText(/^1\s+Selezionate$/);
  });

  test("Altre righe disabilitate quando c'e' una selezione", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_DA);
    await openRow(l, TIP_INV);
    const tabellaInv = page.getByRole("table", { name: "purchases" }).nth(1);
    const checkInv = tabellaInv.getByRole("row").filter({ hasText: "Comune di Torino" }).getByRole("checkbox");

    // 1. Selezionare una fattura nella riga DA_INVIARE
    await l.detailCheck("Comune di Roma").check();
    // expect: checkbox principali delle altre righe e checkbox del collapse di altre righe disabilitati
    await expect(l.mainCheck(TIP_INV)).toBeDisabled();
    await expect(l.mainCheck(TIP_ELAB)).toBeDisabled();
    await expect(checkInv).toBeDisabled();

    // 2. Deselezionare tutto
    await l.detailCheck("Comune di Roma").uncheck();
    // expect: Le altre righe tornano abilitate
    await expect(l.mainCheck(TIP_INV)).toBeEnabled();
    await expect(checkInv).toBeEnabled();
  });

  test("Riga IN_ELABORAZIONE non selezionabile", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Osservare il checkbox principale della riga IN_ELABORAZIONE
    // expect: Disabilitato
    await expect(l.mainCheck(TIP_ELAB)).toBeDisabled();

    // 2. Aprire la riga e osservare i checkbox del collapse
    await openRow(l, TIP_ELAB);
    // expect: Anch'essi disabilitati
    await expect(l.detailCheck("Comune di Bari")).toBeDisabled();
  });

  test("Checkbox disabilitati durante il caricamento", async ({ page }) => {
    await mockAll(page, { delay: { dettaglio: 1000 } });
    const l = await openPage(page);

    // 1. Ritardare /dettaglio e cliccare il checkbox principale
    await l.mainCheck(TIP_DA).click();
    // expect: il checkbox principale e' sostituito dallo spinner e non e' cliccabile
    await expect(l.mainRow(TIP_DA).getByRole("progressbar")).toBeVisible();
    await expect(l.mainCheck(TIP_DA)).toHaveCount(0);

    // Apertura col pulsante 'expand row': spinner presente solo sul checkbox principale
    await l.expand(TIP_INV).click();
    await expect(l.mainRow(TIP_INV).getByRole("progressbar")).toBeVisible();
    await expect(l.caricamento).toBeHidden();
    await expect(l.detailCheck("Comune di Torino")).toBeVisible();
  });

  test("Risposta scartata se si clicca un'altra riga durante il caricamento", async ({ page }) => {
    await mockAll(page, { delay: { dettaglio: 800 } });
    const l = await openPage(page);

    // 2. Cliccare il checkbox di un'altra riga mentre il caricamento precedente e' in corso
    await l.mainCheck(TIP_DA).click();
    await expect(l.mainRow(TIP_DA).getByRole("progressbar")).toBeVisible();
    await l.mainCheck(TIP_INV).click();

    // expect: La risposta della prima riga viene scartata: resta selezionata solo la seconda
    await expect(l.counter).toHaveText(/^2\s+Selezionate$/);
    await expect(l.mainCheck(TIP_INV)).toBeChecked();
    await expect(l.mainCheck(TIP_DA)).not.toBeChecked();
  });

  test("Selezione con filtri collapse attivi", async ({ page }) => {
    await page.clock.install();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_DA);

    // 1. Aprire la riga, applicare un filtro collapse e cliccare il checkbox principale
    await l.ragioneSociale.fill("roma");
    await page.clock.fastForward(DEBOUNCE);
    await expect(l.detailRow("Comune di Milano")).toHaveCount(0);
    await l.mainCheck(TIP_DA).click();
    // expect: TUTTE le fatture della riga (copia originale), contatore = totale riga
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);

    // 2. Con filtro attivo deselezionare una fattura visibile
    await l.detailCheck("Comune di Roma").uncheck();
    // expect: Il checkbox principale si deseleziona
    await expect(l.mainCheck(TIP_DA)).not.toBeChecked();
    await expect(l.counter).toHaveText(/^2\s+Selezionate$/);
  });

  test("Selezione azzerata al cambio filtro", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare fatture e cambiare un filtro
    await l.mainCheck(TIP_DA).click();
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await pick(page, l.stato, "Da inviare");

    // expect: Contatore sparisce, grid svuotata
    await expect(l.counter).toHaveCount(0);
    await expect(l.empty).toBeVisible();
  });

  test("Bug 12 - 'Filtra' azzera la selezione", async ({ page }) => {
    // BUG 12 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    await mockAll(page);
    const l = await openPage(page);

    // 2. Selezionare fatture e cliccare 'Filtra' senza cambiare filtri
    await l.mainCheck(TIP_DA).click();
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await l.filtra.click();
    await expect(l.mainRow(TIP_DA)).toBeVisible();

    // expect: selezione azzerata (attuale: il contatore resta)
    await expect(l.counter).toHaveCount(0);
  });

  test("Chip 'Re-Inviata' per fattura con numeroInvii 2", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Aprire la riga INVIATE e selezionare una fattura con numeroInvii 2
    await l.detailCheck("Roma Capitale").check();

    // expect: Selezionata, contatore '1  Selezionate', chip 'Re-Inviata'
    await expect(l.detailCheck("Roma Capitale")).toBeChecked();
    await expect(l.counter).toHaveText(/^1\s+Selezionate$/);
    await expect(l.detailRow("Roma Capitale").getByText("Re-Inviata", { exact: true })).toBeVisible();
  });

  test("Bug 2 - getFattureCompleteRiga ignora statoInvio nel fallback", async () => {
    // BUG 2 - vedi specs/invioFatture.md "Possibili bug"
    // Non verificabile via UI: il fallback (riga non ancora caricata) incide solo su righe con stessa
    // tipologia/anno/mese ma stato diverso e una selezione richiede sempre il caricamento della riga
    // (che valorizza originalFattureRef). Serve un test unitario su getFattureCompleteRiga.
    test.fixme(true, "Bug 2 non osservabile end-to-end: serve test unitario");
  });

  test("Bug 4 - Selezione singola e totale producono lo stesso body di /reinvia", async ({ page }) => {
    // BUG 4 (severita' bassa) - vedi specs/invioFatture.md "Possibili bug"
    // Oggi il flusso non rompe (nota ?? '' / numeroDocumentoStorno ?? ''): il test documenta l'equivalenza dei body
    // e non e' marcato test.fail() perche' passerebbe.
    const state = await mockAll(page);
    const l = await openPage(page);

    // Selezione totale col checkbox principale
    await l.mainCheck(TIP_INV).click();
    await expect(l.counter).toHaveText(/^2\s+Selezionate$/);
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await compilaFattura(l, 0);
    await compilaFattura(l, 1);
    await setDataFattura(l);
    await l.prosegui.click();
    await expect.poll(() => state.requests.reinvia.length).toBe(1);

    // Selezione singola, fattura per fattura
    await page.reload();
    await expect(l.title).toBeVisible();
    await openRow(l, TIP_INV);
    await l.detailCheck("Comune di Torino").check();
    await l.detailCheck("Roma Capitale").check();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await compilaFattura(l, 0);
    await compilaFattura(l, 1);
    await setDataFattura(l);
    await l.prosegui.click();
    await expect.poll(() => state.requests.reinvia.length).toBe(2);

    expect(state.requests.reinvia[1]).toEqual(state.requests.reinvia[0]);
  });

  test("Bug 9 - allSelected coerente dopo cambio filtro e selezione singola", async ({ page }) => {
    // BUG 9 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    const state = await mockAll(page);
    const l = await openPage(page);

    // Selezionare l'intera riga col principale, cambiare un filtro, premere Filtra
    await l.mainCheck(TIP_DA).click();
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await pick(page, l.stato, "Da inviare");
    await l.filtra.click();
    await expect(l.mainRow(TIP_DA)).toBeVisible();

    // Aprire una riga e selezionare una singola fattura, premere Genera
    await openRow(l, TIP_DA);
    await l.detailCheck("Comune di Roma").check();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    await expect.poll(() => state.requests.genera.length).toBe(1);

    // expect: allSelected false e idFatture [id] (attuale: allSelected true, idFatture [], idFattureEscluse con le altre)
    expect(state.requests.genera[0]).toMatchObject({ allSelected: false, idFatture: [1001], idFattureEscluse: [] });
  });
});
