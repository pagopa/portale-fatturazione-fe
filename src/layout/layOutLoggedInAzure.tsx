import { Box, Grid } from "@mui/material";
import { Outlet } from "react-router-dom";
import HeaderProductAzure from "./headerProduct/headerProductAzure";
import HeaderLogAzure from "./mainHeader/headerLogInOutAzure";
import ScrollToTop from "../components/reusableComponents/scrollToTop";
import { useGlobalStore } from "../store/context/useGlobalStore";
import Loader from "../components/reusableComponents/loader";
import FooterComponent from "./footer";
import BasicAlerts from "../components/reusableComponents/modals/alert";

const LayoutAzure = ({sideNav}) => {
  const loadingProfilo = useGlobalStore(state => state.loadingProfilo);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: '1 0 auto' }}>
      <BasicAlerts/>
      <HeaderLogAzure/>
      <HeaderProductAzure/>
      <ScrollToTop/>
      {loadingProfilo === true ?
        <div className="d-flex justify-content-center align-items-center" style={{height: '100vh'}}>
          <div id='loader_on_gate_pages'>
            <Loader sentence={'Caricamento del prodotto in corso...'}></Loader> 
          </div>
        </div> :
        <Grid sx={{ height: '100%' }} container spacing={2} columns={12}>
          <Grid item xs={2}>
            {sideNav}
          </Grid> 
          <Grid item xs={10}>
            <Outlet />
          </Grid>
        </Grid>
      }
      <FooterComponent/>
    </Box>
  );
};

export default LayoutAzure;
