// spec: specs/invioFatture.md (sezione 10)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect } from "../../fixtures";
import {
  MSG, TIP_INV, locators, mockAll, openPage, pick,
} from "../../utils/invioFattureMock/invioFattureMock";

test.describe("Download risultati", () => {
  test("Download Risultati", async ({ page }) => {
    const state = await mockAll(page, { delay: { download: 500 } });
    const l = await openPage(page);

    // 1. Con dati in grid cliccare 'Download Risultati'
    const download = page.waitForEvent("download");
    await l.dlRisultati.click();
    // expect: Modale 'Downloading...' visibile e poi chiuso
    await expect(l.downloading).toBeVisible();
    // expect: Evento download con filename 'Lista Invio a SAP.xlsx'
    expect((await download).suggestedFilename()).toBe("Lista Invio a SAP.xlsx");
    await expect(l.downloading).toBeHidden();
    // expect: POST /download con body {anno, mesi, tipologieFattura, statoInvio} correnti
    expect(state.requests.download).toEqual([{ anno: 2026, mesi: [], tipologieFattura: [], statoInvio: "TUTTE" }]);
  });

  test("Download Fatture Re-inviate", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Cliccare 'Download Fatture Re-inviate'
    const download = page.waitForEvent("download");
    await l.dlReinviate.click();

    // expect: Filename 'Lista Fatture Re-Inviate SAP.xlsx'
    expect((await download).suggestedFilename()).toBe("Lista Fatture Re-Inviate SAP.xlsx");
    // expect: POST /download/reinviate con lo stesso body
    expect(state.requests.downloadReinviate).toEqual([{ anno: 2026, mesi: [], tipologieFattura: [], statoInvio: "TUTTE" }]);
    expect(state.requests.download).toHaveLength(0);
  });

  test("Download usa i filtri impostati", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Impostare filtri, 'Filtra' e scaricare
    await pick(page, l.mese, "OTTOBRE");
    await pick(page, l.stato, "Inviate");
    await l.filtra.click();
    await expect(l.mainRow(TIP_INV)).toBeVisible();
    const download = page.waitForEvent("download");
    await l.dlRisultati.click();
    await download;
    // expect: Il body contiene i filtri applicati
    expect(state.requests.download[0]).toEqual({ anno: 2026, mesi: [10], tipologieFattura: [], statoInvio: "INVIATE" });

    // 2. Cambiare un filtro senza Filtra
    await pick(page, l.stato, "Tutte");
    // expect: Entrambi i download sono disabilitati perche' la grid e' stata svuotata
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();
  });

  test("Pulsanti disabilitati con lista vuota o lock", async ({ page }) => {
    // 1. Lista vuota
    await mockAll(page, { righe: [] });
    const l = await openPage(page);
    // expect: Entrambi i pulsanti disabilitati
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();

    // 2. Lock attivo con lista piena
    const page2 = await page.context().newPage();
    await mockAll(page2, { lock: true });
    const l2 = await openPage(page2);
    await expect(l2.mainRow(TIP_INV)).toBeVisible();
    // expect: Entrambi i pulsanti disabilitati
    await expect(l2.dlRisultati).toBeDisabled();
    await expect(l2.dlReinviate).toBeDisabled();
  });

  test("Errore di download", async ({ page }) => {
    // 1. Mockare /download con 500 (response.ok=false) e cliccare 'Download Risultati'
    const state = await mockAll(page, { status: { download: 500, downloadReinviate: 500 }, delay: { download: 300 } });
    const l = await openPage(page);
    let scaricati = 0;
    page.on("download", () => scaricati++);

    await l.dlRisultati.click();
    // expect: Modale 'Downloading...' chiuso, errore di download (apiError '404_DOWNLOAD')
    await expect(page.getByText(MSG.download)).toBeVisible();
    await expect(l.downloading).toBeHidden();
    // expect: Nessun file scaricato
    expect(scaricati).toBe(0);
    expect(state.requests.download).toHaveLength(1);

    // 2. Ripetere per /download/reinviate e con errore di rete (route.abort)
    await l.dlReinviate.click();
    await expect.poll(() => state.requests.downloadReinviate.length).toBe(1);
    await expect(l.downloading).toBeHidden();
    await expect(page.getByText(MSG.download)).toBeVisible();

    state.abort.add("download");
    await page.reload();
    await expect(l.title).toBeVisible();
    await l.dlRisultati.click();
    await expect.poll(() => state.requests.download.length).toBe(2);
    await expect(l.downloading).toBeHidden();
    await expect(page.getByText(MSG.download)).toBeVisible();
    expect(scaricati).toBe(0);
  });

  test("Doppio click ravvicinato", async ({ page }) => {
    const state = await mockAll(page, { delay: { download: 1000 } });
    const l = await openPage(page);

    // 1. Ritardare la risposta e cliccare due volte il pulsante
    await l.dlRisultati.click();
    await expect(l.downloading).toBeVisible();
    // il modale 'Downloading...' copre la pagina: il secondo click non raggiunge il pulsante
    await l.dlRisultati.click({ trial: true, timeout: 500 }).catch(() => undefined);
    await expect(l.downloading).toBeHidden();

    // expect: una sola richiesta
    expect(state.requests.download).toHaveLength(1);
  });
});
