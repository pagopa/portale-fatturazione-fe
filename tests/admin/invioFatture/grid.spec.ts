// spec: specs/invioFatture.md (sezione 3)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  MSG, TIP_DA, TIP_ELAB, TIP_INV, makeRiga, locators, mockAll, openPage,
} from "../../utils/invioFattureMock/invioFattureMock";

const VUOTA = /^0[–-]0 of 0$/;

test.describe("Grid", () => {
  test("Struttura colonne e formattazione", async ({ page }) => {
    await mockAll(page);

    // 1. Aprire la pagina con il dataset base
    const l = await openPage(page);

    // expect: Intestazioni
    for (const h of ["Tipologia Fattura", "Stato Invio", "Numero Fatture", "Anno Riferimento", "Mese Riferimento", "Importo"]) {
      await expect(page.getByRole("columnheader", { name: new RegExp(h) }).first()).toBeVisible();
    }
    // expect: checkbox ed espansione presenti per ogni riga
    await expect(l.mainCheck(TIP_DA)).toBeVisible();
    await expect(l.expand(TIP_DA)).toBeVisible();
    // expect: Importo in formato euro italiano, mese mostrato con nome
    await expect(l.mainRow(TIP_DA)).toContainText("Novembre");
    await expect(l.mainRow(TIP_DA)).toContainText(/1\.500,50\s€/);
    await expect(l.mainRow(TIP_INV)).toContainText("Ottobre");
    await expect(l.mainRow(TIP_INV)).toContainText(/2\.000,00\s€/);
    await expect(l.mainRow(TIP_ELAB)).toContainText("Settembre");
    // expect: Chip stato con tooltip
    await expect(l.mainRow(TIP_DA).getByText("Da inviare", { exact: true })).toBeVisible();
    await expect(l.mainRow(TIP_ELAB).getByText("Elaborazione", { exact: true })).toBeVisible();
    await expect(l.mainRow(TIP_INV).getByText("Inviate", { exact: true })).toBeVisible();
    await expect(l.mainRow(TIP_DA).getByRole("cell", { name: "Da inviare" })).toBeVisible();
    await expect(l.mainRow(TIP_ELAB).getByRole("cell", { name: "La fatture sono in elaborazione" })).toBeVisible();
    await expect(l.mainRow(TIP_INV).getByRole("cell", { name: "La fattura sono state inviate" })).toBeVisible();
  });

  test("Grid vuota", async ({ page }) => {
    // 1. Mockare la lista con []
    await mockAll(page, { righe: [] });
    const l = await openPage(page);

    // expect: Riga 'Nessuna fattura disponibile', paginatore '0-0 of 0', Download disabilitati
    await expect(l.empty).toBeVisible();
    await expect(l.paginationLabel).toHaveText(VUOTA);
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();
  });

  test("Errore 500 sulla lista", async ({ page }) => {
    // 1. Mockare POST lista con 500
    const state = await mockAll(page, { status: { lista: 500 } });
    const l = await openPage(page);

    // expect: Grid vuota, pagina 0, modale Loading chiuso, errore mostrato da manageError
    await expect(page.getByText(MSG.e500)).toBeVisible();
    await expect(l.loading).toBeHidden();
    await expect(l.empty).toBeVisible();
    await expect(l.paginationLabel).toHaveText(VUOTA);

    // 2. Ripristinare il mock e cliccare 'Filtra'
    delete state.status.lista;
    await l.filtra.click();
    // expect: La grid si ripopola
    await expect(l.mainRow(TIP_DA)).toBeVisible();
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);
  });

  test("Errore 401 sulla lista", async ({ page }) => {
    // 1. Mockare POST lista con 401
    await mockAll(page, { status: { lista: 401 } });
    await page.goto("/send/inviofatture");

    // expect: Alert 'Utente non autenticato...' e redirect
    await expect(page.getByText(MSG.e401)).toBeVisible();
    await expect(page).toHaveURL(/\/azureLogin/, { timeout: 10000 });
  });

  test("Importo e campi nulli", async ({ page }) => {
    // 1. Mockare righe con importoTotale 0, null e negativo
    await mockAll(page, {
      righe: [
        makeRiga("AAA ZERO", 2026, 11, "DA_INVIARE", 1, 0),
        makeRiga("BBB NULL", 2026, 11, "DA_INVIARE", 1, null),
        makeRiga("CCC NEG", 2026, 11, "DA_INVIARE", 1, -50),
      ],
    });
    const l = await openPage(page);

    // expect: Nessun crash, formato coerente
    await expect(l.mainRow("AAA ZERO")).toContainText("--");
    await expect(l.mainRow("BBB NULL")).toContainText("--");
    await expect(l.mainRow("CCC NEG")).toContainText(/-50,00\s€/);
    await expect(l.paginationLabel).toHaveText(/^1[–-]3 of 3$/);
  });
});
