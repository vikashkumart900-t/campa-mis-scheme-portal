import { useEffect, useState } from "react";
import {
  AppBar,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme
} from "@mui/material";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import AddCircleOutlineOutlinedIcon from "@mui/icons-material/AddCircleOutlineOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import KeyboardReturnIcon from "@mui/icons-material/KeyboardReturn";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { openProposalPdfPreview } from "../../api/proposalPdf";

const drawerWidth = 256;

const summaryCards = [
  { key: "total", label: "Total Proposals", icon: DescriptionOutlinedIcon, background: "#eaf3ff", iconBackground: "#d5e9ff", color: "#1565c0" },
  { key: "pending", label: "Under Review", icon: HourglassEmptyIcon, background: "#fff6e6", iconBackground: "#ffebc2", color: "#b76e00" },
  { key: "approved", label: "Approved", icon: CheckCircleOutlinedIcon, background: "#e7f5ed", iconBackground: "#ccebd8", color: "#08752c" },
  { key: "returned", label: "Returned", icon: KeyboardReturnIcon, background: "#fdecee", iconBackground: "#fbd7da", color: "#c62828" }
];

const dashboardColumns = [
  "S. No.",
  "Scheme Title",
  "Proposal ID",
  "Scheme Duration",
  "Total Outlay (RS)",
  "Submission Date",
  "Status",
  "Tracking",
  "Actions"
];

const normalizeStatus = (value) => {
  const status = typeof value === "string" ? value.trim().toUpperCase() : "";
  return ["RETURNED", "REVERTED", "REJECTED"].includes(status) ? "RETURNED" : status;
};

const statusDisplay = (value) => {
  const status = normalizeStatus(value);
  const statuses = {
    PENDING: { label: "Under Review", color: "warning" },
    APPROVED: { label: "Approved", color: "success" },
    RETURNED: { label: "Returned", color: "error" },
    SUBMITTED: { label: "Submitted", color: "info" }
  };
  return statuses[status] || { label: value || "—", color: "default" };
};

const getSubmissionYear = (value) => {
  const datePart = value?.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart || "")) return "";
  const date = new Date(`${datePart}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === datePart
    ? datePart.slice(0, 4)
    : "";
};

const formatSubmissionDate = (value) => {
  if (!value) return "—";
  if (!getSubmissionYear(value)) return value;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
};

const isValidProposal = (proposal) => {
  if (!proposal || typeof proposal !== "object" || Array.isArray(proposal)) return false;
  const textFields = ["schemeName", "proposalId", "schemeDuration", "submissionDate", "iaStatus", "hodStatus", "pdStatus", "campaStatus"];
  return textFields.every((field) => proposal[field] == null || typeof proposal[field] === "string")
    && (proposal.schemeId == null || ["string", "number"].includes(typeof proposal.schemeId))
    && (proposal.proposedFinancialOutlay == null || (
      ["string", "number"].includes(typeof proposal.proposedFinancialOutlay)
      && String(proposal.proposedFinancialOutlay).trim() !== ""
      && Number.isFinite(Number(proposal.proposedFinancialOutlay))
    ));
};

function IADashboardOverview() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [counts, setCounts] = useState(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const [countsError, setCountsError] = useState("");
  const [countsRefreshKey, setCountsRefreshKey] = useState(0);
  const [proposals, setProposals] = useState([]);
  const [proposalsLoading, setProposalsLoading] = useState(true);
  const [proposalsError, setProposalsError] = useState("");
  const [proposalsRefreshKey, setProposalsRefreshKey] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [schemeNameFilter, setSchemeNameFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [trackingProposal, setTrackingProposal] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const fetchCounts = async () => {
      setCountsLoading(true);
      setCountsError("");
      setCounts(null);
      try {
        const token = sessionStorage.getItem("campaJwt");
        if (!token) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const response = await fetch(apiUrls.schemeCentralDashboardCounts, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        const proposal = data?.schemeProposal;
        const nextCounts = {
          total: proposal?.iaSubmitted,
          pending: proposal?.hod?.pending,
          approved: proposal?.hod?.approved,
          returned: proposal?.hod?.returned
        };
        if (Object.values(nextCounts).some((value) => !Number.isSafeInteger(value) || value < 0)) {
          throw new Error("The dashboard counts API returned invalid proposal counts.");
        }
        setCounts(nextCounts);
      } catch (error) {
        if (!controller.signal.aborted) {
          setCountsError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCountsLoading(false);
        }
      }
    };

    fetchCounts();
    return () => controller.abort();
  }, [countsRefreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    const fetchProposals = async () => {
      setProposalsLoading(true);
      setProposalsError("");
      try {
        const token = sessionStorage.getItem("campaJwt");
        if (!token) {
          throw new Error("Your session has expired. Please sign in again.");
        }
        const response = await fetch(apiUrls.getAllIAProposal, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data) || !data.every(isValidProposal)) {
          throw new Error("The proposals API returned an invalid response.");
        }
        if (!controller.signal.aborted) {
          setProposals(data);
          setSearchText("");
          setYearFilter("");
          setSchemeNameFilter("");
          setStatusFilter("");
          setPage(0);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setProposals([]);
          setProposalsError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setProposalsLoading(false);
        }
      }
    };
    fetchProposals();
    return () => controller.abort();
  }, [proposalsRefreshKey]);

  const filteredProposals = proposals.filter((proposal) => {
    const search = searchText.trim().toLowerCase();
    return (!search || String(proposal.schemeName ?? "").toLowerCase().includes(search) || String(proposal.proposalId ?? "").toLowerCase().includes(search))
      && (!yearFilter || getSubmissionYear(proposal.submissionDate) === yearFilter)
      && (!schemeNameFilter || proposal.schemeName === schemeNameFilter)
      && (!statusFilter || normalizeStatus(proposal.hodStatus) === statusFilter);
  });
  const submissionYears = [...new Set(proposals.map((proposal) => getSubmissionYear(proposal.submissionDate)).filter(Boolean))].sort().reverse();
  const schemeNames = [...new Set(proposals.map((proposal) => proposal.schemeName).filter((name) => typeof name === "string" && name))];
  const proposalStatuses = [...new Set(proposals.map((proposal) => normalizeStatus(proposal.hodStatus)).filter(Boolean))];
  const displayedProposals = filteredProposals.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  const filtersDisabled = proposalsLoading || Boolean(proposalsError);
  const closeMenu = () => {
    setMenuAnchor(null);
    setSelectedProposal(null);
  };
  const handleViewProposal = async () => {
    const schemeId = selectedProposal.schemeId;
    closeMenu();
    setPdfError("");
    setPdfLoading(true);
    try {
      await openProposalPdfPreview(schemeId);
    } catch (error) {
      setPdfError(error.message);
    } finally {
      setPdfLoading(false);
    }
  };
  const handleEditProposal = () => {
    const params = new URLSearchParams(searchParams);
    params.set("schemeId", String(selectedProposal.schemeId));
    navigate(`/dashboard/implementingAgency/new-proposal?${params.toString()}`);
    closeMenu();
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
          Central IA Dashboard
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: 13, color: "#6a8176" }}>
          Manage your scheme proposals, ongoing schemes and completed schemes. Create a new proposal, track approvals and view implementation status.
        </Typography>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2 }}>
        {summaryCards.map(({ key, label, icon: Icon, background, iconBackground, color }) => (
          <Paper key={label} elevation={0} sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 2, bgcolor: background, borderRadius: 2 }}>
            <Box sx={{ display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: 1.5, bgcolor: iconBackground, color }}>
              <Icon />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color }}>{label}</Typography>
              <Typography sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2, color }} aria-label={`${label}: ${countsLoading ? "loading" : counts ? counts[key] : "unavailable"}`}>
                {countsLoading ? "…" : counts ? counts[key] : "—"}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>
      {countsError && (
        <Alert severity="error" sx={{ fontSize: 13 }} action={<Button color="inherit" size="small" onClick={() => setCountsRefreshKey((key) => key + 1)}>Retry</Button>}>
          Unable to load dashboard counts: {countsError}
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: "1px solid #e1e9e3", borderRadius: 2, overflow: "hidden" }}>
        <Box>
          <Stack spacing={2} sx={{ p: { xs: 2, md: 3 } }}>
            {proposalsError && (
              <Alert severity="error" sx={{ fontSize: 13 }} action={<Button color="inherit" size="small" onClick={() => setProposalsRefreshKey((key) => key + 1)}>Retry</Button>}>
                Unable to load proposals: {proposalsError}
              </Alert>
            )}
            {pdfError && <Alert severity="error" sx={{ fontSize: 13 }}>{pdfError}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "minmax(220px, 2fr) repeat(3, minmax(140px, 1fr)) auto" }, alignItems: "end", gap: 1.5, "& .MuiInputBase-root, & .MuiInputLabel-root, & .MuiButton-root": { fontSize: 13 } }}>
              <TextField
                disabled={filtersDisabled}
                size="small"
                placeholder="Search by Scheme Title or Proposal ID"
                value={searchText}
                onChange={(event) => { setSearchText(event.target.value); setPage(0); }}
                slotProps={{
                  htmlInput: { "aria-label": "Search by scheme title or proposal ID" },
                  input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }
                }}
              />
              <TextField disabled={filtersDisabled} select label="Year" value={yearFilter} onChange={(event) => { setYearFilter(event.target.value); setPage(0); }} size="small" slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
                <MenuItem value="">All Years</MenuItem>
                {submissionYears.map((year) => <MenuItem key={year} value={year}>{year}</MenuItem>)}
              </TextField>
              <TextField disabled={filtersDisabled} select label="Scheme Name" value={schemeNameFilter} onChange={(event) => { setSchemeNameFilter(event.target.value); setPage(0); }} size="small" slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
                <MenuItem value="">All Scheme Names</MenuItem>
                {schemeNames.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
              </TextField>
              <TextField disabled={filtersDisabled} select label="Scheme Status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(0); }} size="small" slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
                <MenuItem value="">All Status</MenuItem>
                {proposalStatuses.map((status) => <MenuItem key={status} value={status}>{statusDisplay(status).label}</MenuItem>)}
              </TextField>
              <Button disabled={filtersDisabled} onClick={() => { setSearchText(""); setYearFilter(""); setSchemeNameFilter(""); setStatusFilter(""); setPage(0); }} sx={{ textTransform: "none", whiteSpace: "nowrap" }}>Clear Filters</Button>
            </Box>
          </Stack>

          <TableContainer>
            <Table sx={{ minWidth: 1050 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "#174b35" }}>
                  {dashboardColumns.map((column) => (
                    <TableCell key={column} sx={{ py: 1.75, px: 2, color: "#fff", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      {column}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {proposalsLoading || proposalsError || displayedProposals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={dashboardColumns.length} align="center" sx={{ py: 4, color: "#6a8176", fontSize: 13 }}>
                      {proposalsLoading ? "Loading proposals..." : proposalsError ? "Proposal data is unavailable." : "No proposals found."}
                    </TableCell>
                  </TableRow>
                ) : displayedProposals.map((proposal, index) => {
                  const status = statusDisplay(proposal.hodStatus);
                  const outlay = proposal.proposedFinancialOutlay;
                  const validOutlay = outlay !== null && outlay !== undefined && outlay !== "" && Number.isFinite(Number(outlay));
                  return (
                    <TableRow key={`${proposal.schemeId ?? "missing"}-${page * rowsPerPage + index}`} sx={{ "&:hover": { bgcolor: "#f9faf9" }, "& .MuiTableCell-root": { py: 2, px: 2, fontSize: 13, color: "#46564e" } }}>
                      <TableCell>{page * rowsPerPage + index + 1}</TableCell>
                      <TableCell>{proposal.schemeName || "—"}</TableCell>
                      <TableCell>{proposal.proposalId || "—"}</TableCell>
                      <TableCell>{proposal.schemeDuration || "—"}</TableCell>
                      <TableCell>{validOutlay ? Number(outlay).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 20 }) : "—"}</TableCell>
                      <TableCell>{formatSubmissionDate(proposal.submissionDate)}</TableCell>
                      <TableCell><Chip size="small" color={status.color} label={status.label} sx={{ fontSize: 11, fontWeight: 600 }} /></TableCell>
                      <TableCell>
                        <Button size="small" variant="outlined" startIcon={<VisibilityOutlinedIcon />} onClick={() => setTrackingProposal(proposal)} sx={{ color: "#08752c", borderColor: "#16813b", fontSize: 11, textTransform: "none" }}>View</Button>
                      </TableCell>
                      <TableCell>
                        {proposal.schemeId != null && proposal.schemeId !== "" ? (
                          <IconButton aria-label={`Actions for ${proposal.proposalId || proposal.schemeId}`} size="small" disabled={pdfLoading} onClick={(event) => { setMenuAnchor(event.currentTarget); setSelectedProposal(proposal); }}>
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        ) : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={!proposalsError ? filteredProposals.length : 0}
            page={!proposalsError ? page : 0}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[5, 10, 25]}
            onPageChange={(_, newPage) => setPage(newPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(parseInt(event.target.value, 10));
              setPage(0);
            }}
            labelDisplayedRows={!proposalsError && !proposalsLoading ? undefined : () => proposalsLoading ? "Loading..." : "Data unavailable"}
            slotProps={{ select: { disabled: filtersDisabled } }}
            sx={{ borderTop: "1px solid #e1e9e3", "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows, & .MuiTablePagination-select": { fontSize: 13 }, "& .MuiTablePagination-selectLabel": { margin: 0 } }}
          />
        </Box>
      </Paper>
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenu}>
        <MenuItem onClick={handleViewProposal} sx={{ fontSize: 13 }}>View Details</MenuItem>
        <MenuItem onClick={handleEditProposal} sx={{ fontSize: 13 }}>Edit</MenuItem>
      </Menu>
      <Dialog open={Boolean(trackingProposal)} onClose={() => setTrackingProposal(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ bgcolor: "#174b35", color: "#fff", fontWeight: 700 }}>Status Details</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 2 }}>
            {[["IA", "iaStatus"], ["HOD", "hodStatus"], ["PD", "pdStatus"], ["CAMPA", "campaStatus"]].map(([label, key]) => {
              const status = statusDisplay(trackingProposal?.[key]);
              return (
                <Box key={key} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", p: 1.5, bgcolor: "#f9faf9", borderRadius: 1 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#6a8176" }}>{label} Status</Typography>
                  <Chip size="small" color={status.color} label={status.label} sx={{ fontSize: 11, fontWeight: 600 }} />
                </Box>
              );
            })}
          </Stack>
        </DialogContent>
      </Dialog>
    </Stack>
  );
}

function IADashboard({ children, pageTitle = "Dashboard" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const implementingAgencyName = sessionStorage.getItem("implementingAgencyName");
  const dashboardQuery = searchParams.toString();
  const dashboardQuerySuffix = dashboardQuery ? `?${dashboardQuery}` : "";
  const pathname = location.pathname.replace(/\/$/, "");
  const isDashboardPage = pathname === "/dashboard/implementingAgency";
  const isMyProposalsPage = pathname === "/dashboard/implementingAgency/proposals";
  const isNewProposalPage = location.pathname.endsWith("/new-proposal");
  const isCreateIAApoPage = location.pathname.endsWith("/central-apo");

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
          to={`/dashboard/implementingAgency${dashboardQuerySuffix}`}
          selected={isDashboardPage}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#fff", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/implementingAgency/proposals${dashboardQuerySuffix}`}
          selected={isMyProposalsPage}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AssignmentOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="My Proposals" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/implementingAgency/new-proposal${dashboardQuerySuffix}`}
          selected={isNewProposalPage}
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#e4efe7",
            "&.Mui-selected": { bgcolor: "#286347", color: "#fff" },
            "&.Mui-selected:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AddCircleOutlineOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Create New Proposal" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/implementingAgency/central-apo${dashboardQuerySuffix}`}
          selected={isCreateIAApoPage}
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#e4efe7",
            "&.Mui-selected": { bgcolor: "#286347", color: "#fff" },
            "&.Mui-selected:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Create Central APO" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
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
                IMPLEMENTING AGENCY{implementingAgencyName && ` (${implementingAgencyName})`}
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                {pageTitle}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 12, fontWeight: 700 }}>IA</Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userEmail || "Agency account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 4 } }}>
          {children || <IADashboardOverview />}
        </Container>
      </Box>
    </Box>
  );
}

export default IADashboard;
