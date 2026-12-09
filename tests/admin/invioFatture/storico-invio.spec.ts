// spec: specs/invioFatture.md (sezione 11 + bug 3)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  FATTURE_INV, RIGA_INV, TIP_DA, TIP_INV, dettaglioKey, makeFattura, mockAll, openPage, openRow,
} from "../../utils/invioFattureMock/invioFattureMock";

const KEY_INV = dettaglioKey(2026, 10, TIP_INV, "INVIATE");

test.describe("Storico Invio (dialog)", () => {
  test("Apertura dialog con storico valorizzato", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Aprire la riga INVIATE e cliccare 'Date di invio' di una fattura con storicoInvii
    await l.storicoButton("Roma Capitale").click();

    // expect: Dialog 'Storico Invio' aperto
    await expect(l.storicoDialog).toBeVisible();
    // expect: Per ogni voce: testo (nota), data it-IT, 'Azione :' con chip e 'Data Fattura :' con chip
    await expect(l.storicoDialog.getByText("Primo invio a SAP")).toBeVisible();
    await expect(l.storicoDialog.getByText("Reinvio per correzione")).toBeVisible();
    await expect(l.storicoDialog.getByText(new Date("2026-10-21T09:00:00").toLocaleString("it-IT"))).toBeVisible();
    await expect(l.storicoDialog.getByText(/Azione :/)).toHaveCount(2);
    await expect(l.storicoDialog.getByText("INVIATA", { exact: true })).toBeVisible();
    await expect(l.storicoDialog.getByText("RE_INVIATA", { exact: true })).toBeVisible();
    await expect(l.storicoDialog.getByText(/Data Fattura :/)).toHaveCount(2);
    await expect(l.storicoDialog.getByText("2026-10-20", { exact: true })).toBeVisible();
    // expect: Le voci sono separate da Divider (un separatore tra due voci)
    await expect(l.storicoDialog.getByRole("separator")).toHaveCount(1);

    // 2. Chiudere il dialog
    await page.keyboard.press("Escape");
    // expect: Dialog chiuso
    await expect(l.storicoDialog).toBeHidden();
  });

  test("Storico vuoto", async ({ page }) => {
    await mockAll(page, {
      dettagli: { [KEY_INV]: [...FATTURE_INV, makeFattura(2003, RIGA_INV, { progressivo: 2003, ragioneSociale: "Senza Storico", storicoInvii: [] })] },
    });
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 2. Verificare lo stato del pulsante
    // expect: Disabilitato quando storicoInvii.length === 0
    await expect(l.storicoButton("Senza Storico")).toBeDisabled();
    // expect: Disabilitato per statoInvio DA_INVIARE
    await l.expand(TIP_INV).click();
    await expect(l.detailTable).toHaveCount(0);
    await openRow(l, TIP_DA);
    await expect(l.storicoButton("Comune di Roma")).toBeDisabled();
    // Il testo 'Nessuna nota disponibile.' non e' raggiungibile dalla UI con il pulsante disabilitato
  });

  test("Riapertura con dati di fattura diversa", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Aprire lo storico di una fattura, chiudere, aprire quello di un'altra
    await l.storicoButton("Roma Capitale").click();
    await expect(l.storicoDialog.getByText("Primo invio a SAP")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(l.storicoDialog).toBeHidden();
    await l.storicoButton("Comune di Torino").click();

    // expect: Il dialog mostra solo le voci della seconda fattura
    await expect(l.storicoDialog.getByText("Invio iniziale a SAP")).toBeVisible();
    await expect(l.storicoDialog.getByText("Primo invio a SAP")).toHaveCount(0);
    await expect(l.storicoDialog.getByText("Reinvio per correzione")).toHaveCount(0);
  });

  test("Bug 3 - Colore chip per azione RE_INVIATA", async ({ page }) => {
    // BUG 3 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);
    await l.storicoButton("Roma Capitale").click();
    const inviata = l.storicoDialog.getByText("INVIATA", { exact: true });
    const reinviata = l.storicoDialog.getByText("RE_INVIATA", { exact: true });
    await expect(reinviata).toBeVisible();

    // lo sfondo e' sul Chip (genitore della label)
    const sfondo = (label: typeof inviata) => label.evaluate((el) => getComputedStyle(el.parentElement as HTMLElement).backgroundColor);

    // expect: INVIATA: sfondo #B5E2B4
    expect(await sfondo(inviata)).toBe("rgb(181, 226, 180)");
    // expect: RE_INVIATA: atteso #B5E2B4 (attuale '##B5E2B4' non valido, nessun colore)
    expect(await sfondo(reinviata)).toBe("rgb(181, 226, 180)");
  });
});
