import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppBar,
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
  FormControl,
  FormControlLabel,
  FormLabel,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Radio,
  RadioGroup,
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
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { openCentralApoPdfPreview } from "../../api/proposalPdf";
import { SuccessModal } from "../../components/ui";

const drawerWidth = 256;
const panelSx = {
  border: "1px solid #e1e9e3",
  borderRadius: 2,
  bgcolor: "#fff",
  boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
};
const actionButtonSx = {
  minWidth: 0,
  px: 1,
  py: 0.35,
  borderRadius: 1,
  borderColor: "#16813b",
  color: "#08752c",
  fontSize: 11,
  fontWeight: 700,
  textTransform: "none",
  "&:hover": { borderColor: "#0f6b30", bgcolor: "#f3fbf5" }
};

const formatDate = (value) => {
  if (!value) {
    return "N/A";
  }

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
};

function CentralApoProposalTable({ refreshKey, onProposalLoaded }) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [searchText, setSearchText] = useState("");
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    const schemeId = Number(searchParams.get("schemeId"));
    const organizationId = Number(searchParams.get("organizationId"));
    const token = sessionStorage.getItem("campaJwt")?.trim();

    const loadCentralApo = async () => {
      setLoading(true);
      setError("");

      if (!Number.isSafeInteger(schemeId) || schemeId <= 0
        || !Number.isSafeInteger(organizationId) || organizationId <= 0
        || !token) {
        setError("A valid scheme ID, organization ID, and session are required to load the central APO.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(apiUrls.fetchCentralApoListing(schemeId, organizationId), {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("The central APO API returned unexpected data.");
        }

        const proposal = {
          sno: 1,
          schemeId: data.schemeId,
          schemeName: data.schemeName,
          submissionDate: data.lastUpdatedAt,
          iaStatus: data.iaDecision || "PENDING",
          hodStatus: data.hodDecision || "PENDING",
          pdStatus: data.pdDecision || "PENDING",
          campaStatus: data.campaDecision || "PENDING",
          iaDecision: data.iaDecision,
          hodDecision: data.hodDecision,
          pdDecision: data.pdDecision,
          campaDecision: data.campaDecision,
          iaRemarks: data.iaRemarks,
          hodRemarks: data.hodRemarks,
          pdRemarks: data.pdRemarks,
          campaRemarks: data.campaRemarks,
          lastUpdatedAt: data.lastUpdatedAt,
          pdfData: data.pdfData,
          fileName: data.fileName
        };
        setProposals([proposal]);
        onProposalLoaded(proposal);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          console.error("Error loading Central Apo listing:", loadError);
          setError(loadError instanceof Error ? loadError.message : "Failed to load the central APO.");
          setProposals([]);
          onProposalLoaded(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadCentralApo();
    return () => controller.abort();
  }, [onProposalLoaded, refreshKey, searchParams]);

  const filteredProposals = proposals.filter((proposal) =>
    String(proposal.schemeName).toLowerCase().includes(searchText.toLowerCase())
  );
  const displayedProposals = filteredProposals.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const handleReview = async (proposal) => {
    const organizationId = Number(searchParams.get("organizationId"));
    setPdfError("");
    setPdfLoading(true);

    try {
      await openCentralApoPdfPreview(proposal.schemeId, organizationId);
    } catch (previewError) {
      setPdfError(previewError instanceof Error ? previewError.message : "Failed to open the Central APO PDF.");
    } finally {
      setPdfLoading(false);
    }
  };

  const statusFields = selectedProposal
    ? [
        ["IA Status", selectedProposal.iaStatus, selectedProposal.lastUpdatedAt],
        ["HOD Status", selectedProposal.hodStatus, selectedProposal.lastUpdatedAt],
        ["PD Status", selectedProposal.pdStatus, selectedProposal.lastUpdatedAt],
        ["CAMPA Status", selectedProposal.campaStatus, selectedProposal.lastUpdatedAt]
      ]
    : [];

  return (
    <Paper elevation={0} sx={{ ...panelSx, display: "flex", flexDirection: "column", height: { lg: "100%" }, overflow: "hidden" }}>
      <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2}>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
          Apos ({proposals.length})
        </Typography>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        {pdfError && <Alert severity="error" role="alert">{pdfError}</Alert>}
        <TextField
          placeholder="Search by scheme name..."
          size="small"
          value={searchText}
          onChange={(event) => {
            setSearchText(event.target.value);
            setPage(0);
          }}
          InputProps={{ startAdornment: <SearchIcon sx={{ mr: 1, color: "#999" }} /> }}
          sx={{ "& .MuiOutlinedInput-root": { bgcolor: "#f9faf9", borderRadius: 0.75, fontSize: 13 } }}
        />
      </Stack>

      <TableContainer sx={{ flexGrow: 1 }}>
        <Table sx={{ minWidth: 680 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "#174b35", borderBottom: "2px solid #e1e9e3" }}>
              {["S. No.", "Scheme Name", "Submission Date", "Status", "Actions"].map((heading) => (
                <TableCell
                  key={heading}
                  align={heading === "Actions" ? "center" : "left"}
                  sx={{ py: 2, px: 2.5, fontWeight: 700, color: "#fff", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}
                >
                  {heading}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3, color: "#6a8176" }}>Loading proposals...</TableCell></TableRow>
            ) : displayedProposals.length === 0 ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3, color: "#6a8176" }}>No proposals found</TableCell></TableRow>
            ) : displayedProposals.map((proposal) => (
              <TableRow key={proposal.schemeId} sx={{ borderBottom: "1px solid #e1e9e3", "&:hover": { bgcolor: "#f9faf9" } }}>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#23332d", fontWeight: 500 }}>{proposal.sno}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#23332d", fontWeight: 500 }}>{proposal.schemeName}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{formatDate(proposal.submissionDate)}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5 }}>
                  <Button
                    size="small"
                    onClick={() => setSelectedProposal(proposal)}
                    startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                    variant="outlined"
                    sx={actionButtonSx}
                  >
                    View
                  </Button>
                </TableCell>
                <TableCell align="center" sx={{ py: 2.5, px: 2.5 }}>
                  <Button
                    aria-label={`Review proposal ${proposal.schemeId}`}
                    size="small"
                    disabled={pdfLoading}
                    onClick={() => handleReview(proposal)}
                    startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                    variant="outlined"
                    sx={actionButtonSx}
                  >
                    {pdfLoading ? "Opening..." : "Review"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        rowsPerPageOptions={[5, 10, 25]}
        component="div"
        count={filteredProposals.length}
        rowsPerPage={rowsPerPage}
        page={page}
        onPageChange={(event, newPage) => setPage(newPage)}
        onRowsPerPageChange={(event) => {
          setRowsPerPage(parseInt(event.target.value, 10));
          setPage(0);
        }}
        sx={{ mt: "auto", borderTop: "1px solid #edf1ed" }}
      />

      <Dialog open={Boolean(selectedProposal)} onClose={() => setSelectedProposal(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ bgcolor: "#174b35", color: "#fff", fontWeight: 700 }}>Status Details</DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={2}>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", px: 1.5, py: 1.25, pt: 2, borderBottom: "1px solid #e1e9e3" }}>
              <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#344457", textTransform: "uppercase" }}>Review Stage</Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#344457", textAlign: "center", textTransform: "uppercase" }}>Status</Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#344457", textAlign: "right", textTransform: "uppercase" }}>Last Action Date</Typography>
            </Box>
            {statusFields.map(([label, status, lastActionDate]) => (
              <Box key={label} sx={{ display: "grid", gridTemplateColumns: "minmax(90px, 1fr) auto minmax(90px, 1fr)", gap: 1, alignItems: "center", p: 1.5, bgcolor: "#f9faf9", borderRadius: 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#6a8176" }}>{label}:</Typography>
                <Chip
                  label={status}
                  size="small"
                  sx={{
                    fontWeight: 600,
                    fontSize: 11,
                    height: 28,
                    bgcolor: status === "PENDING" ? "#fff3e0" : ["APPROVED", "SUBMITTED"].includes(status) ? "#e8f5e9" : "#ffebee",
                    color: status === "PENDING" ? "#e65100" : ["APPROVED", "SUBMITTED"].includes(status) ? "#2e7d32" : "#c62828"
                  }}
                />
                <Typography sx={{ fontSize: 12, color: "#23332d", textAlign: "right" }}>{formatDate(lastActionDate)}</Typography>
              </Box>
            ))}
            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
              <Button onClick={() => setSelectedProposal(null)} variant="contained" sx={{ bgcolor: "#174b35", color: "#fff", textTransform: "none", fontWeight: 600 }}>
                Close
              </Button>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>
    </Paper>
  );
}

function PdCentralApoPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [decision, setDecision] = useState("forward");
  const [remarks, setRemarks] = useState("");
  const [uploadMom, setUploadMom] = useState(null);
  const uploadMomInputRef = useRef(null);
  const [proposal, setProposal] = useState(null);
  const [decisionError, setDecisionError] = useState("");
  const [decisionSuccessOpen, setDecisionSuccessOpen] = useState(false);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [proposalRefreshKey, setProposalRefreshKey] = useState(0);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const dashboardQuery = searchParams.toString();
  const dashboardQuerySuffix = dashboardQuery ? `?${dashboardQuery}` : "";
  const handleProposalLoaded = useCallback((loadedProposal) => {
    setProposal(loadedProposal);
  }, []);

  const handleSubmitDecision = async (event) => {
    event.preventDefault();
    setDecisionError("");
    setDecisionSuccessOpen(false);

    const schemeId = Number(searchParams.get("schemeId"));
    const organizationId = Number(searchParams.get("organizationId"));
    const token = sessionStorage.getItem("campaJwt")?.trim();
    const pdRemarks = remarks.trim();

    if (!proposal || !Number.isSafeInteger(schemeId) || schemeId <= 0
      || !Number.isSafeInteger(organizationId) || organizationId <= 0
      || !token) {
      setDecisionError("A valid scheme, organization, and session are required to submit this decision.");
      return;
    }
    if (!pdRemarks) {
      setDecisionError("Enter remarks or recommendations before submitting.");
      return;
    }

    setDecisionSubmitting(true);
    try {
      const request = {
        schemeId,
        schemeName: proposal.schemeName,
        iaDecision: proposal.iaDecision,
        hodDecision: proposal.hodDecision,
        pdDecision: decision === "forward" ? "APPROVED" : "REVERTED",
        campaDecision: proposal.campaDecision,
        hodRemarks: proposal.hodRemarks,
        pdRemarks,
        campaRemarks: proposal.campaRemarks,
        lastUpdatedAt: null,
        fileName: uploadMom?.name || null
      };
      const formData = new FormData();
      formData.append("request", JSON.stringify(request));
      if (uploadMom) {
        formData.append("pdfData", uploadMom);
      }

      const response = await fetch(apiUrls.centralApoDecision(schemeId, organizationId), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (!response.ok) {
        throw new Error((await response.text()) || `Request failed with status ${response.status}`);
      }

      setDecisionSuccessOpen(true);
      setRemarks("");
      setUploadMom(null);
      if (uploadMomInputRef.current) {
        uploadMomInputRef.current.value = "";
      }
      setProposalRefreshKey((current) => current + 1);
    } catch (submitError) {
      console.error("Error submitting Central Apo PD decision:", submitError);
      setDecisionError(submitError instanceof Error ? submitError.message : "Failed to submit the PD decision.");
    } finally {
      setDecisionSubmitting(false);
    }
  };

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
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision/proposals${dashboardQuerySuffix}`}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AssignmentOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Proposals" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision/state-apo${dashboardQuerySuffix}`}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="State APO" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision/central-apo${dashboardQuerySuffix}`}
          selected
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#fff", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Central Apo" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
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
        <Drawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} PaperProps={{ sx: { width: drawerWidth, bgcolor: "#174b35" } }}>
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
                PROGRAMME DIVISION
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                Central Apo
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

        <Container maxWidth="xl" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 4 } }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 320px" },
              alignItems: "stretch",
              gap: 2.5
            }}
          >
            <CentralApoProposalTable refreshKey={proposalRefreshKey} onProposalLoaded={handleProposalLoaded} />
            <Paper component="form" elevation={0} onSubmit={handleSubmitDecision} sx={{ ...panelSx, p: 2.5, display: "flex", flexDirection: "column" }}>
              <FormControl component="fieldset" sx={{ width: "100%" }}>
                <FormLabel component="legend" sx={{ mb: 1.5, color: "#1d382b", fontSize: 14, fontWeight: 700, "&.Mui-focused": { color: "#1d382b" } }}>
                  Review &amp; Decision by PD <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
                </FormLabel>
                <RadioGroup
                  value={decision}
                  onChange={(event) => {
                    setDecision(event.target.value);
                    if (event.target.value !== "forward") {
                      setUploadMom(null);
                    }
                  }}
                  sx={{ mb: 2 }}
                >
                  <FormControlLabel
                    value="forward"
                    control={<Radio size="small" sx={{ color: "#c5cbd3", "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 600, color: "#23332d" }}>Approve and Forward to CAMPA</Typography>}
                    sx={{ alignItems: "center", ml: 0 }}
                  />
                  <FormControlLabel
                    value="return"
                    control={<Radio size="small" sx={{ color: "#c5cbd3", "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 500, color: "#23332d" }}>Return to HOD with Recommendation</Typography>}
                    sx={{ alignItems: "center", ml: 0 }}
                  />
                </RadioGroup>
              </FormControl>

              <Typography component="label" htmlFor="central-apo-remarks" sx={{ display: "block", mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
                Remarks / Recommendations <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              </Typography>
              {decisionError && <Alert severity="error" role="alert" sx={{ mb: 1 }}>{decisionError}</Alert>}
              <TextField
                id="central-apo-remarks"
                fullWidth
                multiline
                minRows={3}
                value={remarks}
                onChange={(event) => setRemarks(event.target.value.slice(0, 500))}
                placeholder="Enter remarks / recommendations (max 500 words)"
                slotProps={{
                  htmlInput: {
                    maxLength: 500,
                    "aria-label": "Remarks or recommendations",
                    "data-gramm": "false",
                    "data-gramm_editor": "false",
                    "data-enable-grammarly": "false"
                  }
                }}
                sx={{
                  "& .MuiOutlinedInput-root": { borderRadius: 1, fontSize: 12 },
                  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#d7dfe7" }
                }}
              />
              <Typography sx={{ mt: 0.5, mb: 2, color: "#687789", fontSize: 11, textAlign: "right" }}>
                {remarks.length} / 500
              </Typography>

              {decision === "forward" && (
                <Box sx={{ mb: 2 }}>
                  <Typography component="label" htmlFor="central-apo-upload-mom" sx={{ display: "block", mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
                    Upload Minutes of Meeting (max 40 MB)
                  </Typography>
                  <Button
                    component="label"
                    variant="outlined"
                    sx={{
                      borderColor: "#d7dfe7",
                      color: "#23332d",
                      fontSize: 12,
                      textTransform: "none"
                    }}
                  >
                    Choose file
                    <input
                      id="central-apo-upload-mom"
                      type="file"
                      name="pdfData"
                      ref={uploadMomInputRef}
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      hidden
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;
                        if (file && file.size > 40 * 1024 * 1024) {
                          setUploadMom(null);
                          setDecisionError("File must be 40 MB or smaller.");
                          event.target.value = "";
                          return;
                        }
                        setUploadMom(file);
                        setDecisionError("");
                      }}
                    />
                  </Button>
                  <Typography component="span" sx={{ ml: 1, color: "#687789", fontSize: 11 }}>
                    {uploadMom?.name || proposal?.fileName || "No file selected"}
                  </Typography>
                  {!uploadMom && proposal?.pdfData && proposal?.fileName && (
                    <Button
                      component="a"
                      href={`data:application/octet-stream;base64,${proposal.pdfData}`}
                      download={proposal.fileName}
                      size="small"
                      sx={{ ml: 1, fontSize: 11, textTransform: "none" }}
                    >
                      Download
                    </Button>
                  )}
                </Box>
              )}

              <Box sx={{ mt: "auto" }}>
                <Stack direction="row" justifyContent="flex-end">
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={decisionSubmitting || !proposal}
                    endIcon={<ArrowForwardIcon />}
                    sx={{
                      px: 2.5,
                      bgcolor: "#064b2a",
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: "none",
                      "&.Mui-disabled": { bgcolor: "#064b2a", color: "#fff", opacity: 0.55 }
                    }}
                  >
                    {decisionSubmitting ? "Submitting..." : "Submit Decision"}
                  </Button>
                </Stack>
              </Box>
            </Paper>
          </Box>
        </Container>

        <SuccessModal
          open={decisionSuccessOpen}
          title="Submitted successfully"
          message="PD decision has been submitted."
          onClose={() => setDecisionSuccessOpen(false)}
          buttonText="OK"
        />
      </Box>
    </Box>
  );
}

export default PdCentralApoPage;
