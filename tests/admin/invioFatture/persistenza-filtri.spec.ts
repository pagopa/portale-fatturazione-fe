// spec: specs/invioFatture.md (sezione 5 + bug 10)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import type { Page } from "@playwright/test";
import { test, expect } from "../../fixtures";
import {
  TIP_INV, makeRighe, locators, mockAll, openPage, pick, savedFilters,
} from "../../utils/invioFattureMock/invioFattureMock";

// scrive 'filters' in localStorage una sola volta (non ad ogni reload)
async function seedFilters(page: Page, value: string) {
  await page.addInitScript((raw) => {
    if (location.origin !== "http://localhost:3000" || sessionStorage.getItem("seed-filters")) return;
    localStorage.setItem("filters", raw);
    sessionStorage.setItem("seed-filters", "1");
  }, value);
}

test.describe("Persistenza filtri", () => {
  test("Salvataggio dei filtri al click su Filtra", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Impostare anno, mese, tipologia, stato e cliccare 'Filtra'
    await pick(page, l.mese, "OTTOBRE");
    await pick(page, l.tipologia, TIP_INV);
    await page.keyboard.press("Escape");
    await pick(page, l.stato, "Inviate");
    await l.filtra.click();

    // expect: localStorage 'filters' contiene pathPage, body, valueSelectMonths, valueMulitselectTipologie, page 0, rows
    await expect.poll(() => savedFilters(page)).toMatchObject({
      pathPage: "/send/inviofatture",
      body: { anno: 2026, mesi: [10], tipologieFattura: [TIP_INV], statoInvio: "INVIATE" },
      valueSelectMonths: [{ mese: 10, descrizione: "OTTOBRE" }],
      valueMulitselectTipologie: [TIP_INV],
      page: 0,
      rows: 10,
    });
  });

  test("Ripristino dopo reload (filtri, pagina, righe)", async ({ page }) => {
    const state = await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);

    // 1. Con 25 righe: Filtra, andare a pagina 2 e ricaricare la pagina
    await pick(page, l.stato, "Da inviare");
    await l.filtra.click();
    await expect(l.paginationLabel).toHaveText(/^1[–-]10 of 25$/);
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await expect.poll(() => savedFilters(page)).toMatchObject({ page: 1 });
    await page.reload();
    await expect(l.title).toBeVisible();

    // expect: Chiamate mesi (anno salvato), tipologie ({anno, mesi}) e lista con il body salvato
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    expect(Number(state.requests.mesi.at(-1)?.anno)).toBe(2026);
    expect(state.requests.tipologie.at(-1)).toEqual({ anno: 2026, mesi: [] });
    expect(state.requests.lista.at(-1)).toEqual({ anno: 2026, mesi: [], tipologieFattura: [], statoInvio: "DA_INVIARE" });
    // expect: stato invio salvato non sovrascritto da 'TUTTE'
    await expect(l.anno).toHaveText("2026");
    await expect(l.stato).toHaveText("Da inviare");
    // expect: 'Annulla filtri' visibile se i filtri salvati sono non di default
    await expect(l.annulla).toBeVisible();

    // 2. Cambiare 'Rows per page' (es. 25) e ricaricare
    await l.rowsPerPage.click();
    await page.getByRole("option", { name: "25", exact: true }).click();
    await expect(l.paginationLabel).toHaveText(/^1[–-]25 of 25$/);
    await page.reload();
    // expect: Righe per pagina = 25, pagina 0
    await expect(l.paginationLabel).toHaveText(/^1[–-]25 of 25$/);
  });

  test("Annulla filtri pulisce la persistenza", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Applicare filtri, cliccare 'Annulla filtri' e ricaricare
    await pick(page, l.stato, "Inviate");
    await l.filtra.click();
    await expect.poll(() => savedFilters(page)).not.toBeNull();
    await l.annulla.click();
    await expect.poll(() => savedFilters(page)).toBeNull();
    await page.reload();

    // expect: localStorage 'filters' assente, filtri di default e prima pagina
    await expect(l.title).toBeVisible();
    expect(await savedFilters(page)).toBeNull();
    await expect(l.anno).toHaveText("2026");
    await expect(l.stato).toHaveText("Tutte");
    await expect(l.annulla).toHaveCount(0);
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);
  });

  test("Filtri di un'altra pagina non vengono riutilizzati", async ({ page }) => {
    await mockAll(page);
    // 1. Impostare in localStorage 'filters' con pathPage diverso e aprire la pagina
    await seedFilters(page, JSON.stringify({
      pathPage: "/send/fatturazione",
      body: { anno: 2025, mesi: [], tipologieFattura: [], statoInvio: "INVIATE" },
    }));
    const l = await openPage(page);

    // expect: La chiave 'filters' viene rimossa, pagina con filtri di default
    expect(await savedFilters(page)).toBeNull();
    await expect(l.anno).toHaveText("2026");
    await expect(l.stato).toHaveText("Tutte");
    await expect(l.annulla).toHaveCount(0);
  });

  test("Bug 10 - Paginazione prima di aver mai cliccato Filtra", async ({ page }) => {
    // BUG 10 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    await mockAll(page, { righe: makeRighe(25) });
    const l = await openPage(page);

    // 1. Primo accesso (senza filtri salvati), andare a pagina 2 e ricaricare
    await l.next.click();
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
    await page.reload();
    await expect(l.title).toBeVisible();

    // expect: la pagina viene mantenuta come dopo un 'Filtra' (attuale: si torna a pagina 1)
    await expect(l.paginationLabel).toHaveText(/^11[–-]20 of 25$/);
  });

  test("Filtri salvati non piu' validi (anno non presente in /anni)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const state = await mockAll(page);
    // 1. Impostare 'filters' con anno non presente in /anni e aprire la pagina
    await seedFilters(page, JSON.stringify({
      pathPage: "/send/inviofatture",
      body: { anno: 1999, mesi: [], tipologieFattura: [], statoInvio: "TUTTE" },
      valueSelectMonths: [],
      valueMulitselectTipologie: [],
      page: 0,
      rows: 10,
    }));
    const l = await openPage(page);

    // expect: Nessun crash della pagina
    await expect(l.filtra).toBeVisible();
    expect(errors).toEqual([]);
    expect(state.requests.lista.at(-1)).toMatchObject({ anno: 1999 });
  });
});
