// spec: specs/invioFatture.md (sezione 4)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  RIGA_DA, TIP_DA, dettaglioKey, makeFattura, makeRighe, locators, mockAll, openPage, openRow, pick,
} from "../../utils/invioFattureMock/invioFattureMock";

test.describe("Paginazione", () => {
  test("Paginazione con 25 righe", async ({ page }) => {
    // 1. Mockare la lista con 25 righe e aprire la pagina
    const state = await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);
    const righe = page.getByRole("row").filter({ has: page.getByRole("button", { name: "expand row" }) });

    // expect: 10 righe, label '1-10 of 25', 'Go to previous page' disabilitato
    await expect(righe).toHaveCount(10);
    await expect(l.paginationLabel).toHaveText(/^1[–-]10 of 25$/);
    await expect(l.prev).toBeDisabled();

    // 2. Cliccare 'Go to next page' due volte
    const calls = state.requests.lista.length;
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await expect(righe).toHaveCount(10);
    await l.next.click();
    // expect: pagina 3: 5 righe, label '21-25 of 25', 'Go to next page' disabilitato
    await expect(l.paginationLabel).toHaveText(/^21[–-]25 of 25$/);
    await expect(righe).toHaveCount(5);
    await expect(l.next).toBeDisabled();
    // expect: nessuna ulteriore chiamata di rete al cambio pagina
    expect(state.requests.lista).toHaveLength(calls);
  });

  test("Cambio righe per pagina", async ({ page }) => {
    await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);

    // 1. Andare a pagina 2 e cambiare 'Rows per page'
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await l.rowsPerPage.click();
    await page.getByRole("option", { name: "25", exact: true }).click();

    // expect: Si torna a pagina 1 con il nuovo numero di righe e label coerente
    await expect(l.paginationLabel).toHaveText(/^1[–-]25 of 25$/);
  });

  test("Filtra e Annulla riportano a pagina 1", async ({ page }) => {
    await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);

    // 1. Andare a pagina 2, cliccare 'Filtra'
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await l.filtra.click();
    // expect: Label '1-10 of N'
    await expect(l.paginationLabel).toHaveText(/^1[–-]10 of 25$/);

    // 2. Andare a pagina 2, cliccare 'Annulla filtri' (dopo aver modificato un filtro)
    await pick(page, l.stato, "Da inviare");
    await l.filtra.click();
    await expect(l.paginationLabel).toHaveText(/^1[–-]10 of 25$/);
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await l.annulla.click();
    // expect: Label '1-10 of N'
    await expect(l.paginationLabel).toHaveText(/^1[–-]10 of 25$/);
  });

  test("Cambio filtro azzera paginazione", async ({ page }) => {
    await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);

    // 1. Andare a pagina 2 e cambiare un filtro senza Filtra
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await pick(page, l.stato, "Da inviare");

    // expect: Grid vuota, label '0-0 of 0'
    await expect(l.empty).toBeVisible();
    await expect(l.paginationLabel).toHaveText(/^0[–-]0 of 0$/);
  });

  test("Paginazione del dettaglio (collapse) indipendente", async ({ page }) => {
    await page.clock.install();
    const fatture = Array.from({ length: 25 }, (_, k) =>
      makeFattura(k + 1, RIGA_DA, { ragioneSociale: k < 2 ? `Alfa ${k + 1}` : `Beta ${k + 1}`, progressivo: 5000 + k }),
    );
    await mockAll(page, {
      dettagli: { [dettaglioKey(2026, 11, TIP_DA, "DA_INVIARE")]: fatture },
    });
    const l = await openPage(page);

    // 1. Espandere una riga con 25 fatture e usare la paginazione del collapse
    await openRow(l, TIP_DA);
    // expect: 10 righe per pagina del dettaglio
    await expect(l.collapseLabel).toHaveText(/^1[–-]10 of 25$/);
    await expect(l.detailTable.getByRole("row").filter({ has: page.getByRole("checkbox") })).toHaveCount(10);
    await l.collapseNext.click();
    // expect: navigazione indipendente dalla paginazione della grid principale
    await expect(l.collapseLabel).toHaveText(/^11[–-]20 of 25$/);
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);
    // expect: Cambio righe per pagina del collapse non modifica la pagina principale
    await l.collapseRowsPerPage.click();
    await page.getByRole("option", { name: "25", exact: true }).click();
    await expect(l.collapseLabel).toHaveText(/^1[–-]25 of 25$/);
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);

    // 2. Con pagina 3 del collapse applicare un filtro che riduce i risultati a 2
    await l.collapseRowsPerPage.click();
    await page.getByRole("option", { name: "10", exact: true }).click();
    await l.collapseNext.click();
    await l.collapseNext.click();
    await expect(l.collapseLabel).toHaveText(/^21[–-]25 of 25$/);
    await l.ragioneSociale.fill("alfa");
    await page.clock.fastForward(2500);
    // expect: Il collapse torna alla pagina 1
    await expect(l.collapseLabel).toHaveText(/^1[–-]2 of 2$/);
  });
});
