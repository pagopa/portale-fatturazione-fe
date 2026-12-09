import { useState } from "react";
import {
  TableCell,
  Tooltip,
  Chip,
  Box,
  Switch,
  Typography,
  IconButton,
  Snackbar,
  Alert,
  SxProps,
  Theme,
  Checkbox,
  CircularProgress,
} from "@mui/material";
import ArticleIcon from "@mui/icons-material/Article";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { HeaderGridCustom } from "../gridCustom";
import { mesiGrid } from "../../../../reusableFunction/reusableArrayObj";
import { transformDateTime019, transformDateTimeWithNameMonth } from "../../../../reusableFunction/function";
import DescriptionIcon from '@mui/icons-material/Description';

type CopyCellProps<T,> = {
  value: string;
  align?: "left" | "center" | "right" | "inherit" | "justify";
  icon?:string,
  sentence?:string,
  element:T,
  disabled?:(t:T) => boolean
};

type GridCellProps<T,K> = {
  rowObject: HeaderGridCustom;
  index: number;
  element: Record<string, any>;
  headerNames: HeaderGridCustom[];
  apiGet?: (element: Record<string, any>) => void;
  cssFirstColum?: any;
  cssFirstColumRagioneSociale?: any;
  flexCenterStyle?: any;
  isRowOpen?: boolean;
  onToggleRow?: () => void;
  setAction?: (obj:T, action:string) => void;
  manageCheckbox?: (currentRow:Record<string, any>, dettagli?:Record<string, any>[]) => void;
  manageCheckboxCollapse?: (currentRow:Record<string, any>) => Record<string, any>;
  getAsyncDetails?:(currentRow:Record<string, any>,val?:boolean) => Promise<Record<string, any>[]> | void,
  selectedRows?:Record<string, any>[],
  manageStateCheckbox?:(currentRow:Record<string, any>,val:string,array:Record<string, any>[]) => {verifyIfSelected:boolean,disabled:boolean},
  usedInside?:string,
  // stato di caricamento dei dettagli della riga (gestito in gridRowDesignByConfigFile):
  // "main" = loader solo sulla main checkbox, "all" = loader anche sulle checkbox del collapse
  rowLoading?: RowLoading,
  setRowLoading?: (val: RowLoading) => void
};

export type RowLoading = "none" | "main" | "all";

const flexCenterStyle: SxProps<Theme> = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: 1,
};

const getCssFirstColumRagioneSociale = (isClickable: boolean): SxProps<Theme> => ({
  color: '#0D6EFD',
  fontWeight: 'bold',
  cursor: isClickable ? 'pointer' : 'default',
  //width:"350px"
});

const getCssFirstColumCustom = (isClickable: boolean,width?:string|undefined): SxProps<Theme> => ({
  color: '#0D6EFD',
  fontWeight: 'bold',
  cursor: isClickable ? 'pointer' : 'default',
  width:width ? width : undefined

});

const GridCell = <T, K> ({
  rowObject,
  index: i,
  element,
  headerNames,
  apiGet,
  isRowOpen,
  onToggleRow,
  setAction,
  manageCheckbox,
  manageCheckboxCollapse,
  getAsyncDetails,
  selectedRows=[],
  manageStateCheckbox,
  usedInside="",
  rowLoading="none",
  setRowLoading
}: GridCellProps<T, K>) => {
  const value = element[rowObject.keyValue];
  // main checkbox: loader con qualsiasi caricamento; checkbox del collapse: loader solo se il caricamento è partito dalla main checkbox
  const loadingCheckbox = usedInside === "collapse-row" ? rowLoading === "all" : rowLoading !== "none";


 

  switch (rowObject.typeColumn) {
    case "string": {
      const isLong = value?.toString().length > 24;
      return (
        <Tooltip key={`${i}-${value}`} title={isLong ? value : null}>
          <TableCell
            onClick={() => {if (apiGet && headerNames[i]?.makeAction) apiGet(element); }}
            align="center"
            width={headerNames[i]?.width}
          >
            <Typography sx={(headerNames[i]?.makeAction || headerNames[i]?.applyCss) ? getCssFirstColumCustom(headerNames[i]?.makeAction||false) : null} variant={rowObject.variant||"body1"}>
              {value
                ? isLong
                  ? value.toString().slice(0, 10) + "..."
                  : value
                : "--"}
            </Typography>
          </TableCell>
        </Tooltip>
      );
    }
    case "data-exeption": {
      return (  
        <TableCell  width={headerNames[i]?.width} key={`${i}-${value}`} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {rowObject.funToManipulateValue ? rowObject.funToManipulateValue(element):"--"}
          </Typography>
        </TableCell>
      );
    }
    case "number":
      return (
        <TableCell  width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {value === null ? "--" : value}
          </Typography>
        </TableCell>
      );
    case "boolean":
      return (
        <TableCell width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {value === null ? "--" : value === true ? "Si" : "No"}
          </Typography>
        </TableCell>
      );
    case "mese-number":
      return <TableCell width={headerNames[i]?.width} align="center">
        <Typography variant={rowObject.variant||"body1"}>
          {mesiGrid[value] || "--"}
        </Typography>
      </TableCell>;
    case "ragionesociale": {
      const isLong = value?.toString().length > 40;
      let makeActionCustom = false;
   
      if(headerNames[i]?.makeActionFun && headerNames[i]?.makeActionFun(element)){
        makeActionCustom = true;
      
      }else{
        makeActionCustom = headerNames[i]?.makeAction||false;
      }
      return (
        <Tooltip key={`${i}-${value}`} title={isLong ? value : null}>
          <TableCell
            onClick={() => {
              if (apiGet && makeActionCustom) apiGet(element);
            }}
            width={headerNames[i]?.width}
            align={i === 0 ? "left" : "center"}
          > {/*TODO: togliere il porkaround cancellata */}
            <Typography sx={headerNames[i]?.applyCss ? getCssFirstColumRagioneSociale(makeActionCustom ||false) : null} variant={rowObject.variant||"body1"}>
              {isLong ? value?.toString().slice(0, 37) + "..." : value}
            </Typography>
          </TableCell>
        </Tooltip>
      );
    }

    case "data": {
      let valueData = value !== null ? transformDateTimeWithNameMonth(value) : "--";
      if (rowObject.keyValue === "dataChiusura") {
        valueData =
          element.source === "archiviato"
            ? "--"
            : element.source === "facoltativo"
              ? "TBD"
              : transformDateTimeWithNameMonth(element.dataChiusura);
      }
      return (
        <TableCell key={`${i}-${value}`}  width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {valueData || "--"}
          </Typography>
        </TableCell>
      );
    }
    case "string-tipocontratto":
      return (
        <Tooltip key={`${i}-${value}`} title={ value === null ? null : value === 'PAL' ? 'PAC - PAL senza requisiti' : 'PAC - PAL con requisiti'}>
          <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
            <Typography variant={rowObject.variant||"body1"}>
              { value === null ? "--" : value === 'PAL' ? ('PAC - PAL senza requisiti').slice(0, 10) + "..." : ('PAC - PAL con requisiti').slice(0, 10) + "..."}
            </Typography>
          </TableCell>
        </Tooltip>
      );
    case "number-tipocontratto":
    {
      const numVal = Number(value);
      return (
        <Tooltip key={`${i}-${value}`} title={ numVal === null ? null : Number(value) === 1 ? 'PAC - PAL senza requisiti' : 'PAC - PAL con requisiti'}>
          <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
            <Typography variant={rowObject.variant||"body1"}>
              { numVal  === null ? "--" : Number(value)  === 1 ? ('PAC - PAL senza requisiti').slice(0, 10) + "..." : ('PAC - PAL con requisiti').slice(0, 10) + "..."}
            </Typography>
          </TableCell>
        </Tooltip>
      );
    }
     
    case "data-ora": {
      const valueData = value ? transformDateTime019(value) : "";
      return (
        <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {valueData || "--"}
          </Typography>
        </TableCell>
      );
    }
    case "euro-centesimi":
      return (
        <TableCell key={`${i}-${value}`}  width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {(value !== null && value !== 0)
              ? (Number(value) / 100).toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
              })
              : "--"}
          </Typography>
        </TableCell>
      );
    case "euro":
      return (
        <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {(value !== null && value !== 0)
              ? Number(value).toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
              })
              : "--"}
          </Typography>
        </TableCell>
      );
    case "euro-number":
      return (
        <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
          <Typography variant={rowObject.variant||"body1"}>
            {value != null
              ? value.toLocaleString("de-DE", {
                style: "currency",
                currency: "EUR",
                maximumFractionDigits: 14
              })
              : "--"}
          </Typography>
        </TableCell>
      );
    case "switch":
      return (
        <TableCell key={`${i}-${value}`} align="center">
          <Box sx={flexCenterStyle}>
            <Typography>
              {rowObject.switchValue && rowObject.switchValue[0].valueSwitch}
            </Typography>
            <Switch
              onChange={() => {
                if (apiGet) apiGet(element);
              }}
              checked={element.tipoContratto === 1}
            />
            <Typography>
              {rowObject.switchValue && rowObject.switchValue[1].valueSwitch}
            </Typography>
          </Box>
        </TableCell>
      );
    case "checkbox":{
      let disabled = false;
      let checked = false; 
      if(manageStateCheckbox){
        disabled = manageStateCheckbox(element,usedInside,selectedRows)?.disabled;
        checked = manageStateCheckbox && manageStateCheckbox(element,usedInside,selectedRows)?.verifyIfSelected;
      }
      return (
        <TableCell key={`${i}-checkbox`} align="center">
          {loadingCheckbox ? (
            <Box sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 42, height: 42 }}>
              <CircularProgress size={20} />
            </Box>
          ) : (
            <Checkbox
              disabled={disabled}
              checked={checked}
              onChange={async () =>{
                if(manageCheckbox){
                  if (getAsyncDetails && !isRowOpen){
                  // apro il collapse e aspetto che TUTTI i dettagli siano caricati prima di gestire la selezione
                    if (onToggleRow) onToggleRow();
                    setRowLoading?.("all");
                    try{
                      const dettagli = await getAsyncDetails(element,true);
                      manageCheckbox(element, dettagli || undefined);
                    }finally{
                      setRowLoading?.("none");
                    }
                  }else{
                    manageCheckbox(element);
                  }
                }

                if(manageCheckboxCollapse){
                  manageCheckboxCollapse(element);
                }
              } }/>
          )}
        </TableCell>
      );
    }
    case "chip": {
      const formattedLabel = value
        ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
        : "--";
      const bgColor =
        rowObject.funToManipulateValue && rowObject.keyToManipulateData
          ? rowObject.funToManipulateValue(element)
          : undefined;
      return (
        <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
          <Chip
            variant="outlined"
            label={formattedLabel}
            sx={{ backgroundColor: bgColor }}
          />
        </TableCell>
      );
    }
    case "chip-tooltip": {
      const objTooltip = rowObject.funToManipulateValue ? rowObject.funToManipulateValue(element) : undefined;
      return (
        <Tooltip key={`${i}-${value}`} title={objTooltip?.title}>
          <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
            <Chip
              variant="outlined"
              label={objTooltip?.label }
              sx={{ backgroundColor: objTooltip?.color }}
            />
          </TableCell>
        </Tooltip>
      );
    }
    case "action": {
      return (
        <TableCell key={`${i}-${value}`} width={headerNames[i]?.width} align="center">
          {rowObject.funToManipulateValue && rowObject.funToManipulateValue(element,setAction)}
        </TableCell>
      );
    }
    case "custom-value": {
      return (
        <TableCell
          key={`${i}-${value}`}
          onClick={() => {
            if (apiGet && headerNames[i]?.makeAction) apiGet(element);
          }}
          sx={headerNames[i]?.applyCss ? getCssFirstColumCustom(headerNames[i]?.makeAction||false,headerNames[i]?.width) : null}
      
          align="center">
          {rowObject.funToManipulateValue && rowObject.funToManipulateValue(element,apiGet)}
        </TableCell>
      );
    }
    case "snackbar":
      return (
        <CopyToClipboardCell
          key={`${i}-snackbar`}
          value={value}
          align={headerNames[i]?.align}
          icon={headerNames[i]?.icon}
          sentence={headerNames[i]?.sentenceSnackbar}
          element={element}
          disabled={headerNames[i]?.disabledFunction}
        />
      );
    case "collaps":
      return (
        <TableCell width={headerNames[i]?.width} key={`expand-${element.id}-${i}`} align="center">
          <IconButton
            sx={{ color: "#227AFC" }}
            aria-label="expand row"
            size="small"
            onClick={async () =>{
              if (onToggleRow) onToggleRow();
              if (getAsyncDetails && !isRowOpen){
                // apertura dal bottone collapse: loader solo sulla main checkbox
                setRowLoading?.("main");
                try{
                  await getAsyncDetails(element);
                }finally{
                  setRowLoading?.("none");
                }
              }
            } }
          >
            {isRowOpen ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </TableCell>
      );
    case "arrow":{

      let makeActionCustom = true;
      if(headerNames[i]?.makeActionFun && !headerNames[i]?.makeActionFun(element)){
        makeActionCustom = false;
      }
      return (
        <TableCell width={headerNames[i]?.width} key={`${i}-arrow`} align="center">
          <IconButton
            disabled={!makeActionCustom}
            size="medium"
            onClick={() => {
              if (apiGet && makeActionCustom ) apiGet(element);
            }}
          >
            <ArrowForwardIcon sx={(headerNames[i]?.makeActionFun && !headerNames[i]?.makeActionFun(element)) ? null :{ color: "#1976D2", cursor: "pointer" }} />
          </IconButton>
        </TableCell>
      );
    }
    default:
      return null;
  }
};

export default GridCell;





const CopyToClipboardCell = ({ value, align = "center", icon, sentence="Event ID Copiato!",element,disabled }: CopyCellProps<any>) => {
  const [open, setOpen] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setOpen(true);
  };

  const getIcon = () => {
    switch(icon){
      case "file_invio_sap":
        return <DescriptionIcon sx={{ color: "default" }} fontSize="small" />;
      default : 
        return <ArticleIcon sx={{ color: "default" }} fontSize="small" />;
    }
  };

 
  return (
    <TableCell align={align}>
      <Tooltip title={value}>
        <span>
          <IconButton disabled={disabled ? disabled(element):false} onClick={handleCopy}>
            {getIcon()}
          </IconButton>
        </span>
      </Tooltip>
      <Snackbar
        open={open}
        onClose={() => setOpen(false)}
        autoHideDuration={2000}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setOpen(false)} severity="success">
          {sentence}
        </Alert>
      </Snackbar>
    </TableCell>
  );
};
