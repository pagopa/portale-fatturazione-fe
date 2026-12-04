// spec: specs/invioFatture.md (sezione 1)
// seed: tests/auth.setup.ts (sessione admin: tests/playwright/.auth/admin.json, progetto chromium-admin)
// NON verificato dal vivo (app offline durante la generazione)

import { test, expect, SELFCARE_URL } from "../../fixtures";
import { API, MSG, ROUTE, locators, mockAll, openPage } from "../../utils/invioFattureMock/invioFattureMock";

test.describe("Accesso, ruolo e titolo", () => {
  test("Caricamento pagina con sessione admin", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (r) => {
      if (new URL(r.url()).pathname.startsWith("/api/fatture/invio-sap")) urls.push(r.url());
    });
    const state = await mockAll(page, { delay: { lista: 400 } });
    const l = locators(page);

    // 1. Con sessione admin e tutte le API mockate aprire /send/inviofatture
    await page.goto(ROUTE);
    // expect: Il modale 'Loading...' compare durante le chiamate e poi scompare
    await expect(l.loading).toBeVisible();
    await expect(l.loading).toBeHidden();
    // expect: Titolo 'Invio a SAP' visibile
    await expect(l.title).toBeVisible();
    // expect: Voce di menu 'Invio a SAP' selezionata nel sideNav (sezione Gestione fatture espansa)
    await expect(page.getByRole("navigation").getByRole("button", { name: "Invio a SAP" })).toHaveClass(/Mui-selected/);
    // expect: Chiamate anni, mesi, stati, tipologie, lista e lock eseguite (con ?nonce=)
    expect(state.requests.anni).toBe(1);
    expect(state.requests.mesi).toHaveLength(1);
    expect(state.requests.tipologie).toHaveLength(1);
    expect(state.requests.stati).toBe(1);
    expect(state.requests.lista).toHaveLength(1);
    expect(state.requests.lock).toBeGreaterThan(0);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u).toContain("nonce=fake-nonce-admin");
    expect(urls.some((u) => new URL(u).pathname.endsWith(API.lock))).toBe(true);

    // 2. Verificare lo stato iniziale dei controlli
    // expect: Anno preselezionato col primo anno, Mese abilitato, Tipologia Invio 'Tutte' di default
    await expect(l.anno).toHaveText("2026");
    await expect(l.mese).toBeEnabled();
    await expect(l.tipologia).toBeVisible();
    await expect(l.stato).toHaveText("Tutte");
    // expect: 'Filtra' visibile, 'Annulla filtri' assente
    await expect(l.filtra).toBeVisible();
    await expect(l.annulla).toHaveCount(0);
    // expect: Barra azioni senza contatore ne' messaggio di lock
    await expect(l.counter).toHaveCount(0);
    await expect(l.lockBanner).toHaveCount(0);
    // expect: Pulsanti Download abilitati se la lista ha righe
    await expect(l.dlRisultati).toBeEnabled();
    await expect(l.dlReinviate).toBeEnabled();
  });

  test.describe("Profilo ente", () => {
    test.use({ storageState: "tests/playwright/.auth/user.json" });

    test("Profilo ente reindirizzato", async ({ page }) => {
      const state = await mockAll(page);

      // 1. Con storageState ente (profilo.auth='SELFCARE') aprire /send/inviofatture
      await page.goto(ROUTE);

      // expect: Redirect a /ente/datidifatturazione (authVerifyIsLoggedSend)
      await expect(page).toHaveURL(/\/ente\/datidifatturazione/);
      // expect: Nessuna chiamata a /api/fatture/invio-sap/*
      expect(state.requests.anni).toBe(0);
      expect(state.requests.lista).toHaveLength(0);
      expect(state.requests.lock).toBe(0);
    });
  });

  test.describe("Utente non autenticato", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("Utente non autenticato", async ({ page }) => {
      const state = await mockAll(page);

      // 1. Con localStorage vuoto (globalStatePF assente) aprire /send/inviofatture
      await page.goto(ROUTE);

      // expect: Redirect al login (globalRedirect), nessun dato mostrato
      await expect(page).toHaveURL(SELFCARE_URL);
      expect(state.requests.lista).toHaveLength(0);
      expect(state.requests.anni).toBe(0);
    });
  });

  test("Navigazione dal menu laterale", async ({ page }) => {
    await mockAll(page);
    const l = locators(page);

    // 1. Da /send/fatturazione espandere 'Gestione fatture' e cliccare 'Invio a SAP'
    // (le API della pagina Fatturazione non sono mockate: rispondono 404, non rilevanti per questo test)
    await page.goto("/send/fatturazione");
    const nav = page.getByRole("navigation");
    await nav.getByRole("button", { name: "Gestione Fatture" }).getByRole("button").click();
    await nav.getByRole("button", { name: "Invio a SAP" }).click();

    // expect: URL /send/inviofatture, titolo corretto, voce selezionata
    await expect(page).toHaveURL(/\/send\/inviofatture$/);
    await expect(l.title).toBeVisible();
    await expect(nav.getByRole("button", { name: "Invio a SAP" })).toHaveClass(/Mui-selected/);
  });

  test("Token scaduto (401) sul caricamento anni", async ({ page }) => {
    // 1. Mockare GET anni con 401 e aprire la pagina
    await mockAll(page, { status: { anni: 401 } });
    const l = locators(page);
    await page.goto(ROUTE);

    // expect: manageError mostra l'alert 'Utente non autenticato...' e viene eseguito il redirect
    await expect(page.getByText(MSG.e401)).toBeVisible();
    // expect: Modale Loading chiuso, select Anno vuota
    await expect(l.loading).toBeHidden();
    await expect(l.anno).toHaveText(/^\s*$|^​$/);
    // redirect admin: /azureLogin dopo l'alert
    await expect(page).toHaveURL(/\/azureLogin/, { timeout: 10000 });
  });
});
