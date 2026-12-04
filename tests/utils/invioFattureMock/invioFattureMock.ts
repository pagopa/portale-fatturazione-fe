// Mock e locator condivisi dai test della pagina admin "Invio a SAP" - spec: specs/invioFatture.md
// NON verificato dal vivo: scritto dalla lettura del codice (src/page/prod_pn/invioFatture.tsx).
import type { Page, Route } from "@playwright/test";
import { expect } from "../../fixtures";

export const ROUTE = "/send/inviofatture";

export const MSG = {
  lock: "Generazione JSON in corso: selezione e download sono temporaneamente disabilitati. Riprova tra qualche minuto.",
  e401: "Utente non autenticato. Effettuare nuovamente l'accesso",
  e500: "L'operazione non è andata a buon fine. Si prega di riprovare",
  generico: "L'operazione non è andata a buon fine. Contattare l'assistenza",
  lockAttivo: "Non è possibile effettuare l'operazione. Un altro processo di generazione JSON è in esecuzione.",
  ok: "Operazione andata a buon fine",
  dettaglio: "Dettaglio momentaneamente non disponibile",
  download: "L'azione di download non ha prodotto risultati",
  network: "La connessione Internet risulta non attiva",
};

export const TIP_DA = "PRIMO SALDO";
export const TIP_INV = "SECONDO SALDO";
export const TIP_ELAB = "ANTICIPO";

export type Riga = {
  id: string;
  tipologiaFattura: string;
  statoInvio: string;
  numeroFatture: number;
  annoRiferimento: number;
  meseRiferimento: number;
  importoTotale: number | null;
  nomeFile: string | null;
};

export type Fattura = Record<string, any> & {
  idFattura: number;
  progressivo: number;
  ragioneSociale: string;
  numeroInvii: number;
  nomeFile: string | null;
  storicoInvii: Record<string, unknown>[];
};

export const rigaId = (tip: string, anno: number, mese: number, stato: string) => `${tip}|${anno}|${mese}|${stato}`;
export const dettaglioKey = (anno: number, mese: number, tip: string, stato: string) => `${anno}-${mese}-${tip}-${stato}`;

export function makeRiga(tip: string, anno: number, mese: number, stato: string, numeroFatture: number, importoTotale: number | null = 1000): Riga {
  return { id: rigaId(tip, anno, mese, stato), tipologiaFattura: tip, statoInvio: stato, numeroFatture, annoRiferimento: anno, meseRiferimento: mese, importoTotale, nomeFile: stato === "DA_INVIARE" ? null : "FILE_RIGA.json" };
}

export function makeFattura(i: number, riga: Riga, over: Partial<Fattura> = {}): Fattura {
  return {
    idFattura: i,
    numeroFattura: `NF-${i}`,
    progressivo: 1000 + i,
    tipoDocumento: "TD01",
    tipologiaFattura: riga.tipologiaFattura,
    idEnte: `ente-${i}`,
    ragioneSociale: `Comune di Test ${i}`,
    importo: 100 + i,
    idDocumento: null,
    dataFattura: "2026-10-15T00:00:00",
    statoInvio: riga.statoInvio,
    semestre: null,
    dataUltimaGenerazione: "2026-10-20T10:30:00",
    nomeFile: riga.statoInvio === "DA_INVIARE" ? null : `FATTURA_${i}.json`,
    numeroInvii: riga.statoInvio === "DA_INVIARE" ? 0 : 1,
    storicoInvii: [],
    annoRiferimento: riga.annoRiferimento,
    meseRiferimento: riga.meseRiferimento,
    nota: "",
    numeroDocumentoStorno: "",
    ...over,
  };
}

export const makeFatture = (riga: Riga, n: number, over: (i: number) => Partial<Fattura> = () => ({}), start = 1) =>
  Array.from({ length: n }, (_, k) => makeFattura(start + k, riga, over(start + k)));

export const RIGA_DA = makeRiga(TIP_DA, 2026, 11, "DA_INVIARE", 3, 1500.5);
export const RIGA_INV = makeRiga(TIP_INV, 2026, 10, "INVIATE", 2, 2000);
export const RIGA_ELAB = makeRiga(TIP_ELAB, 2026, 9, "IN_ELABORAZIONE", 1, 300);
export const RIGHE_BASE: Riga[] = [RIGA_DA, RIGA_INV, RIGA_ELAB];

export const FATTURE_DA = [
  makeFattura(1001, RIGA_DA, { progressivo: 1123, ragioneSociale: "Comune di Roma", importo: 100.5, dataFattura: null }),
  makeFattura(1002, RIGA_DA, { progressivo: 1124, ragioneSociale: "Comune di Milano", importo: 200, dataFattura: null }),
  makeFattura(1003, RIGA_DA, { progressivo: 2000, ragioneSociale: "Comune di Napoli", importo: 300, dataFattura: null }),
];
export const FATTURE_INV = [
  makeFattura(2001, RIGA_INV, {
    progressivo: 2001, ragioneSociale: "Comune di Torino", numeroInvii: 1, nomeFile: "FATTURE_2026_10_a.json", dataFattura: "2026-10-15T00:00:00",
    storicoInvii: [{ nInvio: 1, data: "2026-10-21T09:00:00", testo: "Invio iniziale a SAP", azione: "INVIATA", dataFattura: "2026-10-15" }],
  }),
  makeFattura(2002, RIGA_INV, {
    progressivo: 2002, ragioneSociale: "Roma Capitale", numeroInvii: 2, nomeFile: "FATTURE_2026_10_b.json", dataFattura: "2026-10-20T00:00:00",
    storicoInvii: [
      { nInvio: 1, data: "2026-10-21T09:00:00", testo: "Primo invio a SAP", azione: "INVIATA", dataFattura: "2026-10-20" },
      { nInvio: 2, data: "2026-11-02T10:00:00", testo: "Reinvio per correzione", azione: "RE_INVIATA", dataFattura: "2026-10-25" },
    ],
  }),
];
export const FATTURE_ELAB = [makeFattura(3001, RIGA_ELAB, { progressivo: 3001, ragioneSociale: "Comune di Bari", numeroInvii: 1 })];

export const STATI = [
  { codice: "TUTTE", descrizione: "Tutte" },
  { codice: "DA_INVIARE", descrizione: "Da inviare" },
  { codice: "IN_ELABORAZIONE", descrizione: "In elaborazione" },
  { codice: "INVIATE", descrizione: "Inviate" },
];

export type Endpoint =
  | "anni" | "mesi" | "tipologie" | "stati" | "lista" | "dettaglio" | "lock"
  | "genera" | "reinvia" | "download" | "downloadReinviate";

export type MockState = {
  anni: number[];
  mesi: Record<number, number[]>;
  tipologie: string[];
  stati: typeof STATI;
  righe: Riga[];
  dettagli: Record<string, Fattura[]>;
  lock: boolean;
  status: Partial<Record<Endpoint, number>>;
  // status per pagina del dettaglio (es. { 2: 500 })
  dettaglioStatusByPage: Record<number, number>;
  errorBody: Partial<Record<Endpoint, unknown>>;
  delay: Partial<Record<Endpoint, number>>;
  abort: Set<Endpoint>;
  // eseguito prima di rispondere 200 a genera / reinvia (es. cambiare lista e lock)
  onGenera?: () => void;
  requests: {
    anni: number; stati: number; lock: number;
    mesi: Record<string, any>[]; tipologie: Record<string, any>[]; lista: Record<string, any>[];
    dettaglio: Record<string, any>[]; genera: Record<string, any>[]; reinvia: Record<string, any>[];
    download: Record<string, any>[]; downloadReinviate: Record<string, any>[];
  };
};

const json = (body: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
const endsWith = (suffix: string) => (url: URL) => url.pathname.endsWith(suffix);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const API = {
  anni: "/api/fatture/invio-sap/anni",
  mesi: "/api/fatture/invio-sap/mesi",
  tipologie: "/api/fatture/invio-sap/tipologie",
  stati: "/api/fatture/invio-sap/stati",
  lista: "/api/fatture/invio-sap",
  dettaglio: "/api/fatture/invio-sap/dettaglio",
  lock: "/api/fatture/invio-sap/lock",
  genera: "/api/fatture/invio-sap/genera",
  reinvia: "/api/fatture/invio-sap/reinvia",
  download: "/api/fatture/invio-sap/download",
  downloadReinviate: "/api/fatture/invio-sap/download/reinviate",
};

export const makeRighe = (n: number) =>
  Array.from({ length: n }, (_, i) => makeRiga(`TIPO ${String(i + 1).padStart(2, "0")}`, 2026, 11, "DA_INVIARE", 1, 100 + i));

export async function mockAll(page: Page, over: Partial<MockState> = {}): Promise<MockState> {
  const state: MockState = {
    anni: [2026, 2025],
    mesi: { 2026: [9, 10, 11], 2025: [11, 12] },
    tipologie: [TIP_DA, TIP_INV, TIP_ELAB],
    stati: STATI,
    righe: RIGHE_BASE,
    dettagli: {
      [dettaglioKey(2026, 11, TIP_DA, "DA_INVIARE")]: FATTURE_DA,
      [dettaglioKey(2026, 10, TIP_INV, "INVIATE")]: FATTURE_INV,
      [dettaglioKey(2026, 9, TIP_ELAB, "IN_ELABORAZIONE")]: FATTURE_ELAB,
    },
    lock: false,
    status: {},
    dettaglioStatusByPage: {},
    errorBody: {},
    delay: {},
    abort: new Set(),
    requests: { anni: 0, stati: 0, lock: 0, mesi: [], tipologie: [], lista: [], dettaglio: [], genera: [], reinvia: [], download: [], downloadReinviate: [] },
    ...over,
  };

  // risposta comune: abort, ritardo, status di errore
  const guard = async (ep: Endpoint, route: Route) => {
    if (state.abort.has(ep)) { await route.abort(); return true; }
    if (state.delay[ep]) await sleep(state.delay[ep]!);
    const status = state.status[ep] ?? 200;
    if (status !== 200) { await route.fulfill(json(state.errorBody[ep] ?? {}, status)); return true; }
    return false;
  };

  await page.route(endsWith("/api/messaggi/count"), (r) => r.fulfill(json(0)));
  await page.route(endsWith(API.anni), async (route) => {
    state.requests.anni++;
    if (await guard("anni", route)) return;
    await route.fulfill(json(state.anni));
  });
  await page.route(endsWith(API.mesi), async (route, request) => {
    const body = request.postDataJSON();
    state.requests.mesi.push(body);
    if (await guard("mesi", route)) return;
    await route.fulfill(json(state.mesi[body.anno] ?? []));
  });
  await page.route(endsWith(API.tipologie), async (route, request) => {
    state.requests.tipologie.push(request.postDataJSON());
    if (await guard("tipologie", route)) return;
    await route.fulfill(json(state.tipologie));
  });
  await page.route(endsWith(API.stati), async (route) => {
    state.requests.stati++;
    if (await guard("stati", route)) return;
    await route.fulfill(json(state.stati));
  });
  await page.route(endsWith(API.lock), async (route) => {
    state.requests.lock++;
    if (await guard("lock", route)) return;
    await route.fulfill(json(state.lock ? { batchId: "abc" } : {}));
  });
  // lista: simula il backend filtrando in base al body
  await page.route(endsWith(API.lista), async (route, request) => {
    const body = request.postDataJSON() ?? {};
    state.requests.lista.push(body);
    if (await guard("lista", route)) return;
    const out = state.righe.filter(
      (r) =>
        (!body.anno || r.annoRiferimento === body.anno) &&
        (!body.mesi?.length || body.mesi.includes(r.meseRiferimento)) &&
        (!body.tipologieFattura?.length || body.tipologieFattura.includes(r.tipologiaFattura)) &&
        (!body.statoInvio || body.statoInvio === "TUTTE" || r.statoInvio === body.statoInvio),
    );
    await route.fulfill(json(out));
  });
  await page.route(endsWith(API.dettaglio), async (route, request) => {
    const body = request.postDataJSON();
    state.requests.dettaglio.push(body);
    const forced = state.dettaglioStatusByPage[body.page];
    if (forced && forced !== 200) { await route.fulfill(json({}, forced)); return; }
    if (await guard("dettaglio", route)) return;
    const all = state.dettagli[dettaglioKey(body.annoRiferimento, body.meseRiferimento, body.tipologiaFattura, body.statoInvio)] ?? [];
    const size = body.pageSize ?? 500;
    await route.fulfill(json({ fatture: all.slice((body.page - 1) * size, body.page * size), count: all.length }));
  });
  for (const ep of ["genera", "reinvia"] as const) {
    await page.route(endsWith(API[ep]), async (route, request) => {
      state.requests[ep].push(request.postDataJSON());
      if (await guard(ep, route)) return;
      state.onGenera?.();
      await route.fulfill(json({}));
    });
  }
  for (const ep of ["download", "downloadReinviate"] as const) {
    await page.route(endsWith(API[ep]), async (route, request) => {
      state.requests[ep].push(request.postDataJSON());
      if (state.abort.has(ep)) return route.abort();
      if (state.delay[ep]) await sleep(state.delay[ep]!);
      const status = state.status[ep] ?? 200;
      await route.fulfill({
        status,
        contentType: status === 200 ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/json",
        body: status === 200 ? "xlsx" : "{}",
      });
    });
  }
  return state;
}

export function locators(page: Page) {
  const modal = page.getByRole("presentation").filter({ hasText: "Fatture Selezionate" });
  const mainRow = (tip: string) =>
    page.getByRole("row").filter({ has: page.getByRole("button", { name: "expand row" }) }).filter({ hasText: tip });
  const detailTable = page.getByRole("table", { name: "purchases" }).first();
  const detailRow = (text: string) =>
    detailTable.getByRole("row").filter({ has: page.getByRole("checkbox") }).filter({ hasText: text });
  return {
    title: page.getByRole("heading", { name: "Invio a SAP", exact: true }),
    loading: page.getByText("Loading..."),
    downloading: page.getByText("Downloading..."),
    anno: page.getByRole("combobox").nth(0),
    mese: page.getByRole("combobox", { name: "Mese", exact: true }),
    tipologia: page.getByRole("combobox", { name: "Tipologia Fattura", exact: true }),
    stato: page.getByRole("combobox").nth(3),
    filtra: page.getByRole("button", { name: "Filtra", exact: true }),
    annulla: page.getByRole("button", { name: "Annulla filtri" }),
    counter: page.getByText(/^\d+\s+Selezionate$/),
    lockBanner: page.getByRole("status"),
    dlRisultati: page.getByRole("button", { name: "Download Risultati" }),
    dlReinviate: page.getByRole("button", { name: "Download Fatture Re-inviate" }),
    empty: page.getByText("Nessuna fattura disponibile").first(),
    // la paginazione principale e' dopo la tabella: le paginazioni dei collapse la precedono nel DOM
    paginationLabel: page.getByText(/^\d+[–-]\d+ of \d+$/).last(),
    next: page.getByRole("button", { name: "Go to next page" }).last(),
    prev: page.getByRole("button", { name: "Go to previous page" }).last(),
    rowsPerPage: page.getByRole("combobox", { name: /Rows per page/ }).last(),
    collapseLabel: page.getByText(/^\d+[–-]\d+ of \d+$/).first(),
    collapseNext: page.getByRole("button", { name: "Go to next page" }).first(),
    collapsePrev: page.getByRole("button", { name: "Go to previous page" }).first(),
    collapseRowsPerPage: page.getByRole("combobox", { name: /Rows per page/ }).first(),
    mainRow,
    expand: (tip: string) => mainRow(tip).getByRole("button", { name: "expand row" }),
    mainCheck: (tip: string) => mainRow(tip).getByRole("checkbox"),
    detailTable,
    detailRow,
    detailCheck: (text: string) => detailRow(text).getByRole("checkbox"),
    caricamento: page.getByText("Caricamento..."),
    ragioneSociale: page.getByRole("textbox", { name: "Ragione Sociale" }),
    progressivo: page.getByRole("textbox", { name: "Progressivo" }),
    dataFatturaFiltro: page.getByRole("textbox", { name: "Data Fattura" }),
    tipologiaInvioCollapse: page.getByRole("combobox").nth(4),
    genera: page.getByRole("button", { name: "Generazione Json" }).first(),
    modal,
    modalTitle: page.getByRole("heading", { name: "Fatture Selezionate" }),
    prosegui: page.getByRole("button", { name: "Prosegui" }),
    notaGenerale: page.getByLabel("Inserisci una nota (obbligatoria)"),
    notaFattura: (i: number) => modal.getByLabel("Nota", { exact: true }).nth(i),
    stornoFattura: (i: number) => modal.getByLabel("N. documento di storno").nth(i),
    dataFatturaModale: modal.getByLabel("Data Fattura"),
    storicoDialog: page.getByRole("dialog").filter({ hasText: "Storico Invio" }),
    storicoButton: (text: string) => detailRow(text).getByLabel("Date di invio").getByRole("button"),
  };
}
export type L = ReturnType<typeof locators>;

export async function openPage(page: Page) {
  await page.goto(ROUTE);
  const l = locators(page);
  await expect(l.title).toBeVisible();
  await expect(l.loading).toBeHidden();
  return l;
}

export async function pick(page: Page, combobox: ReturnType<Page["getByRole"]>, ...options: string[]) {
  await combobox.click();
  for (const o of options) await page.getByRole("option", { name: o, exact: true }).click();
  if (options.length > 1) await page.keyboard.press("Escape");
}

export const savedFilters = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("filters") ?? "null"));

// apre la riga, carica il dettaglio e attende che il caricamento finisca
export async function openRow(l: L, tip: string) {
  await l.expand(tip).click();
  await expect(l.caricamento).toBeHidden();
}

// seleziona le fatture di una riga col checkbox principale e apre la modale
// (click e non check(): il checkbox viene sostituito da uno spinner durante il caricamento del dettaglio)
export async function openModal(l: L, tip: string) {
  await l.mainCheck(tip).click();
  await expect(l.mainCheck(tip)).toBeChecked();
  await expect(l.genera).toBeEnabled();
  await l.genera.click();
  await expect(l.modalTitle).toBeVisible();
}

// compila nota e n. documento di storno della fattura i-esima della modale (re-invio)
export async function compilaFattura(l: L, i: number, nota = "nota di test valida", storno = "1234567890") {
  await l.notaFattura(i).fill(nota);
  await l.stornoFattura(i).fill(storno);
}

export async function setDataFattura(l: L, data = "15/11/2026") {
  await l.dataFatturaModale.fill(data);
}
