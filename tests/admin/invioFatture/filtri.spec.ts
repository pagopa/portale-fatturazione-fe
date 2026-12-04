// spec: specs/invioFatture.md (sezione 2 + bug 1 e 11)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  MSG, TIP_DA, TIP_ELAB, TIP_INV, locators, mockAll, openPage, pick, savedFilters,
} from "../../utils/invioFattureMock/invioFattureMock";

const VUOTA = /^0[–-]0 of 0$/;

test.describe("Filtri", () => {
  test("Presenza e valori di default dei filtri", async ({ page }) => {
    const state = await mockAll(page);

    // 1. Aprire la pagina e osservare i filtri
    const l = await openPage(page);

    // expect: Esistono i controlli con label Anno, Mese, Tipologia Fattura, Tipologia Invio
    await expect(l.anno).toBeVisible();
    await expect(l.mese).toBeVisible();
    await expect(l.tipologia).toBeVisible();
    await expect(l.stato).toBeVisible();
    // expect: Anno = primo valore di /anni; Tipologia Invio = TUTTE
    await expect(l.anno).toHaveText("2026");
    await expect(l.stato).toHaveText("Tutte");
    // expect: Opzioni Anno = risposta di /anni
    await l.anno.click();
    await expect(page.getByRole("option")).toHaveText(["2026", "2025"]);
    await page.keyboard.press("Escape");
    // expect: opzioni Tipologia Invio = risposta di /stati
    await l.stato.click();
    await expect(page.getByRole("option")).toHaveText(["Tutte", "Da inviare", "In elaborazione", "Inviate"]);
    await page.keyboard.press("Escape");

    // 2. Verificare la prima chiamata di lista
    // expect: POST lista con anno = primo anno e mesi [] e tipologieFattura []
    expect(state.requests.lista).toHaveLength(1);
    expect(state.requests.lista[0]).toMatchObject({ anno: 2026, mesi: [], tipologieFattura: [] });
  });

  test("Opzioni Mese in ordine inverso e maiuscolo", async ({ page }) => {
    await mockAll(page, { mesi: { 2026: [1, 2, 3] } });
    const l = await openPage(page);

    // 1. Mock mesi [1,2,3] e aprire il select Mese
    await l.mese.click();

    // expect: Opzioni nell'ordine MARZO, FEBBRAIO, GENNAIO
    await expect(page.getByRole("option")).toHaveText(["MARZO", "FEBBRAIO", "GENNAIO"]);
  });

  test("Cambio Anno: ricarica mesi/tipologie e svuota la grid", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);
    await expect(l.mainRow(TIP_DA)).toBeVisible();

    // 1. Selezionare un altro anno (es. 2025)
    await pick(page, l.anno, "2025");

    // expect: POST /mesi con {anno:2025}
    await expect.poll(() => state.requests.mesi.at(-1)?.anno).toBe("2025");
    // expect: POST /tipologie ricevuta (il parametro anno e' verificato nel test del bug 1)
    await expect.poll(() => state.requests.tipologie.length).toBeGreaterThan(1);
    // expect: Grid svuotata, paginatore '0-0 of 0', 'Download' disabilitati
    await expect(l.empty).toBeVisible();
    await expect(l.paginationLabel).toHaveText(VUOTA);
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();
    // expect: 'Annulla filtri' compare se anno != primo anno
    await expect(l.annulla).toBeVisible();
  });

  test("Bug 1 - Cambio Anno: /tipologie chiamata con l'anno appena selezionato", async ({ page }) => {
    // BUG 1 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    const state = await mockAll(page);
    const l = await openPage(page);

    // 2. Verificare il parametro della chiamata /tipologie
    await pick(page, l.anno, "2025");
    await expect.poll(() => state.requests.mesi.at(-1)?.anno).toBe("2025");
    await expect.poll(() => state.requests.tipologie.length).toBeGreaterThan(1);

    // expect: anno = NUOVO anno (2025); attuale: anno precedente (2026)
    expect(Number(state.requests.tipologie.at(-1)?.anno)).toBe(2025);
  });

  test("Cambio Mese: ricarica tipologie e azzera Tipologia Fattura", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // Tipologia valorizzata prima del cambio mese
    await pick(page, l.tipologia, TIP_DA);
    await page.keyboard.press("Escape");

    // 1. Selezionare due mesi nel multiselect Mese
    await pick(page, l.mese, "NOVEMBRE", "OTTOBRE");

    // expect: Due chip (il campo e' ancora a fuoco: limitTags mostra tutti i tag)
    await expect(page.getByRole("button", { name: "NOVEMBRE", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "OTTOBRE", exact: true })).toBeVisible();
    // expect: POST /tipologie con {anno, mesi:[m1,m2]} (numeri)
    await expect.poll(() => state.requests.tipologie.at(-1)?.mesi).toEqual([11, 10]);
    // expect: Grid svuotata
    await expect(l.empty).toBeVisible();
    // expect: Tipologia Fattura svuotata
    await l.filtra.click();
    await expect.poll(() => state.requests.lista.at(-1)).toMatchObject({ mesi: [11, 10], tipologieFattura: [] });

    // 2. Rimuovere un chip mese
    await l.mese.focus();
    await page.getByRole("button", { name: "OTTOBRE", exact: true }).press("Delete");
    // expect: Tipologie ricaricate con i mesi rimasti
    await expect.poll(() => state.requests.tipologie.at(-1)?.mesi).toEqual([11]);
  });

  test("Multiselezione Tipologia Fattura", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare due tipologie
    await pick(page, l.tipologia, TIP_DA, TIP_INV);

    // expect: Due chip
    await expect(page.getByRole("button", { name: TIP_DA, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: TIP_INV, exact: true })).toBeVisible();
    // expect: Grid svuotata, 'Annulla filtri' visibile
    await expect(l.empty).toBeVisible();
    await expect(l.annulla).toBeVisible();
    // expect: body.tipologieFattura con le due stringhe
    await l.filtra.click();
    await expect.poll(() => state.requests.lista.at(-1)?.tipologieFattura).toEqual([TIP_DA, TIP_INV]);
  });

  test("Cambio Tipologia Invio", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare 'DA_INVIARE' (descrizione 'Da inviare') in Tipologia Invio
    await pick(page, l.stato, "Da inviare");
    // expect: Grid svuotata, 'Annulla filtri' visibile
    await expect(l.empty).toBeVisible();
    await expect(l.annulla).toBeVisible();

    // 2. Cliccare 'Filtra'
    await l.filtra.click();
    // expect: POST lista con statoInvio 'DA_INVIARE', solo righe DA_INVIARE
    await expect.poll(() => state.requests.lista.at(-1)?.statoInvio).toBe("DA_INVIARE");
    await expect(l.mainRow(TIP_DA)).toBeVisible();
    await expect(l.mainRow(TIP_INV)).toHaveCount(0);
    await expect(l.mainRow(TIP_ELAB)).toHaveCount(0);
  });

  test("Filtra con filtri combinati", async ({ page }) => {
    const state = await mockAll(page, { delay: { lista: 400 } });
    const l = await openPage(page);

    // 1. Impostare Anno, due Mesi, una Tipologia e uno Stato e cliccare 'Filtra'
    await pick(page, l.mese, "OTTOBRE", "NOVEMBRE");
    await pick(page, l.tipologia, TIP_INV);
    await page.keyboard.press("Escape");
    await pick(page, l.stato, "Inviate");
    await l.filtra.click();

    // expect: Modale Loading durante la chiamata
    await expect(l.loading).toBeVisible();
    await expect(l.loading).toBeHidden();
    // expect: Body POST lista
    expect(state.requests.lista.at(-1)).toEqual({ anno: 2026, mesi: [10, 11], tipologieFattura: [TIP_INV], statoInvio: "INVIATE" });
    // expect: Grid con le righe del mock, paginatore corretto
    await expect(l.mainRow(TIP_INV)).toBeVisible();
    await expect(l.paginationLabel).toHaveText(/^1[–-]1 of 1$/);
  });

  test("Annulla filtri: visibilita' e reset", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Con filtri a default verificare 'Annulla filtri'
    await expect(l.annulla).toHaveCount(0);

    // 2. Modificare un filtro alla volta e poi riportarlo al default
    await pick(page, l.stato, "Da inviare");
    await expect(l.annulla).toBeVisible();
    await pick(page, l.stato, "Tutte");
    await expect(l.annulla).toHaveCount(0);

    await pick(page, l.mese, "OTTOBRE");
    await expect(l.annulla).toBeVisible();
    await l.mese.focus();
    await page.getByRole("button", { name: "OTTOBRE", exact: true }).press("Delete");
    await expect(l.annulla).toHaveCount(0);

    await pick(page, l.tipologia, TIP_DA);
    await page.keyboard.press("Escape");
    await expect(l.annulla).toBeVisible();
    await l.tipologia.focus();
    await page.getByRole("button", { name: TIP_DA, exact: true }).press("Delete");
    await expect(l.annulla).toHaveCount(0);

    await pick(page, l.anno, "2025");
    await expect(l.annulla).toBeVisible();
    await pick(page, l.anno, "2026");
    await expect(l.annulla).toHaveCount(0);

    // 3. Con filtri modificati e applicati cliccare 'Annulla filtri'
    await pick(page, l.anno, "2025");
    await l.filtra.click();
    await expect.poll(() => state.requests.lista.at(-1)?.anno).toBe(2025);
    await expect.poll(() => savedFilters(page)).not.toBeNull();
    await l.annulla.click();

    // expect: Anno = primo anno, Tipologia Invio = TUTTE
    await expect(l.anno).toHaveText("2026");
    await expect(l.stato).toHaveText("Tutte");
    // expect: POST lista con {anno:primo, mesi:[], tipologieFattura:[], statoInvio:'TUTTE'}
    await expect.poll(() => state.requests.lista.at(-1)).toEqual({ anno: 2026, mesi: [], tipologieFattura: [], statoInvio: "TUTTE" });
    // expect: localStorage 'filters' rimosso, pagina 0, 'Annulla filtri' scompare
    expect(await savedFilters(page)).toBeNull();
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);
    await expect(l.annulla).toHaveCount(0);
  });

  test("Filtra senza modifiche", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Cliccare 'Filtra' con i filtri a default
    await l.filtra.click();

    // expect: Nuova POST lista, grid ricaricata, nessun errore in console
    await expect.poll(() => state.requests.lista.length).toBe(2);
    await expect(l.mainRow(TIP_DA)).toBeVisible();
    expect(errors).toEqual([]);
    // expect: localStorage 'filters' contiene pathPage '/send/inviofatture'
    expect(await savedFilters(page)).toMatchObject({ pathPage: "/send/inviofatture" });
  });

  test("Errori API sui filtri", async ({ page }) => {
    // 1. Mockare /mesi con 500
    const s1 = await mockAll(page, { status: { mesi: 500 } });
    const l = await openPage(page);
    // expect: Select Mese vuoto, errore gestito da manageError, pagina utilizzabile
    await expect(page.getByText(MSG.e500)).toBeVisible();
    await l.mese.click();
    await expect(page.getByRole("option")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(l.filtra).toBeEnabled();
    expect(s1.requests.mesi).toHaveLength(1);

    // 2. Mockare /tipologie con 500
    const page2 = await page.context().newPage();
    await mockAll(page2, { status: { tipologie: 500 } });
    const l2 = await openPage(page2);
    // expect: Tipologie vuote, nessun alert (catch silenzioso), pagina utilizzabile
    await l2.tipologia.click();
    await expect(page2.getByRole("option")).toHaveCount(0);
    await expect(page2.getByText(MSG.e500)).toHaveCount(0);
    await expect(l2.filtra).toBeEnabled();

    // 3. Mockare /stati con 500
    const page3 = await page.context().newPage();
    const s3 = await mockAll(page3, { status: { stati: 500 } });
    const l3 = await openPage(page3);
    // expect: Tipologia Invio senza opzioni, nessun crash; stato 'TUTTE' non impostato (il setBody e' nel try)
    await l3.stato.click();
    await expect(page3.getByRole("option")).toHaveCount(0);
    await page3.keyboard.press("Escape");
    await l3.filtra.click();
    await expect.poll(() => s3.requests.lista.at(-1)?.statoInvio).toBe("");
  });

  test("Bug 11 - Prima chiamata di lista con statoInvio 'TUTTE'", async ({ page }) => {
    // BUG 11 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    const state = await mockAll(page);
    await openPage(page);

    // expect: la prima POST ha lo stesso body delle successive (statoInvio 'TUTTE'); attuale: ''
    expect(state.requests.lista[0].statoInvio).toBe("TUTTE");
  });
});
