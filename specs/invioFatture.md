# Piano di test - Admin (PagoPA) / Invio a SAP (/send/inviofatture)

## Application Overview

Piano di test per la pagina "Invio a SAP" di portale-fatturazione-fe (src/page/prod_pn/invioFatture.tsx, rotta PathPf.JSON_TO_SAP = /send/inviofatture, menu laterale Fatturazione > Gestione fatture > "Invio a SAP", sideNavSend). NOTA RUOLO: la rotta vive sotto il layout "send" (loader authVerifyIsLoggedSend) ed e' visibile SOLO all'ADMIN (utente PagoPA/Azure, profilo.auth != "SELFCARE", prodotto "prod-pn"). Un profilo ente (auth "SELFCARE", sessione scritta da tests/auth.setup.ts) viene reindirizzato a /ente/datidifatturazione. La pagina NON e' nella lista delle pagine condivise ente/admin di CLAUDE.md: i test vanno eseguiti SOLO come ADMIN. Poiche' tests/auth.setup.ts oggi genera solo la sessione ente e tests/fixtures.ts non espone ancora la fixture `role`, serve (a) una sessione admin fittizia (es. tests/utils/admin/sessioneAdmin.ts con profilo {auth:"AZURE", prodotto:"prod-pn", profilo:"PAGOPA", jwt/nonce fittizi}) scritta in un secondo storageState e (b) un progetto Playwright dedicato o test.use({storageState}) per tests/admin/invioFatture/. In alternativa, se il team vuole mantenere la convenzione tests/ente/, il file andrebbe eseguito con la fixture role='admin'. Il piano indica i file in tests/admin/invioFatture/ (da confermare). Il backend non e' raggiungibile (localhost:3000 offline durante la stesura): il piano deriva da analisi del codice (invioFatture.tsx, filtersCollapseInvioFatture.tsx, conf_GridInvioFatture.tsx, api.ts, gridCustom, gridRowDesignByConfigFile, gridCell, useSaveFiltersLocalStorage, mainFilter, mainComponent, mainModalComponent) e va verificato dal vivo.

DESCRIZIONE PAGINA. Titolo (MainBoxStyled) "Invio a SAP". Filtri: Anno (select, default primo anno restituito), Mese (multi checkbox, disabilitato se anno vuoto, elenco mesi in ordine inverso e in MAIUSCOLO), Tipologia Fattura (multi checkbox), Tipologia Invio (select, default "TUTTE", opzioni da /stati). Pulsanti "Filtra" e "Annulla filtri" (visibile solo se anno != primo anno, o mesi/tipologie valorizzati, o statoInvio != "TUTTE"). Barra azioni: area sinistra con contatore "N  Selezionate" (due spazi nel testo) oppure, con lock attivo, messaggio role=status "Generazione JSON in corso: selezione e download sono temporaneamente disabilitati. Riprova tra qualche minuto."; a destra "Download Fatture Re-inviate" e "Download Risultati" (disabilitati se lock attivo o lista vuota). Grid (GridCustom, paginazione client-side con slice(page*rows, page*rows+rows), TablePagination MUI 'Go to next page' / 'Go to previous page', label "1-10 of N") con colonne: checkbox, expand row, Tipologia Fattura, Stato Invio (chip: Da inviare / Elaborazione / Inviate), Numero Fatture, Anno Riferimento, Mese Riferimento, Importo. Riga vuota "Nessuna fattura disponibile". Ogni riga ha un collapse "Dettaglio Fatture" con filtri (Ragione Sociale, Progressivo, Data Fattura, Tipologia Invio Tutte/Inviate/Re-inviate nascosto per DA_INVIARE, bottone "Generazione Json"), tabella dettaglio (Progressivo, T. Fattura, Stato Invio chip Da inviare/Elaborazione/Inviata/Re-Inviata, Ragione Sociale, Importo, FK ID Doc., D. Fat., D. Ultima Gen., File JSON copia-nome, Date Invio -> dialog "Storico Invio") e paginazione client-side propria (CustomTablePagination, default 10). Modale "Fatture Selezionate" con bottone "Prosegui". Dialog "Storico Invio" (DialogInfo) con "Nessuna nota disponibile." se vuoto. Nota: l'indicatore di loading e' il modale 'Loading...' / 'Downloading...' (ModalLoading).

REGOLE DI VALIDAZIONE (corrette rispetto alla richiesta iniziale, verificate nel codice). (1) Nota generale (solo statoInvio DA_INVIARE): isValidText2NotaPii => dopo trim, almeno 3 'parole' (match /[A-Za-zÀ-ÖØ-öø-ÿ*]+/g); NON e' un controllo di 10 caratteri. Il campo NotaTextField (label 'Inserisci una nota (obbligatoria)') va in errore con nota.length < 10: i due criteri non coincidono (vedi bug 7). (2) Stati diversi da DA_INVIARE (re-invio): per OGNI fattura selezionata nota valida (>= 3 parole, placeholder 'La nota deve contenere almeno 3 parole', label 'Nota') e numeroDocumentoStorno valido (isValidNumeroDocumentoStorno: esattamente 10 cifre /^\d{10}$/ dopo trim, label 'N. documento di storno', placeholder '10 caratteri numerici'). (3) Data Fattura (DesktopDatePicker, label 'Data Fattura', formato dd/MM/yyyy, required) obbligatoria e valida se almeno una fattura selezionata ha numeroInvii > 0; inviata come dataFattura 'yyyy-MM-dd' (formatDataFattura, locale senza shift fuso), omessa altrimenti.

ENDPOINT CHIAMATI DALLA PAGINA (base url = VITE_APP_URL, coperta da API_HOST in tests/fixtures.ts; tutte con ?nonce=<nonce> e header Authorization Bearer). TUTTI vanno mockati con page.route (le API non mockate rispondono 404 e vengono annotate come 'unmocked-api' dalla fixture): (1) GET /api/fatture/invio-sap/anni -> number[] (es. [2026,2025]); (2) POST /api/fatture/invio-sap/mesi body {anno} -> number[] (toMesi; la pagina inverte l'ordine e mette in maiuscolo la descrizione); (3) POST /api/fatture/invio-sap/tipologie body {anno, mesi:number[]} -> string[]; (4) GET /api/fatture/invio-sap/stati -> [{codice, descrizione}] (es. TUTTE, DA_INVIARE, IN_ELABORAZIONE, INVIATE); (5) POST /api/fatture/invio-sap body {anno, mesi, tipologieFattura, statoInvio} -> array di righe {id:'<tipologia>|<anno>|<mese>|<stato>', tipologiaFattura, statoInvio, numeroFatture, annoRiferimento, meseRiferimento, importoTotale (chiave letta dalla colonna Importo), fatture?, nomeFile}; (6) POST /api/fatture/invio-sap/dettaglio body {annoRiferimento, meseRiferimento, tipologiaFattura, statoInvio, page (da 1), pageSize:500} -> {fatture:[{idFattura, progressivo, ragioneSociale, importo, idDocumento, dataFattura, dataUltimaGenerazione, nomeFile, numeroInvii, storicoInvii:[{nInvio,data,testo,azione,dataFattura}], ...}], count}; (7) GET /api/fatture/invio-sap/lock -> {batchId} se lock attivo, altrimenti body senza batchId (es. {}), 4xx/5xx non-401 = lock attivo, 401 = errore auth; (8) PUT /api/fatture/invio-sap/genera (DA_INVIARE) -> 200 / errore con body {motivo}; (9) PUT /api/fatture/invio-sap/reinvia (stati diversi da DA_INVIARE) -> 200 / errore; (10) POST /api/fatture/invio-sap/download -> xlsx (fetch, non axios: usare route.fulfill con body binario e headers; ok=false per errore); (11) POST /api/fatture/invio-sap/download/reinviate -> xlsx. Endpoint comuni al layout admin (profilo, info-banner, contatori notifiche, ecc.) sono gia' coperti da defaultResponses in tests/fixtures.ts; verificare dal vivo se il layout admin ne richiede altri e aggiungerli. Mock proposto: tests/utils/invioFattureMock/invioFattureMock.ts (convenzione dei mock esistenti in tests/utils/*Mock; se si adotta HAR secondo CLAUDE.md, salvarli in utils/invioFatture/ senza chiamare il backend reale). Il mock deve registrare le request ricevute (body JSON) per verificare i body delle chiamate. Dati base suggeriti: 3 righe (FATTURA DA_INVIARE 2026/11 con 3 fatture numeroInvii 0; FATTURA INVIATE 2026/10 con 2 fatture, una numeroInvii 1 e una numeroInvii 2; FATTURA IN_ELABORAZIONE 2026/9) piu' un dataset di 25+ righe per la paginazione e uno di 1200 fatture per la paginazione del dettaglio (pageSize 500 => 3 pagine).

CONVENZIONI (CLAUDE.md): test/expect importati sempre da tests/fixtures.ts; nessun login nei test (sessione da auth.setup.ts / storageState); locator solo getByRole/getByLabel/getByTestId (i checkbox si individuano per riga con getByRole('row').filter({hasText}).getByRole('checkbox'); il bottone di espansione con getByRole('button',{name:'expand row'}); eventuali data-testid mancanti vanno aggiunti al codice); niente waitForTimeout (per il debounce di 2000 ms dei filtri collapse e il polling del lock da 60 s usare page.clock.install()/fastForward e assertion web-first); un file di test per area. Il piano parte sempre da stato pulito (localStorage 'filters' rimosso, lock inattivo, nessuna selezione).

## Test Scenarios

### 1. 1. Accesso, ruolo e titolo

**Seed:** `tests/auth.setup.ts`

#### 1.1. 1.1. Caricamento pagina con sessione admin

**File:** `tests/admin/invioFatture/titolo.spec.ts`

**Steps:**
  1. Con sessione admin e tutte le API mockate aprire /send/inviofatture
    - expect: Titolo 'Invio a SAP' visibile
    - expect: Voce di menu 'Invio a SAP' selezionata nel sideNav (sezione Gestione fatture espansa)
    - expect: Il modale 'Loading...' compare durante le chiamate e poi scompare
    - expect: Chiamate anni, mesi, stati, tipologie, lista invio-sap e lock eseguite (con ?nonce=)
  2. Verificare lo stato iniziale dei controlli
    - expect: Anno preselezionato col primo anno restituito, Mese abilitato, Tipologia Fattura e Tipologia Invio ('Tutte'/TUTTE) valorizzati di default
    - expect: 'Filtra' visibile, 'Annulla filtri' assente
    - expect: Barra azioni senza contatore ne' messaggio di lock
    - expect: Pulsanti 'Download Risultati' e 'Download Fatture Re-inviate' abilitati se la lista ha righe

#### 1.2. 1.2. Profilo ente reindirizzato

**File:** `tests/admin/invioFatture/titolo.spec.ts`

**Steps:**
  1. Con storageState ente (profilo.auth='SELFCARE') aprire /send/inviofatture
    - expect: Redirect a /ente/datidifatturazione (authVerifyIsLoggedSend)
    - expect: Nessuna chiamata a /api/fatture/invio-sap/*

#### 1.3. 1.3. Utente non autenticato

**File:** `tests/admin/invioFatture/titolo.spec.ts`

**Steps:**
  1. Con localStorage vuoto (globalStatePF assente) aprire /send/inviofatture
    - expect: Redirect al login (globalRedirect), nessun dato mostrato

#### 1.4. 1.4. Navigazione dal menu laterale

**File:** `tests/admin/invioFatture/titolo.spec.ts`

**Steps:**
  1. Da /send/fatturazione espandere 'Gestione fatture' e cliccare 'Invio a SAP'
    - expect: URL /send/inviofatture, titolo corretto, voce selezionata

#### 1.5. 1.5. Token scaduto (401) sul caricamento anni

**File:** `tests/admin/invioFatture/titolo.spec.ts`

**Steps:**
  1. Mockare GET anni con 401 e aprire la pagina
    - expect: manageError mostra l'alert 'Utente non autenticato. Effettuare nuovamente l'accesso' e viene eseguito il redirect
    - expect: Modale Loading chiuso, select Anno vuota

### 2. 2. Filtri

**Seed:** `tests/auth.setup.ts`

#### 2.1. 2.1. Presenza e valori di default dei filtri

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Aprire la pagina e osservare i filtri
    - expect: Esistono i controlli con label Anno, Mese, Tipologia Fattura, Tipologia Invio
    - expect: Anno = primo valore di /anni; Tipologia Invio = TUTTE (setta prev.statoInvio || 'TUTTE' dopo /stati)
    - expect: Opzioni Anno = risposta di /anni; opzioni Tipologia Invio = risposta di /stati
  2. Verificare la prima chiamata di lista
    - expect: POST /api/fatture/invio-sap con anno = primo anno e mesi [] e tipologieFattura [] (nota: statoInvio e' '' alla prima chiamata, vedi bug 11)

#### 2.2. 2.2. Opzioni Mese in ordine inverso e maiuscolo

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Mock mesi [1,2,3] e aprire il select Mese
    - expect: Opzioni nell'ordine MARZO, FEBBRAIO, GENNAIO (reverse + toUpperCase)

#### 2.3. 2.3. Cambio Anno: ricarica mesi/tipologie e svuota la grid

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Selezionare un altro anno (es. 2025)
    - expect: POST /mesi con {anno:2025}
    - expect: POST /tipologie con anno e mesi []
    - expect: Chip di Mese e Tipologia azzerati
    - expect: Grid svuotata ('Nessuna fattura disponibile'), paginatore '0-0 of 0', 'Download' disabilitati, selezione azzerata
    - expect: 'Annulla filtri' compare se anno != primo anno
  2. Verificare il parametro della chiamata /tipologie
    - expect: Atteso: anno = NUOVO anno (2025). Test marcato test.fail() finche' non corretto: il codice usa bodyFatturazione.anno (vecchio valore) - vedi bug 1

#### 2.4. 2.4. Cambio Mese: ricarica tipologie e azzera Tipologia Fattura

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Selezionare due mesi nel multiselect Mese
    - expect: Due chip
    - expect: POST /tipologie con {anno, mesi:[m1,m2]} (numeri)
    - expect: Tipologia Fattura svuotata (body.tipologieFattura [] e chip rimossi)
    - expect: Grid svuotata
  2. Rimuovere un chip mese
    - expect: Tipologie ricaricate con i mesi rimasti

#### 2.5. 2.5. Multiselezione Tipologia Fattura

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Selezionare due tipologie
    - expect: Due chip, body.tipologieFattura con le due stringhe
    - expect: Grid svuotata
    - expect: 'Annulla filtri' visibile

#### 2.6. 2.6. Cambio Tipologia Invio

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Selezionare 'DA_INVIARE' (descrizione dal mock) in Tipologia Invio
    - expect: Grid svuotata
    - expect: 'Annulla filtri' visibile (statoInvio != 'TUTTE')
  2. Cliccare 'Filtra'
    - expect: POST lista con statoInvio 'DA_INVIARE'
    - expect: Solo righe DA_INVIARE

#### 2.7. 2.7. Filtra con filtri combinati

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Impostare Anno, due Mesi, una Tipologia e uno Stato e cliccare 'Filtra'
    - expect: Body POST lista {anno, mesi:[..], tipologieFattura:[..], statoInvio}
    - expect: Modale Loading durante la chiamata
    - expect: Grid con le righe del mock, paginatore corretto, pagina 0

#### 2.8. 2.8. Annulla filtri: visibilita' e reset

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Con filtri a default verificare 'Annulla filtri'
    - expect: Assente
  2. Modificare un filtro alla volta (anno, mese, tipologia, stato) e poi riportarlo al default
    - expect: Compare quando almeno un filtro e' diverso dal default e scompare quando tutti sono al default
  3. Con filtri modificati e applicati cliccare 'Annulla filtri'
    - expect: Anno = primo anno, Mese/Tipologia vuoti, Tipologia Invio = TUTTE
    - expect: localStorage 'filters' rimosso
    - expect: POST lista con {anno:primo, mesi:[], tipologieFattura:[], statoInvio:'TUTTE'}
    - expect: Selezione azzerata, pagina 0, 'Annulla filtri' scompare

#### 2.9. 2.9. Filtra senza modifiche

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Cliccare 'Filtra' con i filtri a default
    - expect: Nuova POST lista, grid ricaricata, nessun errore in console
    - expect: localStorage 'filters' contiene pathPage '/send/inviofatture'

#### 2.10. 2.10. Errori API sui filtri

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Mockare /mesi con 500
    - expect: Select Mese vuoto, errore gestito da manageError, pagina utilizzabile
  2. Mockare /tipologie con 500
    - expect: Tipologie vuote, nessun alert (catch silenzioso), pagina utilizzabile
  3. Mockare /stati con 500
    - expect: Tipologia Invio senza opzioni, nessun crash; verificare comunque lo stato 'TUTTE' non impostato (il setBody e' nel try)

### 3. 3. Grid (righe principali)

**Seed:** `tests/auth.setup.ts`

#### 3.1. 3.1. Struttura colonne e formattazione

**File:** `tests/admin/invioFatture/grid.spec.ts`

**Steps:**
  1. Aprire la pagina con il dataset base
    - expect: Intestazioni: Tipologia Fattura, Stato Invio, Numero Fatture, Anno Riferimento, Mese Riferimento, Importo (piu' checkbox ed espansione)
    - expect: Importo in formato euro italiano, mese mostrato con nome (mese-number)
    - expect: Chip stato: 'Da inviare', 'Elaborazione', 'Inviate' con tooltip ('Da inviare', 'La fatture sono in elaborazione', 'La fattura sono state inviate')

#### 3.2. 3.2. Grid vuota

**File:** `tests/admin/invioFatture/grid.spec.ts`

**Steps:**
  1. Mockare la lista con []
    - expect: Riga 'Nessuna fattura disponibile', paginatore '0-0 of 0', 'Download Risultati' e 'Download Fatture Re-inviate' disabilitati

#### 3.3. 3.3. Errore 500 sulla lista

**File:** `tests/admin/invioFatture/grid.spec.ts`

**Steps:**
  1. Mockare POST lista con 500
    - expect: Grid vuota, pagina 0, modale Loading chiuso, errore mostrato da manageError
  2. Ripristinare il mock e cliccare 'Filtra'
    - expect: La grid si ripopola

#### 3.4. 3.4. Errore 401 sulla lista

**File:** `tests/admin/invioFatture/grid.spec.ts`

**Steps:**
  1. Mockare POST lista con 401
    - expect: Alert 'Utente non autenticato...' e redirect

#### 3.5. 3.5. Importo e campi nulli

**File:** `tests/admin/invioFatture/grid.spec.ts`

**Steps:**
  1. Mockare righe con importoTotale 0, null e negativo
    - expect: Nessun crash, formato coerente

### 4. 4. Paginazione (client-side)

**Seed:** `tests/auth.setup.ts`

#### 4.1. 4.1. Paginazione con 25 righe

**File:** `tests/admin/invioFatture/paginazione.spec.ts`

**Steps:**
  1. Mockare la lista con 25 righe e aprire la pagina
    - expect: 10 righe, label '1-10 of 25', 'Go to previous page' disabilitato
    - expect: Nessuna ulteriore chiamata di rete al cambio pagina (slice client-side)
  2. Cliccare 'Go to next page' due volte
    - expect: Pagina 2: righe 11-20; pagina 3: 5 righe, label '21-25 of 25'
    - expect: 'Go to next page' disabilitato all'ultima pagina

#### 4.2. 4.2. Cambio righe per pagina

**File:** `tests/admin/invioFatture/paginazione.spec.ts`

**Steps:**
  1. Andare a pagina 2 e cambiare 'Rows per page' (valori MUI di default 10/25/50/100, verificare)
    - expect: Si torna a pagina 1 con il nuovo numero di righe e label coerente

#### 4.3. 4.3. Filtra e Annulla riportano a pagina 1

**File:** `tests/admin/invioFatture/paginazione.spec.ts`

**Steps:**
  1. Andare a pagina 2, cliccare 'Filtra'
    - expect: Label '1-10 of N'
  2. Andare a pagina 2, cliccare 'Annulla filtri' (dopo aver modificato un filtro)
    - expect: Label '1-10 of N'

#### 4.4. 4.4. Cambio filtro azzera paginazione

**File:** `tests/admin/invioFatture/paginazione.spec.ts`

**Steps:**
  1. Andare a pagina 2 e cambiare un filtro senza Filtra
    - expect: Grid vuota, label '0-0 of 0'

#### 4.5. 4.5. Paginazione del dettaglio (collapse) indipendente

**File:** `tests/admin/invioFatture/paginazione.spec.ts`

**Steps:**
  1. Espandere una riga con 25 fatture e usare la paginazione del collapse
    - expect: 10 righe per pagina del dettaglio, navigazione indipendente dalla paginazione della grid principale
    - expect: Cambio righe per pagina del collapse non modifica la pagina principale
  2. Con pagina 3 del collapse applicare un filtro che riduce i risultati a 2
    - expect: Il collapse torna alla pagina 1 (useEffect su totalCollapse)

### 5. 5. Persistenza filtri (localStorage)

**Seed:** `tests/auth.setup.ts`

#### 5.1. 5.1. Salvataggio dei filtri al click su Filtra

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Impostare anno, mese, tipologia, stato e cliccare 'Filtra'
    - expect: localStorage 'filters' contiene pathPage '/send/inviofatture', body (anno, mesi, tipologieFattura, statoInvio), valueSelectMonths, valueMulitselectTipologie, page 0, rows

#### 5.2. 5.2. Ripristino dopo reload (filtri, pagina, righe)

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Con 25 righe: Filtra, andare a pagina 2, impostare 'Rows per page' a 10 e ricaricare la pagina
    - expect: Filtri ripristinati senza usare il primo anno
    - expect: Chiamate mesi (anno salvato), stati, tipologie ({anno, mesi}) e lista con il body salvato
    - expect: Pagina e righe per pagina ripristinati (label '11-20 of 25'); stato invio salvato non sovrascritto da 'TUTTE'
    - expect: 'Annulla filtri' visibile se i filtri salvati sono non di default
  2. Cambiare 'Rows per page' (es. 25) e ricaricare
    - expect: Righe per pagina = 25, pagina 0

#### 5.3. 5.3. Annulla filtri pulisce la persistenza

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Applicare filtri, cliccare 'Annulla filtri' e ricaricare
    - expect: localStorage 'filters' assente, filtri di default e prima pagina

#### 5.4. 5.4. Filtri di un'altra pagina non vengono riutilizzati

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Impostare in localStorage 'filters' con pathPage diverso (es. '/send/fatturazione') e aprire la pagina
    - expect: La chiave 'filters' viene rimossa (useSavedFilters), pagina con filtri di default

#### 5.5. 5.5. Navigazione verso altra pagina e ritorno

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Applicare un filtro, aprire 'Fatturazione' dal menu e tornare a 'Invio a SAP'
    - expect: Il filtro salvato di Invio a SAP viene ripristinato oppure rimosso (se l'altra pagina ha scritto 'filters'): documentare il comportamento reale

#### 5.6. 5.6. Paginazione prima di aver mai cliccato Filtra

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Primo accesso (senza filtri salvati), andare a pagina 2 e ricaricare
    - expect: Comportamento attuale: la pagina non viene salvata (handleChangePage aggiorna solo se filters.body esiste), si torna a pagina 1. Documentare e verificare con il team se atteso - vedi bug 10

#### 5.7. 5.7. Filtri salvati non piu' validi o JSON malformato

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Impostare 'filters' con anno non presente in /anni o con JSON malformato e aprire la pagina
    - expect: Nessun crash della pagina (nota: JSON.parse non protetto in useSavedFilters, JSON malformato puo' generare errore di rendering - documentare)

### 6. 6. Collapse delle righe e caricamento dettaglio

**Seed:** `tests/auth.setup.ts`

#### 6.1. 6.1. Apertura riga: caricamento dettaglio

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Cliccare 'expand row' sulla riga INVIATE
    - expect: POST /dettaglio con {annoRiferimento, meseRiferimento, tipologiaFattura, statoInvio, page:1, pageSize:500}
    - expect: Durante il caricamento il checkbox principale mostra uno spinner e nel collapse compare 'Caricamento...'
    - expect: Compare il blocco 'Dettaglio Fatture' con intestazioni Progressivo, T. Fattura, Stato Invio, Ragione Sociale, Importo, FK ID Doc., D. Fat., D. Ultima Gen., File JSON, Date Invio
    - expect: Chip stato dettaglio: 'Inviata' (numeroInvii 1) e 'Re-Inviata' (numeroInvii > 1); per DA_INVIARE 'Da inviare'; IN_ELABORAZIONE 'Elaborazione'
  2. Richiudere la riga
    - expect: Il collapse si chiude (unmountOnExit)

#### 6.2. 6.2. Dettaglio multipagina (pageSize 500)

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Mock dettaglio con count 1200 (3 pagine: 500, 500, 200) e aprire la riga
    - expect: Chiamate sequenziali page 1, 2, 3 (la n+1 parte solo dopo la n)
    - expect: La prima pagina e' mostrata subito, le successive aggiungono righe
    - expect: Totale righe nel collapse = 1200 (paginatore del collapse '1-10 of 1200' al termine)

#### 6.3. 6.3. Cache dei dettagli già caricati

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Aprire la riga, chiuderla e riaprirla
    - expect: Nessuna nuova chiamata /dettaglio alla riapertura (rowsCompleteRef)
    - expect: I filtri del collapse ripartono vuoti e la lista e' quella completa
  2. Aprire la stessa riga dopo un 'Filtra'
    - expect: La cache viene azzerata: nuova chiamata /dettaglio

#### 6.4. 6.4. Filtro Ragione Sociale (debounce 2000 ms, min 3 caratteri)

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Aprire la riga (page.clock installato), digitare 'ro' in Ragione Sociale e avanzare di 2500 ms
    - expect: Nessun filtro applicato (minimo 3 caratteri), la lista resta completa
  2. Digitare 'roma' e avanzare di 2500 ms
    - expect: Il loader di collapse e' visibile durante il debounce; poi sono mostrate solo le fatture con ragioneSociale che contiene 'roma' (case-insensitive)
    - expect: Nessuna chiamata di rete aggiuntiva
  3. Svuotare il campo e avanzare di 2500 ms
    - expect: Tornano tutte le fatture
  4. Applicare 'abc' (3 caratteri), poi ridurre a 'ab'
    - expect: Comportamento attuale: il filtro 'abc' resta applicato finche' non si svuota - vedi bug 14

#### 6.5. 6.5. Filtro Progressivo

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Digitare '123' nel campo Progressivo e attendere il debounce
    - expect: Sono mostrate le fatture il cui progressivo contiene '123' (match 'includes' su stringa)
  2. Digitare 12 (2 caratteri)
    - expect: Nessun filtro applicato

#### 6.6. 6.6. Filtro Data Fattura

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Selezionare una data nel filtro Data Fattura (date_from_to)
    - expect: Dopo il debounce solo le fatture con quella data (confronto toDateString)
    - expect: Fatture senza dataFattura escluse

#### 6.7. 6.7. Filtro Tipologia Invio (Tutte / Inviate / Re-inviate)

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Nella riga INVIATE selezionare 'Inviate'
    - expect: Solo fatture con numeroInvii < 2
  2. Selezionare 'Re-inviate'
    - expect: Solo fatture con numeroInvii > 1
  3. Selezionare 'Tutte'
    - expect: Tutte le fatture
  4. Aprire la riga DA_INVIARE
    - expect: Il filtro Tipologia Invio e' nascosto (hidden)

#### 6.8. 6.8. Filtri combinati e nessun risultato

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Combinare Ragione Sociale + Re-inviate con valori incompatibili
    - expect: Messaggio 'Nessuna fattura disponibile' nel collapse
    - expect: Il paginatore del collapse mostra 0

#### 6.9. 6.9. Filtri disabilitati durante il caricamento del dettaglio

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Ritardare la risposta /dettaglio e aprire la riga
    - expect: Ragione Sociale, Progressivo, Data Fattura, Tipologia Invio e 'Generazione Json' disabilitati finche' il caricamento non termina

#### 6.10. 6.10. Reset dei collapse al click su Filtra

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Aprire due righe e cliccare 'Filtra'
    - expect: Tutte le righe collapse sono chiuse (collapseResetKey cambia la key delle righe)

#### 6.11. 6.11. Errore sul caricamento del dettaglio

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Mockare /dettaglio con 500 e aprire la riga
    - expect: Alert 'Dettaglio momentaneamente non disponibile' (ERROR_LIST_JSON_TO_SAP)
    - expect: Loader di collapse rimosso, spinner sul checkbox rimosso, tabella dettaglio vuota
  2. Mockare /dettaglio con 401 / errore di rete
    - expect: manageError (alert di autenticazione / Network Error)
  3. Mockare page 1 ok e page 2 con 500 (count 1200)
    - expect: Resta visibile il dettaglio parziale (500 righe), alert 'Dettaglio momentaneamente non disponibile', la riga non viene marcata come completa: una nuova apertura rifa' la chiamata

#### 6.12. 6.12. Loader di collapse condiviso tra righe aperte

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Aprire la riga A (caricata) e poi la riga B con risposta ritardata
    - expect: Atteso: A resta visibile; comportamento attuale: collapseDataLoading e' uno stato unico, quindi anche A mostra 'Caricamento...' - vedi bug 13

#### 6.13. 6.13. Copia nome file JSON e pulsante Date Invio

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Cliccare l'icona 'File JSON' di una fattura con nomeFile
    - expect: Snackbar 'Nome del file copiato!' e nome nella clipboard
  2. Verificare fatture con nomeFile null o ''
    - expect: Icona disabilitata
  3. Verificare il pulsante 'Date di invio'
    - expect: Disabilitato se storicoInvii e' vuoto o statoInvio e' DA_INVIARE, abilitato negli altri casi

### 7. 7. Selezione fatture

**Seed:** `tests/auth.setup.ts`

#### 7.1. 7.1. Checkbox principale: apre il collapse, carica e seleziona tutto

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Cliccare il checkbox della riga DA_INVIARE (3 fatture) senza aver aperto la riga
    - expect: La riga si apre, spinner sul checkbox principale e sui checkbox del collapse durante il caricamento (rowLoading 'all')
    - expect: Dopo il caricamento: checkbox principale e tutti i checkbox delle fatture spuntati
    - expect: Contatore '3  Selezionate'
    - expect: Bottone 'Generazione Json' del collapse abilitato
  2. Cliccare di nuovo il checkbox principale
    - expect: Tutte le selezioni rimosse, contatore scompare, bottone 'Generazione Json' disabilitato

#### 7.2. 7.2. Checkbox principale con riga gia' caricata

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Aprire la riga, attendere il caricamento e cliccare il checkbox principale
    - expect: Nessuna nuova chiamata /dettaglio
    - expect: Tutte le fatture selezionate

#### 7.3. 7.3. Selezione di una singola fattura

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Aprire la riga e spuntare una sola fattura
    - expect: Contatore '1  Selezionate', il checkbox principale NON e' spuntato (selezione parziale)
    - expect: 'Generazione Json' abilitato
  2. Spuntare tutte le fatture una per una
    - expect: Il checkbox principale diventa spuntato quando il numero selezionato = numero totale delle fatture
  3. Togliere la spunta a una fattura
    - expect: Il checkbox principale si deseleziona, contatore decrementato

#### 7.4. 7.4. Altre righe disabilitate quando c'e' una selezione

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Selezionare una fattura nella riga DA_INVIARE
    - expect: I checkbox principali delle altre righe (diverso anno/mese/tipologia) sono disabilitati
    - expect: I checkbox del collapse di altre righe aperte sono disabilitati
  2. Deselezionare tutto
    - expect: Le altre righe tornano abilitate
  3. Righe con stessa tipologia/anno/mese ma stato diverso
    - expect: Il confronto per disabilitare usa solo anno, mese e tipologia (non lo stato): documentare il comportamento reale

#### 7.5. 7.5. Riga IN_ELABORAZIONE non selezionabile

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Osservare il checkbox principale della riga IN_ELABORAZIONE
    - expect: Disabilitato
  2. Aprire la riga e osservare i checkbox del collapse
    - expect: Anch'essi disabilitati (disabled si calcola su row.statoInvio)

#### 7.6. 7.6. Checkbox disabilitati durante il caricamento

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Ritardare /dettaglio e cliccare il checkbox principale
    - expect: Durante il caricamento il checkbox principale e' sostituito dallo spinner e non e' cliccabile
    - expect: Aprendo la riga col pulsante 'expand row' lo spinner e' presente solo sul checkbox principale
  2. Cliccare il checkbox di un'altra riga mentre il caricamento precedente e' in corso
    - expect: La risposta della prima riga viene scartata (lastCheckboxKeyRef): resta selezionata solo la seconda

#### 7.7. 7.7. Selezione con filtri collapse attivi

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Aprire la riga, applicare un filtro collapse e cliccare il checkbox principale
    - expect: Vengono selezionate TUTTE le fatture della riga (copia originale), non solo quelle filtrate, contatore = totale riga
  2. Con filtro attivo deselezionare una fattura visibile
    - expect: Il checkbox principale si deseleziona

#### 7.8. 7.8. Selezione azzerata al cambio filtro o Annulla

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Selezionare fatture e cambiare un filtro
    - expect: Contatore sparisce, grid svuotata
  2. Selezionare fatture e cliccare 'Filtra' senza cambiare filtri
    - expect: Atteso: selezione azzerata (grid ricaricata e righe chiuse). Comportamento attuale: onButtonFiltra non azzera elementsSelected e il contatore resta - vedi bug 12

#### 7.9. 7.9. Ricarica lista conserva stato chip dopo selezione di fatture re-inviate

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Aprire la riga INVIATE e selezionare una fattura con numeroInvii 2
    - expect: Selezionata, contatore '1  Selezionate', chip 'Re-Inviata'

### 8. 8. Lock di generazione JSON

**Seed:** `tests/auth.setup.ts`

#### 8.1. 8.1. Lock attivo al caricamento

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Mockare GET /lock con {batchId:'abc'} e aprire la pagina
    - expect: Banner role=status 'Generazione JSON in corso: selezione e download sono temporaneamente disabilitati. Riprova tra qualche minuto.' al posto del contatore
    - expect: Tutti i checkbox principali e del collapse disabilitati
    - expect: 'Download Risultati' e 'Download Fatture Re-inviate' disabilitati
    - expect: 'Generazione Json' del collapse disabilitato

#### 8.2. 8.2. Lock inattivo: nessun banner

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Mockare GET /lock con {} (senza batchId)
    - expect: Nessun banner, controlli abilitati

#### 8.3. 8.3. Polling ogni 60 secondi e rilascio del lock

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Installare page.clock, mock /lock attivo e aprire la pagina; selezionare nulla
    - expect: Una chiamata /lock al caricamento
  2. Avanzare il clock di 60 s
    - expect: Seconda chiamata /lock (poi una ogni minuto finche' si resta sulla pagina)
  3. Cambiare il mock in {} e avanzare di altri 60 s
    - expect: Banner scompare, controlli riabilitati
    - expect: Viene richiamata la POST lista (passaggio true -> false) e la grid si aggiorna con i dati del mock aggiornato
  4. Navigare in un'altra pagina e avanzare il clock
    - expect: Nessuna ulteriore chiamata /lock (clearInterval al unmount)

#### 8.4. 8.4. Lock che si attiva con selezione presente

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Selezionare delle fatture, poi far rispondere /lock con batchId al polling successivo
    - expect: La selezione viene svuotata (contatore sostituito dal banner), checkbox disabilitati

#### 8.5. 8.5. Errore non-401 sul lock => lock attivo

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Mockare /lock con 500 (e poi con errore di rete)
    - expect: Lock considerato attivo: banner visibile, controlli disabilitati, nessun alert di errore

#### 8.6. 8.6. 401 sul lock

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Mockare /lock con 401
    - expect: manageError mostra l'alert di non autenticato e redirect; il lock non viene considerato attivo

#### 8.7. 8.7. Lock rilasciato ricarica con i filtri correnti

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Con lock attivo cambiare un filtro senza premere Filtra, poi rilasciare il lock
    - expect: Atteso: ricarica con i filtri applicati. Comportamento attuale: getLista usa bodyFatturazione corrente (filtro non applicato) - vedi bug 15

### 9. 9. Modale Generazione JSON

**Seed:** `tests/auth.setup.ts`

#### 9.1. 9.1. Apertura modale con loading sul bottone

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare fatture e cliccare 'Generazione Json'
    - expect: Il bottone mostra uno spinner (generateLoading) e poi si apre la modale 'Fatture Selezionate' con contatore
    - expect: Colonne: Ragione Sociale, Anno Riferimento, Mese Riferimento, Tipologia Fattura, N. Invio
    - expect: Bottone 'Prosegui' presente
  2. Premere Escape o il pulsante di chiusura (closeIcon)
    - expect: La modale si chiude, selezione mantenuta
  3. Cliccare sul backdrop
    - expect: La modale NON si chiude (closeOnBackdropClick false)

#### 9.2. 9.2. 'Generazione Json' disabilitato senza selezione

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Aprire una riga senza selezionare fatture
    - expect: 'Generazione Json' disabilitato
  2. Con lock attivo, o con selezione appartenente a un'altra riga
    - expect: 'Generazione Json' disabilitato

#### 9.3. 9.3. DA_INVIARE: nota generale obbligatoria (>= 3 parole)

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare fatture DA_INVIARE e aprire la modale
    - expect: Visibile il campo 'Inserisci una nota (obbligatoria)' e NON le colonne 'N. Doc. Di Storno' e 'Nota' per fattura
    - expect: 'Prosegui' disabilitato
    - expect: Il campo e' in errore (nota vuota)
  2. Digitare 'due parole' (2 parole, 11 caratteri)
    - expect: 'Prosegui' disabilitato (meno di 3 parole)
    - expect: Il campo non e' in errore (length >= 10) - incoerenza, vedi bug 7
  3. Digitare 'nota di test valida' (>= 3 parole)
    - expect: 'Prosegui' abilitato
  4. Digitare '1 2 3 4 5' o solo numeri/spazi
    - expect: 'Prosegui' disabilitato (le cifre non contano come parole)
  5. Digitare 'a b c' (3 parole, 5 caratteri)
    - expect: 'Prosegui' abilitato ma campo in errore (length < 10) - vedi bug 7
  6. Digitare '*** *** ***'
    - expect: Considerato valido (l'asterisco conta come parola): documentare

#### 9.4. 9.4. Data Fattura non richiesta per fatture mai inviate

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Aprire la modale con sole fatture numeroInvii 0
    - expect: Il DatePicker 'Data Fattura' non e' presente

#### 9.5. 9.5. Re-invio: nota e numero doc. storno per ogni fattura

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare 2 fatture INVIATE e aprire la modale
    - expect: Colonne 'N. Doc. Di Storno' e 'Nota' visibili per ogni fattura, nessuna nota generale
    - expect: 'Prosegui' disabilitato, campi vuoti in errore (rossi)
  2. Compilare nota valida e storno '123456789' (9 cifre) per la fattura 1
    - expect: Campo storno in errore, 'Prosegui' ancora disabilitato
  3. Digitare storno '12345678901' (11 cifre) e 'ABC1234567' (alfanumerico)
    - expect: Campo in errore, 'Prosegui' disabilitato
  4. Digitare storno '1234567890' (10 cifre) con spazi attorno
    - expect: Valido (trim)
  5. Nota con 2 parole
    - expect: Campo nota in errore, 'Prosegui' disabilitato
  6. Compilare correttamente solo la fattura 1
    - expect: 'Prosegui' resta disabilitato finche' anche la fattura 2 e' valida
  7. Compilare correttamente entrambe
    - expect: 'Prosegui' abilitato (se non serve Data Fattura)

#### 9.6. 9.6. Data Fattura obbligatoria se esiste almeno una fattura con numeroInvii > 0

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare una fattura numeroInvii 1 e aprire la modale, compilare nota e storno validi
    - expect: Il campo 'Data Fattura' (required) e' mostrato con stato errore
    - expect: 'Prosegui' disabilitato
  2. Digitare una data incompleta/non valida (es. 31/02/2026)
    - expect: 'Prosegui' resta disabilitato (isDateInvalid)
  3. Digitare una data valida 15/11/2026
    - expect: Campo non piu' in errore, 'Prosegui' abilitato
  4. Svuotare la data
    - expect: Torna errore e 'Prosegui' disabilitato

#### 9.7. 9.7. Persistenza dei valori digitati nella modale

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Compilare nota/storno, chiudere la modale e riaprirla (stessa selezione)
    - expect: I valori digitati sono conservati (inputFattureRef)
  2. Cambiare la selezione (aggiungere/togliere una fattura) e riaprire
    - expect: I valori delle fatture ancora selezionate sono conservati, la nuova fattura e' vuota e in errore

#### 9.8. 9.8. Invio DA_INVIARE: body della PUT /genera con selezione totale

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Spuntare il checkbox principale della riga DA_INVIARE (3 fatture), aprire la modale, inserire nota valida e premere 'Prosegui'
    - expect: PUT /api/fatture/invio-sap/genera con body {anno, mese, tipologiaFattura, statoInvio:'DA_INVIARE', allSelected:true, idFatture:[], idFattureEscluse:[], nota:'<testo>', numeroDocumentoStorno:''}

#### 9.9. 9.9. Invio DA_INVIARE: selezione parziale / esclusioni

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare solo 2 delle 3 fatture una a una e premere 'Prosegui'
    - expect: Body: allSelected false, idFatture:[id1,id2], idFattureEscluse:[]
  2. Selezionare tutto col principale e poi togliere una fattura, premere 'Prosegui'
    - expect: Body: allSelected true, idFatture:[], idFattureEscluse:[idTolta]
  3. Come sopra ma con un filtro collapse che nasconde la fattura tolta
    - expect: Atteso: idFattureEscluse contiene comunque la fattura deselezionata. Test test.fail() finche' non corretto - vedi bug 5

#### 9.10. 9.10. Re-invio: body della PUT /reinvia

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare 2 fatture INVIATE (una con numeroInvii 0 e una con 1), compilare i campi, impostare Data Fattura 15/11/2026 e premere 'Prosegui'
    - expect: PUT /api/fatture/invio-sap/reinvia con body {anno, mese, tipologiaFattura, dataFattura:'2026-11-15', fatture:[{idFattura, nota, numeroDocumentoStorno},...]}
    - expect: Non viene chiamata /genera
  2. Ripetere con fatture tutte con numeroInvii 0
    - expect: Body senza la chiave dataFattura (undefined)
  3. Verificare la data a cavallo del fuso (es. 01/01/2026)
    - expect: dataFattura '2026-01-01' senza slittamento di giorno

#### 9.11. 9.11. Successo: presa in carico e lock

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Premere 'Prosegui' con mock PUT 200 (dopo cambio mock lista e lock attivo)
    - expect: La modale si chiude, modale 'Loading...' durante l'operazione
    - expect: Viene richiamata la POST lista (grid ricaricata, collapse chiusi)
    - expect: Compare l'alert 'Operazione andata a buon fine' (INSER_DELETE_WHITE_LIST)
    - expect: Viene attivato il lock locale: banner visibile, checkbox e download disabilitati, selezione e nota azzerate (rimessa a vuoto anche la data fattura)
    - expect: Riaprendo la modale per una nuova selezione nota e data sono vuote

#### 9.12. 9.12. Errore LOCK_ATTIVO

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Mockare PUT /genera con status 409/400 e body {motivo:'LOCK_ATTIVO'} e premere 'Prosegui'
    - expect: Alert 'Non è possibile effettuare l'operazione. Un altro processo di generazione JSON è in esecuzione.'
    - expect: La selezione e la nota restano (nessun reset)
    - expect: Atteso: il lock viene attivato (banner). Comportamento attuale: il lock non viene attivato fino al successivo polling - vedi bug 6

#### 9.13. 9.13. Errore generico

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Mockare PUT /genera con 500 (e PUT /reinvia con 500, e errore di rete)
    - expect: Alert 'L'operazione non è andata a buon fine. Contattare l'assistenza'
    - expect: Modale Loading chiuso, selezione, nota e data fattura azzerate
    - expect: La lista non viene ricaricata

#### 9.14. 9.14. 401 sulla generazione

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Mockare PUT con 401
    - expect: Comportamento attuale: viene mostrato 'GENERICO_KO' invece del messaggio di autenticazione; documentare

#### 9.15. 9.15. Modale con molte fatture (performance)

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Selezionare 1200 fatture e aprire la modale
    - expect: Il bottone mostra lo spinner finche' la modale non e' renderizzata
    - expect: La digitazione in una riga non rallenta le altre (ref + conteggio invalidi)
    - expect: Il contatore della modale mostra 1200

### 10. 10. Download risultati

**Seed:** `tests/auth.setup.ts`

#### 10.1. 10.1. Download Risultati

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Con dati in grid cliccare 'Download Risultati'
    - expect: Modale 'Downloading...' visibile e poi chiuso
    - expect: POST /api/fatture/invio-sap/download con body {anno, mesi, tipologieFattura, statoInvio} correnti
    - expect: Evento download con filename 'Lista Invio a SAP.xlsx'

#### 10.2. 10.2. Download Fatture Re-inviate

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Cliccare 'Download Fatture Re-inviate'
    - expect: POST /api/fatture/invio-sap/download/reinviate con lo stesso body
    - expect: Filename 'Lista Fatture Re-Inviate SAP.xlsx'

#### 10.3. 10.3. Download usa i filtri impostati

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Impostare filtri, 'Filtra' e scaricare
    - expect: Il body contiene i filtri applicati
  2. Cambiare un filtro senza Filtra
    - expect: Entrambi i download sono disabilitati perche' la grid e' stata svuotata

#### 10.4. 10.4. Pulsanti disabilitati con lista vuota o lock

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Lista vuota
    - expect: Entrambi i pulsanti disabilitati
  2. Lock attivo con lista piena
    - expect: Entrambi i pulsanti disabilitati

#### 10.5. 10.5. Errore di download

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Mockare /download con 500 (response.ok=false) e cliccare 'Download Risultati'
    - expect: Nessun file scaricato
    - expect: Modale 'Downloading...' chiuso
    - expect: Viene mostrato l'errore di download (apiError '404_DOWNLOAD')
  2. Ripetere per /download/reinviate e con errore di rete (route.abort)
    - expect: Stesso comportamento

#### 10.6. 10.6. Doppio click ravvicinato

**File:** `tests/admin/invioFatture/download.spec.ts`

**Steps:**
  1. Ritardare la risposta e cliccare due volte il pulsante
    - expect: Il modale 'Downloading...' blocca il secondo click: una sola richiesta

### 11. 11. Storico Invio (dialog)

**Seed:** `tests/auth.setup.ts`

#### 11.1. 11.1. Apertura dialog con storico valorizzato

**File:** `tests/admin/invioFatture/storico-invio.spec.ts`

**Steps:**
  1. Aprire la riga INVIATE e cliccare 'Date di invio' (icona elenco) di una fattura con storicoInvii
    - expect: Dialog 'Storico Invio' aperto
    - expect: Per ogni voce: testo (nota), data in formato it-IT, 'Azione :' con chip (INVIATA / RE_INVIATA) e, se presente, 'Data Fattura :' con chip
    - expect: Le voci sono separate da Divider
  2. Chiudere il dialog
    - expect: Dialog chiuso

#### 11.2. 11.2. Storico vuoto

**File:** `tests/admin/invioFatture/storico-invio.spec.ts`

**Steps:**
  1. Aprire il dialog con storicoInvii = [] (se il pulsante fosse abilitato) o forzare array vuoto riaprendo dopo clearAction
    - expect: Testo 'Nessuna nota disponibile.'
  2. Verificare lo stato del pulsante
    - expect: Disabilitato quando storicoInvii.length === 0 o statoInvio DA_INVIARE

#### 11.3. 11.3. Riapertura con dati di fattura diversa

**File:** `tests/admin/invioFatture/storico-invio.spec.ts`

**Steps:**
  1. Aprire lo storico di una fattura, chiudere, aprire quello di un'altra
    - expect: Il dialog mostra solo le voci della seconda fattura (clearAction svuota l'array)

#### 11.4. 11.4. Colore chip per azione

**File:** `tests/admin/invioFatture/storico-invio.spec.ts`

**Steps:**
  1. Aprire lo storico con azione INVIATA e RE_INVIATA
    - expect: INVIATA: sfondo #B5E2B4
    - expect: RE_INVIATA: atteso #B5E2B4. Comportamento attuale: valore '##B5E2B4' non valido, nessun colore - vedi bug 3

## Possibili bug

### 12. Possibili bug individuati (da verificare dal vivo)

**Seed:** `tests/auth.setup.ts`

#### 12.1. Bug 1 - Anno: getTipologieFattura chiamata con l'anno vecchio

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Dove: src/page/prod_pn/invioFatture.tsx, extraCodeOnChange del filtro Anno: getTipologieFattura({anno:bodyFatturazione.anno,mesi:[]}) usa lo stato della closure (anno precedente) invece del valore appena selezionato 'e'. Scenario: filtri 2.3. Test da marcare test.fail().
    - expect: Atteso: POST /tipologie con l'anno appena selezionato; attuale: anno precedente, quindi le tipologie mostrate non corrispondono all'anno scelto (confermato dalla lettura del codice)

#### 12.2. Bug 2 - getFattureCompleteRiga ignora statoInvio nel fallback

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Dove: invioFatture.tsx, getFattureCompleteRiga: statoInvio e' destrutturato (da row.id.split('|') e da el.id) ma non confrontato; il fallback (riga non ancora caricata) fa find su tipologia+anno+mese e restituisce la prima riga, anche con stato diverso. Usato da manageStateCheckbox a ogni render e da manageCheckbox. Scenario: lista con due righe stessa tipologia/anno/mese ma stati diversi (es. DA_INVIARE e INVIATE).
    - expect: Atteso: il confronto includa lo stato; attuale: righe con stato diverso collidono (numero fatture e stato del checkbox principale calcolati sulla riga sbagliata). Confermato dal codice.

#### 12.3. Bug 3 - Colore chip RE_INVIATA con doppio '#'

**File:** `tests/admin/invioFatture/storico-invio.spec.ts`

**Steps:**
  1. Dove: DilogContentList in invioFatture.tsx: colorChip = '##B5E2B4' per azione RE_INVIATA (INVIATA usa '#B5E2B4'). Scenario 11.4.
    - expect: Atteso: sfondo verde #B5E2B4; attuale: valore CSS non valido, il chip resta senza colore (confermato dal codice)

#### 12.4. Bug 4 - manageCheckboxCollapse aggiunge oggetti parziali

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Dove: invioFatture.tsx, manageCheckboxCollapse: selezionando una singola fattura viene aggiunto un oggetto con soli annoRiferimento, meseRiferimento, tipologiaFattura, idFattura, statoInvio, ragioneSociale, numeroInvii, dataFattura (mancano nota, numeroDocumentoStorno, progressivo, storicoInvii, importo...). Con il checkbox principale invece viene usato l'oggetto completo del BE.
    - expect: Attuale: le due modalita' di selezione producono elementi con forma diversa (oggi non rompe il flusso perche' il codice usa nota ?? '' e numeroDocumentoStorno ?? ''), ma e' una fragilita'/incoerenza: test sul body della PUT /reinvia con selezione singola e con selezione totale devono produrre la stessa struttura (confermato dal codice, severita' bassa)

#### 12.5. Bug 5 - idFattureEscluse calcolato dalla lista filtrata dal collapse (RISOLTO: generaJsonToSAP usa originalFattureRef)

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Dove: generaJsonToSAP: allFattureInsideMainRow usa listaFatture.find(...).fatture, che e' la lista filtrata dai filtri del collapse (applyFiltersCollapse sostituisce item.fatture); la copia completa e' in originalFattureRef. Scenario 9.9 (terzo passo): selezionare tutto col checkbox principale, deselezionare la fattura X, applicare un filtro collapse che nasconde X, premere Genera.
    - expect: Atteso: idFattureEscluse=[X]; attuale: X non appare tra le escluse (mancantiInB e' calcolato sulle sole fatture visibili) e verrebbe inviata a SAP pur essendo stata deselezionata (confermato dal codice, severita' alta)

#### 12.6. Bug 6 - Lock attivato solo dopo getLista e non sul LOCK_ATTIVO

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Dove: generaJsonToSAP: setLockIsActive(true) viene eseguito dopo await getLista(...) (la grid mostra per un attimo checkbox abilitati dopo la PUT riuscita) e nel ramo errore LOCK_ATTIVO non viene mai chiamato (il lock e' riconosciuto solo al polling successivo, fino a 60 s dopo; nel frattempo la selezione resta e si puo' riaprire la modale). Scenari 9.11 e 9.12.
    - expect: Atteso: lock attivato subito e selezione azzerata; attuale: finestra di incoerenza (confermato dal codice, severita' media)

#### 12.7. (RISOLTO: regola unica isValidNotaInvioSap - almeno 3 parole, 10-500 caratteri - per errore del campo e bottone) Bug 7 - Criterio errore nota diverso dalla validazione del bottone

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Dove: ModalContentFattureSelezionate: <NotaTextField error={nota.length < 10}> (e helper 'min 10 max 500 caratteri'), ma 'Prosegui' usa isValidText2NotaPii (almeno 3 parole). Scenario 9.3.
    - expect: Attuale: 'a b c' => campo rosso ma 'Prosegui' abilitato; 'abcdefghijkl' => campo non rosso ma 'Prosegui' disabilitato (confermato dal codice). Atteso: un unico criterio. Inoltre maxLength 500 non e' applicato come limite sull'input.

#### 12.8. Bug 8 - Nome e commento di showStornoNota invertiti

**File:** `tests/admin/invioFatture/modale-generazione.spec.ts`

**Steps:**
  1. Dove: ModalContentFattureSelezionate: const showStornoNota = elementsSelected.some(el => el.statoInvio === 'DA_INVIARE') e il commento dice che le colonne sono visibili solo se NON 'Da inviare'. Il comportamento e' corretto (le colonne storno/nota sono nascoste con DA_INVIARE) ma il nome della variabile e' l'opposto (dovrebbe chiamarsi hideStornoNota).
    - expect: Problema di manutenibilita', nessun impatto funzionale (confermato dal codice, severita' bassa). Coperto da 9.3 e 9.5.

#### 12.9. Bug 9 - allElementsSelected non resettato da clearOnChangeFilter e Annulla

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Dove: clearOnChangeFilter e onButtonAnnulla svuotano elementsSelected ma non allElementsSelected (resta true se prima era selezionata un'intera riga). Anche manageCheckboxCollapse non lo aggiorna. Scenario: selezionare l'intera riga col principale, cambiare un filtro, premere Filtra, aprire una riga e selezionare una singola fattura, premere Genera.
    - expect: Attuale: body con allSelected true, idFatture [] e idFattureEscluse con tutte le altre fatture invece di allSelected false e idFatture [id] (equivalente solo se la lista della riga e' completa, altrimenti rischio di invio non voluto, vedi bug 5). Atteso: allSelected coerente con la selezione (confermato dal codice, severita' media).

#### 12.10. Bug 10 - Pagina/righe persistite solo se esistono filtri salvati

**File:** `tests/admin/invioFatture/persistenza-filtri.spec.ts`

**Steps:**
  1. Dove: handleChangePage e handleChangeRowsPerPage aggiornano il localStorage solo se filters.body esiste (cioe' dopo almeno un 'Filtra'). Dopo 'Annulla filtri' (resetFilters) o al primo accesso, cambiare pagina/righe non viene salvato e il reload torna a pagina 1 / 10 righe. Scenario 5.6.
    - expect: Comportamento incoerente rispetto al caso con filtri applicati (confermato dal codice, severita' bassa; verificare se voluto)

#### 12.11. Bug 11 - Prima chiamata di lista con statoInvio vuoto

**File:** `tests/admin/invioFatture/filtri.spec.ts`

**Steps:**
  1. Dove: getAnni (caso senza filtri salvati): getLista({...bodyFatturazione, anno}) usa lo stato iniziale con statoInvio '' (setBodyFatturazione/getStati sono asincroni), mentre 'Filtra' dopo il caricamento invia 'TUTTE'. Scenario 2.1.
    - expect: Attuale: la prima POST ha statoInvio '' e le successive 'TUTTE'; atteso body identico (dipende dal BE, severita' bassa)

#### 12.12. Bug 12 - 'Filtra' non azzera la selezione

**File:** `tests/admin/invioFatture/selezione.spec.ts`

**Steps:**
  1. Dove: onButtonFiltra ricarica la lista e chiude i collapse ma non svuota elementsSelected/allElementsSelected (lo fanno solo clearOnChangeFilter, Annulla e il lock). Scenario 7.8.
    - expect: Attuale: dopo Filtra senza modifiche il contatore 'N Selezionate' resta, le righe sono richiuse con dati nuovi e le altre righe risultano disabilitate; la generazione puo' usare fatture della lista precedente. Atteso: selezione azzerata (confermato dal codice, severita' media).

#### 12.13. Bug 13 - collapseDataLoading e' condiviso da tutte le righe (RISOLTO: loader per riga tramite collapseLoadingRows)

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Dove: unico stato collapseDataLoading in InvioFatture, impostato da handleGetDetailsRowCollapsed e da FiltersCollapseInvioFatture (onLoading durante il debounce). Con piu' righe aperte il caricamento/debounce di una mostra 'Caricamento...' anche nelle altre. Scenario 6.12.
    - expect: Atteso: loader per riga; attuale: loader globale (confermato dal codice, severita' bassa)

#### 12.14. Bug 14 - Filtro testuale collapse con 1-2 caratteri non rimuove il filtro precedente

**File:** `tests/admin/invioFatture/collapse.spec.ts`

**Steps:**
  1. Dove: filtersCollapseInvioFatture.tsx, useEffect: se ragioneSociale/progressivo ha 1-2 caratteri esce senza chiamare onFilter. Scenario: applicare 'abc' e poi cancellare un carattere ('ab').
    - expect: Attuale: la tabella resta filtrata per 'abc' mentre il campo mostra 'ab'. Atteso: ripristino della lista completa o messaggio sul minimo 3 caratteri (confermato dal codice, severita' bassa)

#### 12.15. Bug 15 - Rilascio lock ricarica con i filtri non applicati

**File:** `tests/admin/invioFatture/lock.spec.ts`

**Steps:**
  1. Dove: useEffect su lockIsActive chiama getLista(bodyFatturazione, page) con i filtri correnti (anche se modificati e non confermati con 'Filtra'), e non aggiorna il localStorage 'filters'. Scenario 8.7.
    - expect: Attuale: la grid mostra dati di filtri diversi da quelli salvati in localStorage; atteso: usare i filtri applicati (confermato dal codice, severita' bassa)
