import { useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme
} from "@mui/material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { logoutAndNavigate } from "../../api/logout";

const drawerWidth = 256;

function PDDashboard({ children, title = "Dashboard", activeSection = "dashboard" }) {
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [apoDialogOpen, setApoDialogOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const dashboardQuery = searchParams.toString();
  const dashboardQuerySuffix = dashboardQuery ? `?${dashboardQuery}` : "";
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const implementingAgencyName = sessionStorage.getItem("implementingAgencyName");

  const navigation = (
    <Box sx={{ display: "flex", height: "100%", flexDirection: "column", px: 2, py: 2.5 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 1, pb: 4 }}>
        <Box>
          <Typography sx={{ color: "#fff", fontSize: 15, fontWeight: 800, lineHeight: 1.2 }}>CAMPA</Typography>
          <Typography sx={{ color: "#bfd5c7", fontSize: 10, letterSpacing: 1 }}>SCHEME MIS</Typography>
        </Box>
      </Stack>

      <List disablePadding>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision${dashboardQuerySuffix}`}
          selected={activeSection === "dashboard"}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision/proposals${dashboardQuerySuffix}`}
          selected={activeSection === "proposals"}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AssignmentOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Proposals" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          selected={activeSection === "apo"}
          onClick={() => {
            setMobileNavOpen(false);
            setApoDialogOpen(true);
          }}
          aria-haspopup="dialog"
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" }, "&:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Annual Plan Operation" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
      </List>

      <Box sx={{ flexGrow: 1 }} />
      <Divider sx={{ borderColor: "rgba(255,255,255,0.18)", mb: 1 }} />
      <Button
        color="inherit"
        startIcon={<LogoutIcon />}
        onClick={() => logoutAndNavigate(navigate)}
        sx={{ justifyContent: "flex-start", px: 1.25, color: "#e4efe7", textTransform: "none" }}
      >
        Log out
      </Button>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", height: "100vh", overflow: "hidden", bgcolor: "#f3f6f3", color: "#23332d" }}>
      {isMobile ? (
        <Drawer
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
          PaperProps={{ sx: { width: drawerWidth, bgcolor: "#174b35" } }}
        >
          {navigation}
        </Drawer>
      ) : (
        <Box component="aside" sx={{ width: drawerWidth, height: "100vh", flexShrink: 0, bgcolor: "#174b35" }}>
          {navigation}
        </Box>
      )}

      <Dialog
        open={apoDialogOpen}
        onClose={() => setApoDialogOpen(false)}
        aria-labelledby="pd-apo-dialog-title"
        maxWidth="sm"
        fullWidth
        sx={{ "& .MuiDialog-paper": { borderRadius: 3, overflow: "hidden" } }}
      >
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, p: { xs: 2.5, sm: 3 }, background: "linear-gradient(135deg, #174b35 0%, #286347 100%)", color: "#fff" }}>
          <Box sx={{ flexGrow: 1 }}>
            <Typography sx={{ color: "#c5e1cc", fontSize: 10, fontWeight: 700, letterSpacing: 1.2 }}>
              ANNUAL PLAN OPERATION
            </Typography>
            <DialogTitle id="pd-apo-dialog-title" sx={{ p: 0, pt: 0.5, fontSize: 20, fontWeight: 700 }}>
              Choose your workspace
            </DialogTitle>
            <Typography sx={{ mt: 0.5, color: "#e1eee4", fontSize: 13 }}>
              Select the APO area you want to open.
            </Typography>
          </Box>
          <IconButton
            aria-label="Close dialog"
            onClick={() => setApoDialogOpen(false)}
            sx={{ color: "inherit", mt: -0.75, mr: -0.75, "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={1.5}>
            {[
              { path: "central-apo", title: "Central APO", description: "Manage the central annual plan", Icon: AccountBalanceOutlinedIcon },
              { path: "state-apo", title: "State APO", description: "Manage state-level annual plans", Icon: LocationOnOutlinedIcon }
            ].map(({ path, title: optionTitle, description, Icon }) => (
              <Button
                key={path}
                component={RouterLink}
                to={`/dashboard/programDivision/${path}${dashboardQuerySuffix}`}
                variant="outlined"
                onClick={() => setApoDialogOpen(false)}
                sx={{
                  justifyContent: "flex-start",
                  gap: 1.75,
                  p: 2,
                  borderColor: "#dce8df",
                  borderRadius: 2,
                  color: "#23332d",
                  textAlign: "left",
                  textTransform: "none",
                  "&:hover": { borderColor: "#16813b", bgcolor: "#f5faf6" }
                }}
              >
                <Box sx={{ width: 44, height: 44, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 1.5, bgcolor: "#e8f5ec", color: "#16813b" }}>
                  <Icon />
                </Box>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 700 }}>
                    {optionTitle}
                  </Typography>
                  <Typography component="span" sx={{ display: "block", mt: 0.25, color: "#6a8176", fontSize: 12, fontWeight: 400 }}>
                    {description}
                  </Typography>
                </Box>
                <ArrowForwardIcon sx={{ color: "#6a8176", fontSize: 19 }} />
              </Button>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>

      <Box component="main" sx={{ minWidth: 0, height: "100vh", flexGrow: 1, overflowY: "auto" }}>
        <AppBar position="sticky" elevation={0} sx={{ bgcolor: "#fff", color: "#1d382b", borderBottom: "1px solid #e1e9e3" }}>
          <Toolbar sx={{ minHeight: 76, gap: 1.5 }}>
            {isMobile && (
              <IconButton aria-label="Open navigation" onClick={() => setMobileNavOpen(true)} edge="start">
                <MenuIcon />
              </IconButton>
            )}
            <Box sx={{ flexGrow: 1 }}>
              <Typography sx={{ color: "#6a8176", fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
                PROGRAMME DIVISION {implementingAgencyName && ` (${implementingAgencyName})`}
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                {title}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 12, fontWeight: 700 }}>PD</Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userEmail || "Programme Division account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        {children ?? <Container maxWidth="xl" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 4 } }}>
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, md: 4 },
              border: "1px solid #e1e9e3",
              borderRadius: 2,
              bgcolor: "#fff",
              boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
            }}
          >
            <Typography component="h2" sx={{ color: "#174b35", fontSize: 18, fontWeight: 700 }}>
              PD dashboard
            </Typography>
          </Paper>
        </Container>}
      </Box>
    </Box>
  );
}

export default PDDashboard;
