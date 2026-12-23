import { useEffect, useState } from "react";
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
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import CloseIcon from "@mui/icons-material/Close";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { openProposalPdfPreview } from "../../api/proposalPdf";
import { SuccessModal } from "../../components/ui";
import EcGbDecisionPage from "./EcGbDecisionPage";
import FinalReviewApprovalPage from "./FinalReviewApprovalPage";
import ApprovalLetterPage from "./ApprovalLetterPage";
import UserManagementPage from "./UserManagementPage";
import CampaStateApoPage from "./CampaStateApoPage";
import CampaCentralApoPage from "./CampaCentralApoPage";
import AddNewScheme from "./AddNewScheme";

const drawerWidth = 256;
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
const dashboardPanelSx = {
  border: "1px solid #e1e9e3",
  borderRadius: 2,
  bgcolor: "#fff",
  boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
};

const formatSubmissionDate = (value) => {
  if (!value) {
    return "N/A";
  }

  const dateValue = String(value).slice(0, 10);
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
};

async function getResponseErrorMessage(response) {
  const responseText = await response.text();
  if (!responseText) {
    return `Request failed with status ${response.status}`;
  }

  try {
    const responseBody = JSON.parse(responseText);
    if (typeof responseBody?.message === "string" && responseBody.message.trim()) {
      return responseBody.message;
    }
    if (typeof responseBody?.error === "string" && responseBody.error.trim()) {
      return responseBody.error;
    }
  } catch {
    return responseText;
  }

  return responseText;
}

function NationalCampaProposalsTable({ refreshKey, latestStatusUpdate }) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [searchText, setSearchText] = useState("");
  const [proposalsData, setProposalsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [selectedStatusProposal, setSelectedStatusProposal] = useState(null);
  const [searchParams] = useSearchParams();
  const schemeId = searchParams.get("schemeId");

  useEffect(() => {
    const fetchProposal = async () => {
      try {
        if (!schemeId) {
          throw new Error("No scheme ID provided");
        }

        setLoading(true);
        const token = sessionStorage.getItem("campaJwt");
        const requestOptions = {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        };
        const [response, roleStatusResponse] = await Promise.all([
          fetch(apiUrls.getListingProposalById(schemeId), requestOptions),
          fetch(apiUrls.schemeRoleStatusById(schemeId), requestOptions)
        ]);

        if (!response.ok) {
          throw new Error(`Failed to fetch proposal: ${response.status}`);
        }
        if (!roleStatusResponse.ok) {
          throw new Error(`Failed to fetch proposal role status: ${roleStatusResponse.status}`);
        }

        const [data, roleStatusData] = await Promise.all([response.json(), roleStatusResponse.json()]);
        const statusUpdate = latestStatusUpdate && String(latestStatusUpdate.schemeId) === String(data.schemeId)
          ? latestStatusUpdate
          : null;
        const statusData = {
          ...data,
          ...roleStatusData,
          ...(statusUpdate || {})
        };
        const proposal = {
          sno: 1,
          schemeId: data.schemeId,
          schemeName: data.schemeName,
          proposalId: data.proposalId,
          schemeDuration: data.schemeDuration,
          proposedFinancialOutlay: data.proposedFinancialOutlay.toFixed(2),
          submissionDate: data.submissionDate,
          stateNames: Array.isArray(data.stateNames) ? data.stateNames.join(", ") : data.stateNames || "N/A",
          hodUpdatedAt: statusData.hodUpdatedAt,
          pdUpdatedAt: statusData.pdUpdatedAt,
          campaUpdatedAt: statusData.campaUpdatedAt,
          campaStatus: statusData.campaStatus,
          hodStatus: statusData.hodStatus,
          pdStatus: statusData.pdStatus
        };
        setProposalsData([proposal]);
        setSelectedStatusProposal((currentProposal) =>
          currentProposal && String(currentProposal.schemeId) === String(proposal.schemeId)
            ? proposal
            : currentProposal
        );
        setError("");
      } catch (fetchError) {
        console.error("Error fetching National CAMPA proposals:", fetchError);
        setError(fetchError.message);
        setProposalsData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProposal();
  }, [latestStatusUpdate, refreshKey, schemeId]);

  const filteredProposals = proposalsData.filter((proposal) =>
    proposal.schemeName.toLowerCase().includes(searchText.toLowerCase()) ||
    proposal.proposalId.toLowerCase().includes(searchText.toLowerCase())
  );
  const displayedProposals = filteredProposals.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const handleViewProposal = async (proposal) => {
    setPdfError("");
    setPdfLoading(true);
    try {
      await openProposalPdfPreview(proposal.schemeId);
    } catch (previewError) {
      setPdfError(previewError.message);
    } finally {
      setPdfLoading(false);
    }
  };

  const statusFields = selectedStatusProposal
    ? [
        ["HOD Status", selectedStatusProposal.hodStatus, selectedStatusProposal.hodUpdatedAt],
        ["PD Status", selectedStatusProposal.pdStatus, selectedStatusProposal.pdUpdatedAt],
        ["CAMPA Status", selectedStatusProposal.campaStatus, selectedStatusProposal.campaUpdatedAt]
      ]
    : [];

  return (
    <Paper
      elevation={0}
      sx={{ ...dashboardPanelSx, display: "flex", flexDirection: "column", height: { lg: "100%" }, overflow: "hidden" }}
    >
      <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2}>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
          Proposals ({proposalsData.length})
        </Typography>
        {pdfError && <Alert severity="error" role="alert">{pdfError}</Alert>}
        <TextField
          placeholder="Search by scheme name or proposal ID..."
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
        <Table sx={{ minWidth: 980 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "#174b35", borderBottom: "2px solid #e1e9e3" }}>
              {["S. No.", "Scheme Name", "Proposal ID", "Scheme Duration", "Participating States", "Total Outlay", "Submission Date", "Status", "Actions"].map((heading) => (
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
              <TableRow><TableCell colSpan={9} align="center" sx={{ py: 3, color: "#6a8176" }}>Loading proposals...</TableCell></TableRow>
            ) : error ? (
              <TableRow><TableCell colSpan={9} align="center" sx={{ py: 3, color: "#c62828" }}>Error loading proposals: {error}</TableCell></TableRow>
            ) : displayedProposals.length === 0 ? (
              <TableRow><TableCell colSpan={9} align="center" sx={{ py: 3, color: "#6a8176" }}>No proposals found</TableCell></TableRow>
            ) : displayedProposals.map((proposal) => (
              <TableRow key={proposal.schemeId} sx={{ borderBottom: "1px solid #e1e9e3", "&:hover": { bgcolor: "#f9faf9" } }}>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#23332d", fontWeight: 500 }}>{proposal.sno}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#23332d", fontWeight: 500 }}>{proposal.schemeName}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{proposal.proposalId}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{proposal.schemeDuration}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{proposal.stateNames}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{proposal.proposedFinancialOutlay}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5, fontSize: 13, color: "#46564e" }}>{formatSubmissionDate(proposal.submissionDate)}</TableCell>
                <TableCell sx={{ py: 2.5, px: 2.5 }}>
                  <Button
                    size="small"
                    onClick={() => setSelectedStatusProposal(proposal)}
                    startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                    variant="outlined"
                    sx={actionButtonSx}
                  >
                    View
                  </Button>
                </TableCell>
                <TableCell align="center" sx={{ py: 2.5, px: 2.5 }}>
                  <Button
                    aria-label={`Review proposal ${proposal.proposalId}`}
                    size="small"
                    disabled={pdfLoading}
                    onClick={() => handleViewProposal(proposal)}
                    startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                    variant="outlined"
                    sx={actionButtonSx}
                  >
                    Review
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
        sx={{
          mt: "auto",
          borderTop: "1px solid #edf1ed",
          "& .MuiTablePagination-root": { fontSize: 13 },
          "& .MuiTablePagination-selectLabel": { margin: 0 }
        }}
      />

      <Dialog open={Boolean(selectedStatusProposal)} onClose={() => setSelectedStatusProposal(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ bgcolor: "#174b35", color: "#fff", fontWeight: 700 }}>Status Details</DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={2}>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", alignItems: "center", px: 1.5, py: 1.25, pt: 2, borderBottom: "1px solid #e1e9e3" }}>
              <Typography sx={{ fontSize: 11, lineHeight: 1.2, fontWeight: 700, color: "#344457", textTransform: "uppercase" }}>Review Stage</Typography>
              <Typography sx={{ fontSize: 11, lineHeight: 1.2, fontWeight: 700, color: "#344457", textAlign: "center", textTransform: "uppercase" }}>Status</Typography>
              <Typography sx={{ fontSize: 11, lineHeight: 1.2, fontWeight: 700, color: "#344457", textAlign: "right", textTransform: "uppercase" }}>Last Action Date</Typography>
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
                    bgcolor: status === "PENDING" ? "#fff3e0" : status === "APPROVED" ? "#e8f5e9" : "#ffebee",
                    color: status === "PENDING" ? "#e65100" : status === "APPROVED" ? "#2e7d32" : "#c62828"
                  }}
                />
                <Typography sx={{ fontSize: 12, color: "#23332d", textAlign: "right" }}>{formatSubmissionDate(lastActionDate)}</Typography>
              </Box>
            ))}
            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
              <Button onClick={() => setSelectedStatusProposal(null)} variant="contained" sx={{ bgcolor: "#174b35", color: "#fff", textTransform: "none", fontWeight: 600 }}>
                Close
              </Button>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>
    </Paper>
  );
}

function NationalCampaDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [apoDialogOpen, setApoDialogOpen] = useState(false);
  const activeSection = location.pathname.endsWith("/ec-gb-decision")
    ? "ecGbDecision"
    : location.pathname.endsWith("/state-apo")
      ? "stateApo"
      : location.pathname.endsWith("/central-apo")
        ? "centralApo"
        : location.pathname.endsWith("/final-review-approval")
          ? "finalReview"
          : location.pathname.endsWith("/approval-letter")
            ? "approvalLetter"
            : location.pathname.endsWith("/user-management")
              ? "userManagement"
              : location.pathname.endsWith("/add-new-scheme")
                ? "addNewScheme"
                : "dashboard";
  const [decision, setDecision] = useState("forward");
  const [remarks, setRemarks] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [decisionSuccessOpen, setDecisionSuccessOpen] = useState(false);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [proposalRefreshKey, setProposalRefreshKey] = useState(0);
  const [latestStatusUpdate, setLatestStatusUpdate] = useState(null);
  const [searchParams] = useSearchParams();
  const schemeIdParam = searchParams.get("schemeId");
  const dashboardQuery = searchParams.toString();
  const dashboardUrl = dashboardQuery ? `/dashboard/nationalCampa?${dashboardQuery}` : "/dashboard/nationalCampa";
  const ecGbDecisionUrl = dashboardQuery
    ? `/dashboard/nationalCampa/ec-gb-decision?${dashboardQuery}`
    : "/dashboard/nationalCampa/ec-gb-decision";
  const finalReviewApprovalUrl = dashboardQuery
    ? `/dashboard/nationalCampa/final-review-approval?${dashboardQuery}`
    : "/dashboard/nationalCampa/final-review-approval";
  const approvalLetterUrl = dashboardQuery
    ? `/dashboard/nationalCampa/approval-letter?${dashboardQuery}`
    : "/dashboard/nationalCampa/approval-letter";
  const userManagementUrl = dashboardQuery
    ? `/dashboard/nationalCampa/user-management?${dashboardQuery}`
    : "/dashboard/nationalCampa/user-management";
  const addNewSchemeUrl = dashboardQuery
    ? `/dashboard/nationalCampa/add-new-scheme?${dashboardQuery}`
    : "/dashboard/nationalCampa/add-new-scheme";
  const stateApoUrl = dashboardQuery
    ? `/dashboard/nationalCampa/state-apo?${dashboardQuery}`
    : "/dashboard/nationalCampa/state-apo";
  const centralApoUrl = dashboardQuery
    ? `/dashboard/nationalCampa/central-apo?${dashboardQuery}`
    : "/dashboard/nationalCampa/central-apo";
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");

  const handleSubmitDecision = async (event) => {
    event.preventDefault();
    setDecisionError("");

    const numericSchemeId = Number(schemeIdParam);
    if (!schemeIdParam || !Number.isSafeInteger(numericSchemeId) || numericSchemeId <= 0) {
      setDecisionError("A valid scheme ID is required to submit this decision.");
      return;
    }

    const campaRemarks = remarks.trim();
    if (!campaRemarks) {
      setDecisionError("Enter remarks or recommendations before submitting.");
      return;
    }

    const token = sessionStorage.getItem("campaJwt");
    if (!token) {
      setDecisionError("Your session has expired. Please sign in again.");
      return;
    }

    setDecisionSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("request", JSON.stringify({
        schemeId: numericSchemeId,
        roleCode: "NATIONAL_CAMPA",
        status: decision === "forward" ? "APPROVED" : "REVERTED",
        hodRemarks: "",
        pdRemarks: "",
        campaRemarks
      }));

      const response = await fetch(apiUrls.updateRoleStatus, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(await getResponseErrorMessage(response));
      }

      const statusUpdate = await response.json();
      setLatestStatusUpdate(statusUpdate);
      setDecision("forward");
      setRemarks("");
      setProposalRefreshKey((currentKey) => currentKey + 1);
      setDecisionSuccessOpen(true);
    } catch (submitError) {
      console.error("Error submitting National CAMPA decision:", submitError);
      setDecisionError(submitError.message);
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
          to={dashboardUrl}
          selected={activeSection === "dashboard"}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#fff", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={userManagementUrl}
          selected={activeSection === "userManagement"}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" }, "&:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="User Management" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={ecGbDecisionUrl}
          selected={activeSection === "ecGbDecision"}
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#e4efe7",
            "&.Mui-selected": { bgcolor: "#286347", color: "#fff" },
            "&.Mui-selected:hover": { bgcolor: "#286347" },
            "&:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><GavelOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText
            primary="Preliminary Review & Recommendation"
            slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }}
          />
        </ListItemButton>

        <ListItemButton
          component={RouterLink}
          to={finalReviewApprovalUrl}
          selected={activeSection === "finalReview"}
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#e4efe7",
            "&.Mui-selected": { bgcolor: "#286347", color: "#fff" },
            "&.Mui-selected:hover": { bgcolor: "#286347" },
            "&:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><GavelOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText
            primary="Final Review and Approval"
            slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }}
          />
        </ListItemButton>

        <ListItemButton
          component={RouterLink}
          to={approvalLetterUrl}
          selected={activeSection === "approvalLetter"}
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#e4efe7",
            "&.Mui-selected": { bgcolor: "#286347", color: "#fff" },
            "&.Mui-selected:hover": { bgcolor: "#286347" },
            "&:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DescriptionOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText
            primary="Approval Letter"
            slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }}
          />
        </ListItemButton>
        <ListItemButton
          selected={activeSection === "stateApo" || activeSection === "centralApo"}
          onClick={() => {
            setMobileNavOpen(false);
            setApoDialogOpen(true);
          }}
          aria-haspopup="dialog"
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" }, "&:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Annual Plan Operation" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={addNewSchemeUrl}
          selected={activeSection === "addNewScheme"}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" }, "&:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AddCircleOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Add New Scheme" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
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
        aria-labelledby="apo-dialog-title"
        maxWidth="sm"
        fullWidth
        sx={{ "& .MuiDialog-paper": { borderRadius: 3, overflow: "hidden" } }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1.5,
            p: { xs: 2.5, sm: 3 },
            background: "linear-gradient(135deg, #174b35 0%, #286347 100%)",
            color: "#fff"
          }}
        >
          <Box sx={{ flexGrow: 1 }}>
            <Typography sx={{ color: "#c5e1cc", fontSize: 10, fontWeight: 700, letterSpacing: 1.2 }}>
              ANNUAL PLAN OPERATION
            </Typography>
            <DialogTitle id="apo-dialog-title" sx={{ p: 0, pt: 0.5, fontSize: 20, fontWeight: 700 }}>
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
            <Button
              component={RouterLink}
              to={centralApoUrl}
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
                <AccountBalanceOutlinedIcon />
              </Box>
              <Box sx={{ flexGrow: 1 }}>
                <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 700 }}>
                  Central APO
                </Typography>
                <Typography component="span" sx={{ display: "block", mt: 0.25, color: "#6a8176", fontSize: 12, fontWeight: 400 }}>
                  Manage the central annual plan
                </Typography>
              </Box>
              <ArrowForwardIcon sx={{ color: "#6a8176", fontSize: 19 }} />
            </Button>
            <Button
              component={RouterLink}
              to={stateApoUrl}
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
                <LocationOnOutlinedIcon />
              </Box>
              <Box sx={{ flexGrow: 1 }}>
                <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 700 }}>
                  State APO
                </Typography>
                <Typography component="span" sx={{ display: "block", mt: 0.25, color: "#6a8176", fontSize: 12, fontWeight: 400 }}>
                  Manage state-level annual plans
                </Typography>
              </Box>
              <ArrowForwardIcon sx={{ color: "#6a8176", fontSize: 19 }} />
            </Button>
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
                NATIONAL CAMPA
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                {activeSection === "dashboard"
                  ? "Dashboard"
                  : activeSection === "ecGbDecision"
                    ? "Preliminary Review & Recommendation"
                    : activeSection === "finalReview"
                      ? "Final Review and Approval"
                      : activeSection === "approvalLetter"
                        ? "Approval Letter"
                        : activeSection === "stateApo"
                          ? "State Annual Plan Operation"
                          : activeSection === "centralApo"
                            ? "Central Annual Plan Operation"
                            : activeSection === "addNewScheme"
                              ? "Add New Scheme"
                              : "User Management"}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 12, fontWeight: 700 }}>NC</Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userEmail || "National CAMPA account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 4 } }}>
          {activeSection === "userManagement" && (
            <UserManagementPage />
          )}
          {activeSection === "ecGbDecision" && (
            <EcGbDecisionPage schemeId={schemeIdParam} />
          )}
          {activeSection === "finalReview" && (
            <FinalReviewApprovalPage schemeId={schemeIdParam} />
          )}
          {activeSection === "approvalLetter" && <ApprovalLetterPage />}
          {activeSection === "stateApo" && <CampaStateApoPage />}
          {activeSection === "centralApo" && <CampaCentralApoPage />}
          {activeSection === "addNewScheme" && <AddNewScheme />}
          <Box
            sx={{
              display: activeSection === "dashboard" ? "grid" : "none",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 320px" },
              alignItems: "stretch",
              gap: 2.5
            }}
          >
            <NationalCampaProposalsTable refreshKey={proposalRefreshKey} latestStatusUpdate={latestStatusUpdate} />
            <Paper
              component="form"
              elevation={0}
              onSubmit={handleSubmitDecision}
              sx={{ ...dashboardPanelSx, p: 2.5, height: { lg: "100%" }, display: "flex", flexDirection: "column" }}
            >
              <FormControl component="fieldset" sx={{ width: "100%" }}>
                <FormLabel
                  component="legend"
                  sx={{ mb: 1.5, color: "#1d382b", fontSize: 14, fontWeight: 700, "&.Mui-focused": { color: "#1d382b" } }}
                >
                  Review & Decision by National CAMPA <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
                </FormLabel>
                <RadioGroup
                  value={decision}
                  onChange={(event) => setDecision(event.target.value)}
                  sx={{ mb: 2 }}
                >
                  <FormControlLabel
                    value="forward"
                    control={<Radio size="small" sx={{ color: "#c5cbd3", "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 600, color: "#23332d" }}>Approve Proposal</Typography>}
                    sx={{ alignItems: "center", ml: 0 }}
                  />
                  <FormControlLabel
                    value="return"
                    control={<Radio size="small" sx={{ color: "#c5cbd3", "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 500, color: "#23332d" }}>Return to PD with Recommendation</Typography>}
                    sx={{ alignItems: "center", ml: 0 }}
                  />
                </RadioGroup>
              </FormControl>

              <Typography component="label" htmlFor="campa-decision-remarks" sx={{ display: "block", mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
                Remarks / Recommendations <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              </Typography>
              {decisionError && <Alert severity="error" role="alert" sx={{ mb: 1 }}>{decisionError}</Alert>}
              <TextField
                id="campa-decision-remarks"
                data-gramm="false"
                data-gramm_editor="false"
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
                    "data-gramm_editor": "false"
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

              <Box sx={{ mt: "auto" }}>
                <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={decisionSubmitting}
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
          message="National CAMPA decision has been submitted."
          onClose={() => setDecisionSuccessOpen(false)}
          buttonText="OK"
        />
      </Box>
    </Box>
  );
}

export default NationalCampaDashboard;
