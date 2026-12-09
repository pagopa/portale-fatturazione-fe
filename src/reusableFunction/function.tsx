import dayjs from "dayjs";
import { ArrayTipologieCommesse, DatiModuloCommessaPdf, ModuliCommessa } from "../types/typeModuloCommessaInserimento";
import { month, objMesiWithZero } from "./reusableArrayObj";
import { ManageErrorResponse } from "../types/typesGeneral";
import { Fattura } from "../page/ente/docConEme";
import { NotificheList } from "../types/typeReportDettaglio";

export const fixResponseForDataGrid = <T,>(arr:T[]) =>{
  const res = arr.map( (singlObj:any) =>{    
    return {
      id : Math.random(),
      ...singlObj
    };
  } );
    
  // Group by quarter
  const grouped = res.reduce((acc, moduli) => {
    const { quarter } = moduli;
    if (!acc[quarter]) {
      acc[quarter] = [];
    }
    acc[quarter].push(moduli);
    return acc;
  }, {});
 
  // Convert to desired array structure and sort by quarter
  const arrayQuarters = Object.entries(grouped)
    .map(([quarter, moduli]) => ({ quarter, moduli }))
    .sort((a, b) => {
      const [yearA, qA] = a.quarter.split('-Q').map(Number);
      const [yearB, qB] = b.quarter.split('-Q').map(Number);
      return yearA !== yearB ? yearA - yearB : qA - qB;
    });
  try{
    const result = arrayQuarters.map((el:any)=> {
      return {
        id:el.quarter,
        anno:el.quarter.slice(0,4),
        quarter:el.quarter.slice(5,7),
        stato:el.moduli.filter(el => el.source === "obbligatorio"|| el.source === "facoltativo").length > 0 ? "Da completare" : "Completo",
        //totaleNotifiche:el.moduli.reduce((acc, item) => acc + item.totaleNotifiche, 0),
        arrow:"",
        moduli:el.moduli.map(mod => {
          let inserimentoInfo = {inserimento:"--",color:"#ffffff"};

          if(mod.stato === null ){
            inserimentoInfo = {inserimento:"Non inserito",color:"#FB9EAC"};
          }else{
            inserimentoInfo = {inserimento:"Inserito",color:"#B5E2B4"};
          }

          return {
            id:mod.meseValidita+"/"+mod.annoValidita,
            meseAnno:month[mod.meseValidita-1]+"/"+mod.annoValidita,
            stato:mod.source.charAt(0).toUpperCase() + mod.source.slice(1)||"--",
            inserimento:inserimentoInfo,
            dataInserimento:mod.dataInserimento?.split('T')[0]|| "--",
            dataChiusura:mod.dataChiusura?.split('T')[0]|| "--",
            totaleDig:mod.totaleDigitaleNaz !== null ?mod.totaleDigitaleNaz:"--",
            totaleNotificheDigitaleInternaz:mod.totaleNotificheDigitaleInternaz !== null ? mod.totaleNotificheDigitaleInternaz: "--",
            totaleAR:mod.totaleNotificheAnalogicoARInternaz !== null ?mod.totaleNotificheAnalogicoARInternaz :"--",
            totaleARInt:mod.totaleNotificheAnalogicoARInternaz !== null ? mod.totaleNotificheAnalogicoARInternaz: "--",    
            totaleAnalogico890Naz:mod.totaleNotificheAnalogico890Naz !== null ? mod.totaleNotificheAnalogico890Naz: "--",
            totale:mod.totaleNotifiche !== null ? mod.totaleNotifiche : "--",
            source:mod.source,
            modifica:mod.modifica,
            quarter:el.quarter,
            arrow:""
          };
        })
      };
    });
    return result;
  }catch(err){
    console.log(err);
  }
    
};


export  const calculateTot = (arr:ModuliCommessa[], string:string) =>{
  return arr.reduce((a,b) =>{
    return a + b[string];
  } , 0 );
};

export  const createDateFromString = (string:string) =>{
  const getGiorno = new Date(string).getDate();
  
  const getMese = new Date(string).getMonth() + 1;
  const getAnno = new Date(string).getFullYear();

  return getGiorno+'/'+getMese+'/'+getAnno;
};

export  const replaceDate = (arr:DatiModuloCommessaPdf[], stringToRepace:string, stringToInsert:string) =>{
  return arr.map((singleObj :DatiModuloCommessaPdf ) =>{
    singleObj.tipo = singleObj.tipo.replace(stringToRepace,stringToInsert);
    return singleObj;
  });
};
export const currentMonth = () =>{
  let currString;
  //creo un array di oggetti con tutti i mesi 
    
  if((new Date()).getMonth() === 11){
    currString = '1';
  }else{
    const currentMonth = (new Date()).getMonth() + 2;
    currString = currentMonth.toString();
  }

  return currString;
};

export const getCurrentFinancialYear = () => {
  const thisYear = (new Date()).getFullYear();
  const yearArray = [-1,0,1].map((count) => `${thisYear - count}`);
  return yearArray;
};
export const get2FinancialYear = () => {
  const thisYear = (new Date()).getFullYear();
  const yearArray = [0,1].map((count) => `${thisYear - count}`);
  return yearArray;
};

export const getIdByTipo = (string:string, array:ArrayTipologieCommesse[]) =>{
      
  const getAllObjs = array.map((singleObj)=>{
    return singleObj.tipoSpedizione;
  }).flat().filter((obj)=>{
    return obj.tipo === string;
  });
  return getAllObjs[0].id;
 
};


export const findStatoContestazioni = (code:number) => {
  switch (code) {
    case 0:
      return "Caricamento file";
    case 1:
      return "Inelaborazione";
    case 2:
      return "Notifiche inesistenti";
    case 3:
      return "Notifiche non associate all'Ente xxx";
    case 4:
      return "Notifiche dell'Ente con contratto diverso da: {idContratto}";
    case 5:   
      return "Notifiche non nello stesso periodo di riferimento: {anno} {mese}";
    case 6:
      return "Notifiche già fatturate o asseverate";
    case 7:
      return "Notifiche che non si possono annullare";
    case 8:
      return "Notifiche che non si possono contestare";
    case 9:
      return "Notifiche che non si possono accettare";
    case 10:
      return "Notifiche che non si possono rifiutare";
    case 11:
      return "Processo completato";
    default:
      return "Caricamento file";
            
  }
};
export function transformObjectToArray(obj: Record<string, string>):{value: number, description: string}[]{
  return Object.entries(obj).map(([key, value]) => ({
    value: parseInt(key, 10), // Convert the key to an integer
    description: value
  }));
}

export  function transformDateTime(input: string): string {
  if(input){
    const [datePart, timePart] = input.split("T"); // Split the input into date and time
    const [year, month, day] = datePart.split("-"); // Split the date into components
    return `${day}-${month}-${year} ${timePart}`; // Rearrange and return the formatted string
  }else{
    return "";
  }
}

export function transformDateTime019(input: string): string {
  if (input) {
    return input.slice(0, 19).replace("T", " ");
  } else {
    return "--";
  }
}

export  function transformDateTimeWithNameMonth(input: string): string {
  if(input){
    const [datePart, timePart] = input.split("T"); // Split the input into date and time
    const [year, month, day] = datePart.split("-"); // Split the date into components
    return `${day}-${objMesiWithZero[month]}-${year}`; // Rearrange and return the formatted string
  }else{
    return "";
  }
}


// function to check  start data is less then data end
export function isDateInvalid(dateInput) {
  const date = new Date(dateInput); // Create a Date object
  return isNaN(date.getTime()); // Check if the date is invalid
}

export const formatDateToValidation = (date) => {
  if(!isDateInvalid(date)){
    return  dayjs(new Date(date)).format("YYYY-MM-DD").replace(/-/g,"");
  }else{
    return null;
  }
};



export const fixResponseForDataGridRollBack = ( arr ) =>{
  try{
    return arr.map((el)=> {
      let inserimentoInfo = {inserimento:"--",color:"#ffffff"};

      if(el.totaleNotifiche === null ){
        inserimentoInfo = {inserimento:"Non inserito",color:"#FB9EAC"};
      }else{
        inserimentoInfo = {inserimento:"Inserito",color:"#B5E2B4"};
      }

      return {
        id:el.meseValidita+"/"+el.annoValidita,
        meseAnno:month[el.meseValidita-1]+"/"+el.annoValidita,
        stato:el.source.charAt(0).toUpperCase() + el.source.slice(1)||"--",
        inserimento:inserimentoInfo,
        dataInserimento:el.dataInserimento?.split('T')[0]|| "--",
        dataChiusura:el.source === "archiviato" ? "--" : el.source === "facoltativo" ? "TBD" : (el.dataChiusura?.split('T')[0]|| "--"),
        totaleDig:el.totaleNotificheDigitaleNaz !== null ?el.totaleNotificheDigitaleNaz:"--",
        totaleNotificheDigitaleInternaz:el.totaleNotificheDigitaleInternaz !== null ? el.totaleNotificheDigitaleInternaz: "--",
        totaleAR:el.totaleNotificheAnalogicoARNaz!== null ?el.totaleNotificheAnalogicoARNaz :"--",
        totaleARInt:el.totaleNotificheAnalogicoARInternaz !== null ? el.totaleNotificheAnalogicoARInternaz: "--",    
        totaleAnalogico890Naz:el.totaleNotificheAnalogico890Naz !== null ? el.totaleNotificheAnalogico890Naz: "--",
        totale:el.totaleNotifiche !== null ? el.totaleNotifiche : "--",
        source:el.source,
        modifica:el.modifica,
        quarter:el.quarter,
        arrow:""
      };
    });
  }catch(err){
    console.log({err});
  }
  return [];
};

export function toLocalISOString(date: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return (
    date.getFullYear() +
    "-" + pad(date.getMonth() + 1) +
    "-" + pad(date.getDate()) +
    "T" + pad(date.getHours()) +
    ":" + pad(date.getMinutes()) +
    ":" + pad(date.getSeconds()) +
    ".000Z"
  );
}



export function isManageErrorResponse(err): err is ManageErrorResponse {
  return err && typeof err === "object" && "statusCode" in err;
}


export function groupByAnno(array) {
  return array.reduce((acc, item) => {
    const { anno, tipologiaFattura, mese, dataFattura } = item;

    if (!acc[anno]) {
      acc[anno] = {
        tipologiaFattura: [],
        mese: [],
        dataFattura: [],
      };
    }

    const tipo = tipologiaFattura.trim();

    if (!acc[anno].tipologiaFattura.includes(tipo)) {
      acc[anno].tipologiaFattura.push(tipo);
    }

    if (!acc[anno].mese.includes(mese)) {
      acc[anno].mese.push(mese);
    }

    if (!acc[anno].dataFattura.includes(dataFattura)) {
      acc[anno].dataFattura.push(dataFattura);
    }

    return acc;
  }, {});
}


export const sortDates = (array: Fattura[], ascending = true) => {
  const normalize = (dateStr: string) => {
    const [day, month, year] = dateStr.split('/');
    return `${year}${month.padStart(2, '0')}${day.padStart(2, '0')}`;
  };

  return [...array].sort((a, b) => {
    const dateA = normalize(new Date(a.dataFattura).toLocaleDateString('it-IT'));
    const dateB = normalize(new Date(b.dataFattura).toLocaleDateString('it-IT'));

    return ascending
      ? dateA.localeCompare(dateB)
      : dateB.localeCompare(dateA);
  });
};

export const sortMonthYear = (array: Fattura[], ascending = true) => {
  return [...array].sort((a, b) => {
    const parse = (s: string) => {
      const [month, year] = s.split('/');       // ["02","2024"]
      return Number(year + month.padStart(2, '0')); // 202402
    };
    return ascending
      ? parse(a.identificativo) - parse(b.identificativo)
      : parse(b.identificativo) - parse(a.identificativo);
  });
};

export const sortByNumeroFattura = (array, state,key) => {
  if (state === true) {
    return [...array].sort((a, b) => a[key] - b[key]);
  }else  if (state === false) {
    return [...array].sort((a, b) => b[key] - a[key]);
  }
  return array;
};

export const sortByTotale =  <T,> (array: T[], state: boolean, key: string) => {
  // helper to clean the value: remove non-digits
  const parseValue = (val: string | number) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      // keep digits and minus sign
      const cleaned = val.replace(/[^0-9-]/g, '');
      return Number(cleaned);
    }
    return 0;
  };

  if (state === true) {
    // ascending
    return [...array].sort(
      (a, b) => {
        return parseValue(a[key]) - parseValue(b[key]);
      }
    );
  } else if (state === false) {
    // descending
    return [...array].sort(
      (a, b) => parseValue(b[key]) - parseValue(a[key])
    );
  }

  return array;
};

export const sortByTipoFattura = <T,>(
  array: T[],
  state: boolean | null,
  key: string
) => {
  const extractNumber = (value: string): number => {
    const match = value.match(/\d+/); // extract number
    return match ? Number(match[0]) : 0;
  };

  const copy = [...array];

  if (state === true) {
    return copy.sort(
      (a, b) => extractNumber(a[key]) - extractNumber(b[key])
    );
  } else if (state === false) {
    return copy.sort(
      (a, b) => extractNumber(b[key]) - extractNumber(a[key])
    );
  }

  return copy;
};

export const getOnereLabel = (notifica: NotificheList): string => {
  const onere = notifica.onere;

  if (!onere) {
    return '--';
  }

  if (onere.endsWith('_SEND')) {
    return 'SEND';
  }

  if (onere.endsWith('_REC') || onere === 'REC') {
    return 'RECAPITISTA';
  }

  if (onere.endsWith('_CON') || onere === 'CON') {
    return 'CONSOLIDATORE';
  }

  if (onere.startsWith('SEND_')) {
    return 'ENTE';
  }

  return '--';
};

export const getColorChipContestazioneStorico = (el:{stato:number}) => {
  let bgColorRow = "#F0F8FF"; 
  if(el.stato === 3){
    bgColorRow = "#F0FFF0";
  }else if(el.stato === 2){
    bgColorRow = "#FFF0F5";
  }

  return bgColorRow;
};
 
export function formatDate(date) {
  const pad = (n) => String(n).padStart(2, '0');

  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}


export const manipulateObjModuloCommessa = ( el ) =>{
  
  let inserimentoInfo = {inserimento:"--",color:"#ffffff"};

  if(el.totaleNotifiche === null ){
    inserimentoInfo = {inserimento:"Non inserito",color:"#FB9EAC"};
  }else{
    inserimentoInfo = {inserimento:"Inserito",color:"#B5E2B4"};
  }

  return {
    id:el.meseValidita+"/"+el.annoValidita,
    meseAnno:month[el.meseValidita-1]+"/"+el.annoValidita,
    stato:el.source.charAt(0).toUpperCase() + el.source.slice(1)||"--",
    inserimento:inserimentoInfo,
    dataInserimento:el.dataInserimento?.split('T')[0]|| "--",
    dataChiusura:el.source === "archiviato" ? "--" : el.source === "facoltativo" ? "TBD" : (el.dataChiusura?.split('T')[0]|| "--"),
    totaleDig:el.totaleNotificheDigitaleNaz !== null ?el.totaleNotificheDigitaleNaz:"--",
    totaleNotificheDigitaleInternaz:el.totaleNotificheDigitaleInternaz !== null ? el.totaleNotificheDigitaleInternaz: "--",
    totaleAR:el.totaleNotificheAnalogicoARNaz!== null ?el.totaleNotificheAnalogicoARNaz :"--",
    totaleARInt:el.totaleNotificheAnalogicoARInternaz !== null ? el.totaleNotificheAnalogicoARInternaz: "--",    
    totaleAnalogico890Naz:el.totaleNotificheAnalogico890Naz !== null ? el.totaleNotificheAnalogico890Naz: "--",
    totale:el.totaleNotifiche !== null ? el.totaleNotifiche : "--",
    source:el.source,
    modifica:el.modifica,
    quarter:el.quarter,
    arrow:""
  };
};

export function formatDateString(el: { dataFattura: string }) {
  const datePart = el.dataFattura.split("T")[0]; // rimuove l'eventuale orario
  const [year, month, day] = datePart.split("-");
  return `${day}/${month}/${year}`;
}


const regex = /^(?=.{15,500}$)(\S+\s+){2,}\S+$/;

export function isValidTextNotaPii(str) {
  return regex.test(str.trim());
}

export function isValidText2NotaPii(str: string): boolean {
  const trimmed = str.trim();
  if (!trimmed) return false;

  const words = trimmed.match(/[A-Za-zÀ-ÖØ-öø-ÿ*]+/g) || [];
  return words.length >= 3;
}

// nota Invio a SAP: almeno 3 parole, tra 10 e 500 caratteri (spazi iniziali/finali esclusi)
export function isValidNotaInvioSap(str: string): boolean {
  const trimmed = (str ?? "").trim();
  if (trimmed.length < 10 || trimmed.length > 500) return false;

  const words = trimmed.match(/[A-Za-zÀ-ÖØ-öø-ÿ*]+/g) || [];
  return words.length >= 3;
}

const regexNumerico10 = /^\d{10}$/;

export function isValidNumeroDocumentoStorno(str: string): boolean {
  return regexNumerico10.test((str ?? "").trim());
}

/* se vogliamo implementare l'errore anche solo con gli asterischi
function isValidText(str: string): boolean {
  const trimmed = str.trim();

  // deve rispettare lunghezza/numero minimo di "parole"
  if (!regex.test(trimmed)) return false;

  // deve contenere almeno un carattere che NON sia asterisco o spazio
  const hasRealContent = /[^\s*]/.test(trimmed);
  if (!hasRealContent) return false;

  return true;
} */

