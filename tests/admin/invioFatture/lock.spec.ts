// spec: specs/invioFatture.md (sezione 8 + bug 15)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)
// Polling del lock (60 s): page.clock.install() + page.clock.fastForward()

import { test, expect } from "../../fixtures";
import {
  MSG, RIGA_DA, TIP_DA, TIP_ELAB, TIP_INV, makeRiga, locators, mockAll, openPage, openRow, pick,
} from "../../utils/invioFattureMock/invioFattureMock";

const POLL = 60_000;

test.describe("Lock di generazione JSON", () => {
  test("Lock attivo al caricamento", async ({ page }) => {
    await mockAll(page, { lock: true });

    // 1. Mockare GET /lock con {batchId:'abc'} e aprire la pagina
    const l = await openPage(page);

    // expect: Banner role=status al posto del contatore
    await expect(l.lockBanner).toHaveText(MSG.lock);
    await expect(l.counter).toHaveCount(0);
    // expect: Tutti i checkbox principali e del collapse disabilitati
    await expect(l.mainCheck(TIP_DA)).toBeDisabled();
    await expect(l.mainCheck(TIP_INV)).toBeDisabled();
    await expect(l.mainCheck(TIP_ELAB)).toBeDisabled();
    await openRow(l, TIP_DA);
    await expect(l.detailCheck("Comune di Roma")).toBeDisabled();
    // expect: Download disabilitati
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();
    // expect: 'Generazione Json' del collapse disabilitato
    await expect(l.genera).toBeDisabled();
  });

  test("Lock inattivo: nessun banner", async ({ page }) => {
    await mockAll(page, { lock: false });

    // 1. Mockare GET /lock con {} (senza batchId)
    const l = await openPage(page);

    // expect: Nessun banner, controlli abilitati
    await expect(l.lockBanner).toHaveCount(0);
    await expect(l.mainCheck(TIP_DA)).toBeEnabled();
    await expect(l.dlRisultati).toBeEnabled();
    await expect(l.dlReinviate).toBeEnabled();
  });

  test("Polling ogni 60 secondi e rilascio del lock", async ({ page }) => {
    await page.clock.install();
    const state = await mockAll(page, { lock: true });

    // 1. Installare page.clock, mock /lock attivo e aprire la pagina
    const l = await openPage(page);
    // expect: Una chiamata /lock al caricamento
    await expect(l.lockBanner).toBeVisible();
    expect(state.requests.lock).toBe(1);

    // 2. Avanzare il clock di 60 s
    await page.clock.fastForward(POLL);
    // expect: Seconda chiamata /lock
    await expect.poll(() => state.requests.lock).toBe(2);

    // 3. Cambiare il mock in {} e avanzare di altri 60 s
    state.lock = false;
    state.righe = [...state.righe, makeRiga("NUOVA TIPOLOGIA", 2026, 11, "DA_INVIARE", 1, 50)];
    const listeBefore = state.requests.lista.length;
    await page.clock.fastForward(POLL);
    // expect: Banner scompare, controlli riabilitati
    await expect(l.lockBanner).toHaveCount(0);
    await expect(l.mainCheck(TIP_DA)).toBeEnabled();
    // expect: Viene richiamata la POST lista e la grid si aggiorna con i dati del mock aggiornato
    await expect.poll(() => state.requests.lista.length).toBeGreaterThan(listeBefore);
    await expect(l.mainRow("NUOVA TIPOLOGIA")).toBeVisible();

    // 4. Navigare in un'altra pagina e avanzare il clock
    // (le API della pagina di destinazione non sono mockate: rispondono 404, non rilevanti)
    await page.getByRole("navigation").getByRole("button", { name: "Dati di fatturazione" }).first().click();
    await expect(page).not.toHaveURL(/inviofatture/);
    const lockCalls = state.requests.lock;
    await page.clock.fastForward(POLL);
    // expect: Nessuna ulteriore chiamata /lock (clearInterval all'unmount)
    expect(state.requests.lock).toBe(lockCalls);
  });

  test("Lock che si attiva con selezione presente", async ({ page }) => {
    await page.clock.install();
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare delle fatture, poi far rispondere /lock con batchId al polling successivo
    await l.mainCheck(TIP_DA).click();
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    state.lock = true;
    await page.clock.fastForward(POLL);

    // expect: La selezione viene svuotata (contatore sostituito dal banner), checkbox disabilitati
    await expect(l.lockBanner).toHaveText(MSG.lock);
    await expect(l.counter).toHaveCount(0);
    await expect(l.mainCheck(TIP_DA)).toBeDisabled();
    await expect(l.mainCheck(TIP_DA)).not.toBeChecked();
  });

  test("Errore non-401 sul lock => lock attivo", async ({ page }) => {
    // 1. Mockare /lock con 500
    await mockAll(page, { status: { lock: 500 } });
    const l = await openPage(page);

    // expect: Lock considerato attivo: banner visibile, controlli disabilitati, nessun alert di errore
    await expect(l.lockBanner).toHaveText(MSG.lock);
    await expect(l.mainCheck(TIP_DA)).toBeDisabled();
    await expect(l.dlRisultati).toBeDisabled();
    await expect(page.getByText(MSG.e500)).toHaveCount(0);

    // ... e con errore di rete
    const page2 = await page.context().newPage();
    await mockAll(page2, { abort: new Set(["lock"]) });
    const l2 = await openPage(page2);
    await expect(l2.lockBanner).toHaveText(MSG.lock);
    await expect(l2.mainCheck(TIP_DA)).toBeDisabled();
    await expect(page2.getByText(MSG.network)).toHaveCount(0);
  });

  test("401 sul lock", async ({ page }) => {
    // 1. Mockare /lock con 401
    await mockAll(page, { status: { lock: 401 } });
    const l = locators(page);
    await page.goto("/send/inviofatture");

    // expect: manageError mostra l'alert di non autenticato (il lock non e' considerato attivo)
    await expect(page.getByText(MSG.e401)).toBeVisible();
    await expect(l.lockBanner).toHaveCount(0);
  });

  test("Bug 15 - Rilascio lock ricarica con i filtri applicati", async ({ page }) => {
    // BUG 15 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    await page.clock.install();
    const state = await mockAll(page, { lock: true });
    const l = await openPage(page);
    await expect(l.lockBanner).toBeVisible();
    const applicati = state.requests.lista[0];

    // 1. Con lock attivo cambiare un filtro senza premere Filtra, poi rilasciare il lock
    await pick(page, l.stato, "Inviate");
    state.lock = false;
    const listeBefore = state.requests.lista.length;
    await page.clock.fastForward(POLL);
    await expect.poll(() => state.requests.lista.length).toBeGreaterThan(listeBefore);

    // expect: ricarica con i filtri applicati (attuale: statoInvio 'INVIATE' non confermato con 'Filtra')
    expect(state.requests.lista.at(-1)).toEqual(applicati);
  });
});
