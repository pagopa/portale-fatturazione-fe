import * as React from 'react';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { Typography } from '@mui/material';
import { useGlobalStore } from '../../store/context/useGlobalStore';
import { ProfiloObject } from '../../types/typesGeneral';


const MenuProps = {
  PaperProps: {
    style: {
      maxHeight: '200px',
    },
  },
};


export default function MultipleSelectProdotti({setProductSelected}) {
  const ORDINE_PRODOTTI = ["prod-appio",  "prod-pagopa", "prod-pn"];
  const mainState = useGlobalStore(state => state.mainState);
  const [valueSelect, setValueSelect] = React.useState('');
  const [openSelect, setOpenselect] = React.useState(false);

  function ordine(prodotto: string) {
    const index = ORDINE_PRODOTTI.indexOf(prodotto);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index; // unknown products go last
  }

  const productOrdered = mainState.prodotti.sort((a, b) => ordine(a.prodotto) - ordine(b.prodotto));

  React.useEffect(()=>{
    setOpenselect(true);
  },[]);


  const handleChange = (event) => {
    const {
      target: { value },
    } = event;
    setProductSelected(mainState.prodotti.find((el:ProfiloObject) => el.prodotto === value));
    setValueSelect(value);
  };


  return (
    <div className='container_select_prodotti'>
      <FormControl sx={{ marginTop: '20px', width: '430px'}}>
        <InputLabel id="demo-multiple-name-label">Cerca prodotto</InputLabel>
        <Select
          labelId="demo-multiple-name-label"
          id="demo-multiple-name"
          open={openSelect}
          value={valueSelect}
          onChange={(e)=> handleChange(e)}
          input={<OutlinedInput label="Cerca prodotto" />}
          MenuProps={MenuProps}
        >
          {productOrdered.map((el:ProfiloObject) => {
            let name = el?.prodotto;
            if(el?.prodotto === 'prod-pn'){
              name = 'SEND - Servizio Notifiche Digitali';
            }else if(el?.prodotto === 'prod-pagopa'){
              name = 'Piattaforma pagoPA';
            }else if(el?.prodotto === 'prod-appio'){
              name = 'AppIO';
            }
            return (
              <MenuItem key={el.jwt} value={el.prodotto}>
                <div className='icon_select_prodotti'> 
                  <AccountBalanceIcon sx={{color:'#A2ADB8'}} />
                </div>
                <Typography variant="h6">{name}</Typography> 
              </MenuItem>
            );
          } )}
        </Select>
      </FormControl>
    </div>
  );
}