import { globalStatePFEnte } from "../ente/sessioneEnte";

// Sessione admin (PagoPA, prodotto SEND) fittizia usata da tests/auth.setup.ts.
// Le rotte /send/* (authVerifyIsLoggedSend) richiedono auth "PAGOPA" e prodotto "prod-pn".
export const PROFILO_ADMIN = {
  auth: "PAGOPA",
  nomeEnte: "PagoPA S.p.A.",
  descrizioneRuolo: "Amministratore",
  ruolo: "R/W",
  dataUltimo: "2026-10-14T09:19:15.93",
  dataPrimo: "2025-11-17T09:25:48.533",
  prodotto: "prod-pn",
  jwt: "fake-jwt-admin",
  profilo: "PAGOPA",
  nonce: "fake-nonce-admin",
  user: { name: "", ruolo: "Amministratore", id: "1" },
  idTipoContratto: 0,
  idEnte: "",
  infoTrimestreComSelected: {},
};

export const globalStatePFAdmin = (profilo = PROFILO_ADMIN) => {
  const state = globalStatePFEnte(profilo as any);
  // prodotti valorizzati: l'admin ha completato la selezione del prodotto
  state.state.mainState.prodotti = [profilo] as any;
  return state;
};
