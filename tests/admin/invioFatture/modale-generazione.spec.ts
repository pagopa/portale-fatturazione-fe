// spec: specs/invioFatture.md (sezione 9 + bug 5, 6, 7)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)
// Il bug 8 (nome della variabile showStornoNota) e' solo di manutenibilita': nessun test.

import { test, expect } from "../../fixtures";
import {
  MSG, RIGA_DA, RIGA_INV, RIGHE_BASE, TIP_DA, TIP_INV, compilaFattura, dettaglioKey, locators, makeFattura, makeFatture,
  mockAll, openModal, openPage, openRow, RIGA_ELAB, setDataFattura,
} from "../../utils/invioFattureMock/invioFattureMock";

const KEY_DA = dettaglioKey(2026, 11, TIP_DA, "DA_INVIARE");
const KEY_INV = dettaglioKey(2026, 10, TIP_INV, "INVIATE");
const NOTA = "nota di test valida";
const STORNO = "1234567890";
const DEBOUNCE = 2500;

const invalid = (loc: ReturnType<ReturnType<typeof locators>["notaFattura"]>) => expect(loc).toHaveAttribute("aria-invalid", "true");
const valid = (loc: ReturnType<ReturnType<typeof locators>["notaFattura"]>) => expect(loc).not.toHaveAttribute("aria-invalid", "true");

test.describe("Modale Generazione JSON", () => {
  test("Apertura modale con loading sul bottone", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare fatture e cliccare 'Generazione Json'
    await l.mainCheck(TIP_DA).click();
    await expect(l.genera).toBeEnabled();
    await l.genera.click();

    // expect: si apre la modale 'Fatture Selezionate' con contatore
    await expect(l.modalTitle).toBeVisible();
    await expect(l.modal.getByText("3", { exact: true })).toBeVisible();
    // expect: Colonne
    for (const h of ["Ragione Sociale", "Anno Riferimento", "Mese Riferimento", "Tipologia Fattura", "N. Invio"]) {
      await expect(l.modal.getByRole("columnheader", { name: h, exact: true })).toBeVisible();
    }
    // expect: Bottone 'Prosegui' presente
    await expect(l.prosegui).toBeVisible();

    // 2. Premere Escape
    await page.keyboard.press("Escape");
    // expect: La modale si chiude, selezione mantenuta
    await expect(l.modalTitle).toBeHidden();
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);

    // 3. Cliccare sul backdrop
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await l.modal.click({ position: { x: 5, y: 5 } });
    // expect: La modale NON si chiude (closeOnBackdropClick false)
    await expect(l.modalTitle).toBeVisible();
  });

  test("'Generazione Json' disabilitato senza selezione", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire una riga senza selezionare fatture
    await openRow(l, TIP_DA);
    // expect: 'Generazione Json' disabilitato
    await expect(l.genera).toBeDisabled();

    // 2. Con selezione appartenente a un'altra riga
    await openRow(l, TIP_INV);
    await l.detailCheck("Comune di Roma").check();
    await expect(page.getByRole("button", { name: "Generazione Json" }).nth(0)).toBeEnabled();
    // expect: 'Generazione Json' dell'altra riga disabilitato
    await expect(page.getByRole("button", { name: "Generazione Json" }).nth(1)).toBeDisabled();

    // Con lock attivo
    state.lock = true;
    const page2 = await page.context().newPage();
    await mockAll(page2, { lock: true });
    const l2 = await openPage(page2);
    await openRow(l2, TIP_DA);
    await expect(l2.genera).toBeDisabled();
  });

  test("DA_INVIARE: nota generale obbligatoria (>= 3 parole)", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare fatture DA_INVIARE e aprire la modale
    await openModal(l, TIP_DA);
    // expect: Visibile il campo nota e NON le colonne 'N. Doc. Di Storno' e 'Nota'
    await expect(l.notaGenerale).toBeVisible();
    await expect(l.modal.getByRole("columnheader", { name: "N. Doc. Di Storno" })).toHaveCount(0);
    await expect(l.modal.getByRole("columnheader", { name: "Nota", exact: true })).toHaveCount(0);
    // expect: 'Prosegui' disabilitato, il campo e' in errore (nota vuota)
    await expect(l.prosegui).toBeDisabled();
    await invalid(l.notaGenerale);

    // 2. Digitare 'due parole' (2 parole)
    await l.notaGenerale.fill("due parole");
    // expect: 'Prosegui' disabilitato (meno di 3 parole)
    await expect(l.prosegui).toBeDisabled();

    // 3. Digitare 'nota di test valida'
    await l.notaGenerale.fill(NOTA);
    // expect: 'Prosegui' abilitato
    await expect(l.prosegui).toBeEnabled();

    // 4. Digitare '1 2 3 4 5'
    await l.notaGenerale.fill("1 2 3 4 5");
    // expect: 'Prosegui' disabilitato (le cifre non contano come parole)
    await expect(l.prosegui).toBeDisabled();

    // 5. Digitare 'a b c' (3 parole ma meno di 10 caratteri)
    await l.notaGenerale.fill("a b c");
    // expect: 'Prosegui' disabilitato (minimo 10 caratteri)
    await expect(l.prosegui).toBeDisabled();

    // 6. Digitare '*** *** ***'
    await l.notaGenerale.fill("*** *** ***");
    // expect: Considerato valido (l'asterisco conta come parola)
    await expect(l.prosegui).toBeEnabled();
  });

  test("Bug 7 - Criterio errore nota coerente con la validazione del bottone", async ({ page }) => {
    // BUG 7 (risolto) - vedi specs/invioFatture.md "Possibili bug"
    // regola unica (isValidNotaInvioSap): almeno 3 parole, min 10 e max 500 caratteri
    await mockAll(page);
    const l = await openPage(page);
    await openModal(l, TIP_DA);

    // 3 parole ma meno di 10 caratteri: campo in errore e 'Prosegui' disabilitato
    await l.notaGenerale.fill("a b c");
    await expect(l.notaGenerale).toHaveAttribute("aria-invalid", "true");
    await expect(l.prosegui).toBeDisabled();

    // 10+ caratteri ma una sola parola: campo in errore e 'Prosegui' disabilitato
    await l.notaGenerale.fill("abcdefghijkl");
    await expect(l.notaGenerale).toHaveAttribute("aria-invalid", "true");
    await expect(l.prosegui).toBeDisabled();

    // oltre 500 caratteri: campo in errore e 'Prosegui' disabilitato
    await l.notaGenerale.fill(`nota troppo lunga ${"x".repeat(500)}`);
    await expect(l.notaGenerale).toHaveAttribute("aria-invalid", "true");
    await expect(l.prosegui).toBeDisabled();

    // 3 parole e 10-500 caratteri: campo valido e 'Prosegui' abilitato
    await l.notaGenerale.fill("nota di prova valida");
    await expect(l.notaGenerale).not.toHaveAttribute("aria-invalid", "true");
    await expect(l.prosegui).toBeEnabled();
  });

  test("Data Fattura non richiesta per fatture mai inviate", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Aprire la modale con sole fatture numeroInvii 0
    await openModal(l, TIP_DA);

    // expect: Il DatePicker 'Data Fattura' non e' presente
    await expect(l.dataFatturaModale).toHaveCount(0);
  });

  test("Re-invio: nota e numero doc. storno per ogni fattura", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare 2 fatture INVIATE e aprire la modale
    await openModal(l, TIP_INV);
    // expect: Colonne 'N. Doc. Di Storno' e 'Nota' visibili, nessuna nota generale
    await expect(l.modal.getByRole("columnheader", { name: "N. Doc. Di Storno" })).toBeVisible();
    await expect(l.modal.getByRole("columnheader", { name: "Nota", exact: true })).toBeVisible();
    await expect(l.notaGenerale).toHaveCount(0);
    // expect: 'Prosegui' disabilitato, campi vuoti in errore
    await expect(l.prosegui).toBeDisabled();
    await invalid(l.notaFattura(0));
    await invalid(l.stornoFattura(0));
    await invalid(l.notaFattura(1));
    await invalid(l.stornoFattura(1));

    // 2. Compilare nota valida e storno '123456789' (9 cifre) per la fattura 1
    await l.notaFattura(0).fill(NOTA);
    await l.stornoFattura(0).fill("123456789");
    // expect: Campo storno in errore, 'Prosegui' ancora disabilitato
    await invalid(l.stornoFattura(0));
    await expect(l.prosegui).toBeDisabled();

    // 3. Digitare storno '12345678901' (11 cifre) e 'ABC1234567'
    await l.stornoFattura(0).fill("12345678901");
    await invalid(l.stornoFattura(0));
    await expect(l.prosegui).toBeDisabled();
    await l.stornoFattura(0).fill("ABC1234567");
    await invalid(l.stornoFattura(0));
    await expect(l.prosegui).toBeDisabled();

    // 4. Digitare storno '1234567890' con spazi attorno
    await l.stornoFattura(0).fill(` ${STORNO} `);
    // expect: Valido (trim)
    await valid(l.stornoFattura(0));

    // 5. Nota con 2 parole
    await l.notaFattura(0).fill("due parole");
    // expect: Campo nota in errore, 'Prosegui' disabilitato
    await invalid(l.notaFattura(0));
    await expect(l.prosegui).toBeDisabled();

    // 6. Compilare correttamente solo la fattura 1
    await l.notaFattura(0).fill(NOTA);
    await setDataFattura(l);
    // expect: 'Prosegui' resta disabilitato finche' anche la fattura 2 e' valida
    await expect(l.prosegui).toBeDisabled();

    // 7. Compilare correttamente entrambe
    await compilaFattura(l, 1);
    // expect: 'Prosegui' abilitato
    await expect(l.prosegui).toBeEnabled();
  });

  test("Data Fattura obbligatoria se esiste almeno una fattura con numeroInvii > 0", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);

    // 1. Selezionare una fattura numeroInvii 1 e aprire la modale, compilare nota e storno validi
    await l.detailCheck("Comune di Torino").check();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await compilaFattura(l, 0);
    // expect: Il campo 'Data Fattura' (required) e' mostrato con stato errore, 'Prosegui' disabilitato
    await expect(l.dataFatturaModale).toBeVisible();
    await invalid(l.dataFatturaModale);
    await expect(l.prosegui).toBeDisabled();

    // 2. Digitare una data non valida (31/02/2026)
    await l.dataFatturaModale.fill("31/02/2026");
    // expect: 'Prosegui' resta disabilitato
    await expect(l.prosegui).toBeDisabled();

    // 3. Digitare una data valida 15/11/2026
    await setDataFattura(l, "15/11/2026");
    // expect: Campo non piu' in errore, 'Prosegui' abilitato
    await valid(l.dataFatturaModale);
    await expect(l.prosegui).toBeEnabled();

    // 4. Svuotare la data
    await l.dataFatturaModale.fill("");
    // expect: Torna errore e 'Prosegui' disabilitato
    await invalid(l.dataFatturaModale);
    await expect(l.prosegui).toBeDisabled();
  });

  test("Persistenza dei valori digitati nella modale", async ({ page }) => {
    await mockAll(page);
    const l = await openPage(page);
    await openRow(l, TIP_INV);
    await l.detailCheck("Comune di Torino").check();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();

    // 1. Compilare nota/storno, chiudere la modale e riaprirla (stessa selezione)
    await compilaFattura(l, 0);
    await page.keyboard.press("Escape");
    await expect(l.modalTitle).toBeHidden();
    await l.genera.click();
    // expect: I valori digitati sono conservati
    await expect(l.notaFattura(0)).toHaveValue(NOTA);
    await expect(l.stornoFattura(0)).toHaveValue(STORNO);

    // 2. Cambiare la selezione (aggiungere una fattura) e riaprire
    await page.keyboard.press("Escape");
    await expect(l.modalTitle).toBeHidden();
    await l.detailCheck("Roma Capitale").check();
    await l.genera.click();
    // expect: valori della fattura ancora selezionata conservati, la nuova e' vuota e in errore
    await expect(l.notaFattura(0)).toHaveValue(NOTA);
    await expect(l.notaFattura(1)).toHaveValue("");
    await invalid(l.notaFattura(1));
    await invalid(l.stornoFattura(1));
  });

  test("Invio DA_INVIARE: body della PUT /genera con selezione totale", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Spuntare il checkbox principale della riga DA_INVIARE, aprire la modale, nota valida, 'Prosegui'
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();

    // expect: PUT /genera con il body atteso
    await expect.poll(() => state.requests.genera.length).toBe(1);
    expect(state.requests.genera[0]).toEqual({
      anno: 2026, mese: 11, tipologiaFattura: TIP_DA, statoInvio: "DA_INVIARE",
      allSelected: true, idFatture: [], idFattureEscluse: [], nota: NOTA, numeroDocumentoStorno: "",
    });
    expect(state.requests.reinvia).toHaveLength(0);
  });

  test("Invio DA_INVIARE: selezione parziale / esclusioni", async ({ page }) => {
    const state = await mockAll(page);
    const l = await openPage(page);

    // 1. Selezionare solo 2 delle 3 fatture una a una e premere 'Prosegui'
    await openRow(l, TIP_DA);
    await l.detailCheck("Comune di Roma").check();
    await l.detailCheck("Comune di Milano").check();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    // expect: allSelected false, idFatture:[id1,id2], idFattureEscluse:[]
    await expect.poll(() => state.requests.genera.length).toBe(1);
    expect(state.requests.genera[0]).toMatchObject({ allSelected: false, idFatture: [1001, 1002], idFattureEscluse: [] });

    // 2. Selezionare tutto col principale e poi togliere una fattura, premere 'Prosegui'
    await page.reload();
    await expect(l.title).toBeVisible();
    await openRow(l, TIP_DA);
    await l.mainCheck(TIP_DA).click();
    await l.detailCheck("Comune di Napoli").uncheck();
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    // expect: allSelected true, idFatture:[], idFattureEscluse:[idTolta]
    await expect.poll(() => state.requests.genera.length).toBe(2);
    expect(state.requests.genera[1]).toMatchObject({ allSelected: true, idFatture: [], idFattureEscluse: [1003] });
  });

  test("Bug 5 - idFattureEscluse con filtro collapse che nasconde la fattura tolta", async ({ page }) => {
    // BUG 5 (risolto) - vedi specs/invioFatture.md "Possibili bug"
    await page.clock.install();
    const state = await mockAll(page);
    const l = await openPage(page);

    // 3. Selezionare tutto col principale, deselezionare X, applicare un filtro collapse che nasconde X, premere Genera
    await openRow(l, TIP_DA);
    await l.mainCheck(TIP_DA).click();
    await l.detailCheck("Comune di Napoli").uncheck();
    await l.ragioneSociale.fill("roma");
    await page.clock.fastForward(DEBOUNCE);
    await expect(l.detailRow("Comune di Napoli")).toHaveCount(0);
    await l.genera.click();
    await expect(l.modalTitle).toBeVisible();
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    await expect.poll(() => state.requests.genera.length).toBe(1);

    // expect: idFattureEscluse contiene comunque la fattura deselezionata (attuale: [])
    expect(state.requests.genera[0]).toMatchObject({ allSelected: true, idFattureEscluse: [1003] });
  });

  test("Re-invio: body della PUT /reinvia", async ({ page }) => {
    const state = await mockAll(page, {
      dettagli: {
        [KEY_INV]: [
          makeFattura(2001, RIGA_INV, { progressivo: 2001, ragioneSociale: "Comune di Torino", numeroInvii: 0 }),
          makeFattura(2002, RIGA_INV, { progressivo: 2002, ragioneSociale: "Roma Capitale", numeroInvii: 1 }),
        ],
      },
    });
    const l = await openPage(page);
    const fatture = (i: number) => ({ idFattura: 2001 + i, nota: NOTA, numeroDocumentoStorno: STORNO });

    // 1. Selezionare 2 fatture INVIATE (numeroInvii 0 e 1), compilare i campi, Data Fattura 15/11/2026 e 'Prosegui'
    await openModal(l, TIP_INV);
    await compilaFattura(l, 0);
    await compilaFattura(l, 1);
    await setDataFattura(l, "15/11/2026");
    await l.prosegui.click();
    // expect: PUT /reinvia con il body atteso, non viene chiamata /genera
    await expect.poll(() => state.requests.reinvia.length).toBe(1);
    expect(state.requests.reinvia[0]).toEqual({
      anno: 2026, mese: 10, tipologiaFattura: TIP_INV, dataFattura: "2026-11-15", fatture: [fatture(0), fatture(1)],
    });
    expect(state.requests.genera).toHaveLength(0);

    // 2. Ripetere con fatture tutte con numeroInvii 0
    state.dettagli[KEY_INV] = [
      makeFattura(2001, RIGA_INV, { progressivo: 2001, ragioneSociale: "Comune di Torino", numeroInvii: 0 }),
      makeFattura(2002, RIGA_INV, { progressivo: 2002, ragioneSociale: "Roma Capitale", numeroInvii: 0 }),
    ];
    await page.reload();
    await expect(l.title).toBeVisible();
    await openModal(l, TIP_INV);
    await compilaFattura(l, 0);
    await compilaFattura(l, 1);
    await l.prosegui.click();
    // expect: Body senza la chiave dataFattura
    await expect.poll(() => state.requests.reinvia.length).toBe(2);
    expect(state.requests.reinvia[1]).toEqual({ anno: 2026, mese: 10, tipologiaFattura: TIP_INV, fatture: [fatture(0), fatture(1)] });
    expect(state.requests.reinvia[1]).not.toHaveProperty("dataFattura");

    // 3. Verificare la data a cavallo del fuso (01/01/2026)
    state.dettagli[KEY_INV] = [makeFattura(2001, RIGA_INV, { progressivo: 2001, ragioneSociale: "Comune di Torino", numeroInvii: 1 })];
    await page.reload();
    await expect(l.title).toBeVisible();
    await openModal(l, TIP_INV);
    await compilaFattura(l, 0);
    await setDataFattura(l, "01/01/2026");
    await l.prosegui.click();
    // expect: dataFattura '2026-01-01' senza slittamento di giorno
    await expect.poll(() => state.requests.reinvia.length).toBe(3);
    expect(state.requests.reinvia[2].dataFattura).toBe("2026-01-01");
  });

  test("Successo: presa in carico e lock", async ({ page }) => {
    await page.clock.install();
    const state = await mockAll(page, { delay: { genera: 500 } });
    state.onGenera = () => {
      state.righe = [{ ...RIGA_DA, statoInvio: "IN_ELABORAZIONE", id: RIGA_DA.id.replace("DA_INVIARE", "IN_ELABORAZIONE") }];
      state.lock = true;
    };
    const l = await openPage(page);
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);
    const listeBefore = state.requests.lista.length;

    // 1. Premere 'Prosegui' con mock PUT 200 (dopo cambio mock lista e lock attivo)
    await l.prosegui.click();
    // expect: La modale si chiude, modale 'Loading...' durante l'operazione
    await expect(l.modalTitle).toBeHidden();
    await expect(l.loading).toBeVisible();
    await expect(l.loading).toBeHidden();
    // expect: Viene richiamata la POST lista (grid ricaricata, collapse chiusi)
    expect(state.requests.lista.length).toBeGreaterThan(listeBefore);
    await expect(l.detailTable).toHaveCount(0);
    // expect: Compare l'alert 'Operazione andata a buon fine'
    await expect(page.getByText(MSG.ok)).toBeVisible();
    // expect: lock locale: banner visibile, checkbox e download disabilitati, selezione azzerata
    await expect(l.lockBanner).toHaveText(MSG.lock);
    await expect(l.counter).toHaveCount(0);
    await expect(l.dlRisultati).toBeDisabled();
    await expect(l.dlReinviate).toBeDisabled();

    // Rilascio del lock (polling 60 s) e nuova selezione
    state.lock = false;
    state.righe = [RIGA_DA];
    await page.clock.fastForward(60_000);
    await expect(l.lockBanner).toHaveCount(0);
    await openModal(l, TIP_DA);
    // expect: Riaprendo la modale per una nuova selezione nota e data sono vuote
    await expect(l.notaGenerale).toHaveValue("");
  });

  test("Errore LOCK_ATTIVO", async ({ page }) => {
    const state = await mockAll(page, { status: { genera: 409 }, errorBody: { genera: { motivo: "LOCK_ATTIVO" } } });
    const l = await openPage(page);
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);

    // 1. Mockare PUT /genera con status 409 e body {motivo:'LOCK_ATTIVO'} e premere 'Prosegui'
    await l.prosegui.click();
    await expect.poll(() => state.requests.genera.length).toBe(1);

    // expect: Alert 'Non è possibile effettuare l'operazione. Un altro processo...'
    await expect(page.getByText(MSG.lockAttivo)).toBeVisible();
    // expect: La selezione e la nota restano (nessun reset)
    await expect(l.counter).toHaveText(/^3\s+Selezionate$/);
    await l.genera.click();
    await expect(l.notaGenerale).toHaveValue(NOTA);
  });

  test("Bug 6 - LOCK_ATTIVO attiva subito il lock", async ({ page }) => {
    // BUG 6 - vedi specs/invioFatture.md "Possibili bug"
    test.fail();
    const state = await mockAll(page, { status: { genera: 409 }, errorBody: { genera: { motivo: "LOCK_ATTIVO" } } });
    const l = await openPage(page);
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    await expect.poll(() => state.requests.genera.length).toBe(1);
    await expect(page.getByText(MSG.lockAttivo)).toBeVisible();

    // expect: il lock viene attivato subito (banner) e la selezione azzerata (attuale: solo al polling successivo)
    await expect(l.lockBanner).toHaveText(MSG.lock);
    await expect(l.counter).toHaveCount(0);
  });

  test("Errore generico", async ({ page }) => {
    const state = await mockAll(page, { status: { genera: 500 } });
    const l = await openPage(page);

    // 1. Mockare PUT /genera con 500
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);
    const listeBefore = state.requests.lista.length;
    await l.prosegui.click();
    // expect: Alert 'L'operazione non è andata a buon fine. Contattare l'assistenza'
    await expect(page.getByText(MSG.generico)).toBeVisible();
    // expect: Modale Loading chiuso, selezione e nota azzerate, lista non ricaricata
    await expect(l.loading).toBeHidden();
    await expect(l.counter).toHaveCount(0);
    expect(state.requests.lista).toHaveLength(listeBefore);

    // PUT /reinvia con 500
    state.status.reinvia = 500;
    await page.reload();
    await expect(l.title).toBeVisible();
    await openModal(l, TIP_INV);
    await compilaFattura(l, 0);
    await compilaFattura(l, 1);
    await setDataFattura(l);
    await l.prosegui.click();
    await expect.poll(() => state.requests.reinvia.length).toBe(1);
    await expect(page.getByText(MSG.generico)).toBeVisible();
    await expect(l.counter).toHaveCount(0);

    // errore di rete
    state.abort.add("genera");
    await page.reload();
    await expect(l.title).toBeVisible();
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);
    await l.prosegui.click();
    await expect(page.getByText(MSG.generico)).toBeVisible();
    await expect(l.counter).toHaveCount(0);
  });

  test("401 sulla generazione (comportamento attuale documentato)", async ({ page }) => {
    const state = await mockAll(page, { status: { genera: 401 } });
    const l = await openPage(page);
    await openModal(l, TIP_DA);
    await l.notaGenerale.fill(NOTA);

    // 1. Mockare PUT con 401
    await l.prosegui.click();
    await expect.poll(() => state.requests.genera.length).toBe(1);

    // expect (attuale): viene mostrato 'GENERICO_KO' invece del messaggio di autenticazione
    await expect(page.getByText(MSG.generico)).toBeVisible();
    await expect(page.getByText(MSG.e401)).toHaveCount(0);
  });

  test("Modale con molte fatture", async ({ page }) => {
    await mockAll(page, { dettagli: { [KEY_DA]: makeFatture(RIGA_DA, 1200) } });
    const l = await openPage(page);

    // 1. Selezionare 1200 fatture e aprire la modale
    await l.mainCheck(TIP_DA).click();
    await expect(l.counter).toHaveText(/^1200\s+Selezionate$/);
    await l.genera.click();

    // expect: Il contatore della modale mostra 1200
    await expect(l.modalTitle).toBeVisible();
    await expect(l.modal.getByText("1200", { exact: true })).toBeVisible();
    // expect: il bottone non mostra piu' lo spinner (modale renderizzata)
    await expect(l.prosegui).toBeVisible();
  });
});
