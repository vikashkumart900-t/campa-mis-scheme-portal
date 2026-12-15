import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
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
  MenuItem,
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
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Link as RouterLink, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { openApoPdfPreview } from "../../api/proposalPdf";

const drawerWidth = 256;
const sessionTimeoutSeconds = 60 * 60;
const allStatesValue = "__ALL_STATES__";

function mapStateApoListing(responseData, index) {
  if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
    throw new Error("The State APO listing API returned unexpected data.");
  }

  const schemeId = Number(responseData.schemeId);
  const proposalId = String(responseData.proposalId ?? "").trim();
  const schemeName = String(responseData.schemeName ?? "").trim();
  const officeName = String(responseData.officeName ?? "").trim();
  const officeId = Number(responseData.officeId ?? responseData.dfoOfficeId);
  const stateFund = Number(responseData.stateFund);
  const status = String(responseData.pdStatus ?? responseData.cwlwStatus ?? "").trim();
  const displayStatus = status === "APPROVE_FORWARD_TO_CAMPA"
    ? "Forwarded to CAMPA"
    : status === "RETURN_TO_CWLW"
      ? "Returned to CWLW"
      : "Pending";
  const stateCode = responseData.stateCode ?? responseData.state_code ?? responseData.statecode;
  const lastUpdatedAt = new Date(responseData.lastUpdatedAt);

  if (
    !Number.isSafeInteger(schemeId) ||
    schemeId <= 0 ||
    !proposalId ||
    !schemeName ||
    !Number.isSafeInteger(officeId) ||
    officeId <= 0 ||
    responseData.stateFund === null ||
    responseData.stateFund === undefined ||
    String(responseData.stateFund).trim() === "" ||
    !Number.isFinite(stateFund)
  ) {
    throw new Error("The State APO listing API returned incomplete scheme details.");
  }

  return {
    sno: index + 1,
    selectionId: index + 1,
    schemeId,
    proposalId,
    stateCode,
    schemeName,
    officeName,
    officeId,
    outlay: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(stateFund),
    status: displayStatus,
    pdfData: responseData.pdfData,
    fileName: responseData.fileName,
    lastUpdated: responseData.lastUpdatedAt && !Number.isNaN(lastUpdatedAt.getTime())
      ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      }).format(lastUpdatedAt)
      : "—"
  };
}

function mapNominatedState(responseData) {
  if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
    throw new Error("The nominated states API returned unexpected data.");
  }

  const code = String(responseData.stateCode ?? "").trim();
  const name = String(responseData.stateName ?? "").trim();
  if (!code || !name) {
    throw new Error("The nominated states API returned incomplete state details.");
  }

  return { code, name };
}

function normalizeStateCode(stateCode) {
  const code = String(stateCode ?? "").trim();
  return /^\d+$/.test(code) ? String(Number(code)) : code.toLowerCase();
}

async function getApiErrorMessage(response) {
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

function getStatusColors(status) {
  const normalizedStatus = status.toLowerCase();
  if (normalizedStatus.includes("return")) {
    return { border: "#efb0b0", background: "#ffe1e1", text: "#b71c1c" };
  }
  if (normalizedStatus.includes("pending")) {
    return { border: "#f1d99b", background: "#fff0c2", text: "#885600" };
  }
  return { border: "#9fd4a8", background: "#d8f3dc", text: "#08752c" };
}

function PdStateApoPage() {
  const { userType } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const expiresAt = useRef(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const token = sessionStorage.getItem("campaJwt");
  const dashboardQuery = searchParams.toString();
  const dashboardQuerySuffix = dashboardQuery ? `?${dashboardQuery}` : "";
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const [searchText, setSearchText] = useState("");
  const [selectedStateCode, setSelectedStateCode] = useState("");
  const [nominatedStates, setNominatedStates] = useState([]);
  const [stateOptionsLoading, setStateOptionsLoading] = useState(true);
  const [stateOptionsError, setStateOptionsError] = useState("");
  const [stateApos, setStateApos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [selectedApoIds, setSelectedApoIds] = useState([]);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [decisionSuccess, setDecisionSuccess] = useState("");
  const [listingRefreshKey, setListingRefreshKey] = useState(0);
  const [decision, setDecision] = useState("approve");
  const [remarks, setRemarks] = useState("");
  const [uploadMom, setUploadMom] = useState(null);
  const uploadMomInputRef = useRef(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const schemeId = searchParams.get("schemeId");
  const selectedStateName = nominatedStates.find((state) => state.code === selectedStateCode)?.name;
  const allStatesSelected = selectedStateCode === allStatesValue;
  const filteredStateApos = stateApos.filter((stateApo) =>
    selectedStateCode
    && (
      allStatesSelected
      || normalizeStateCode(stateApo.stateCode) === normalizeStateCode(selectedStateCode)
    )
    && `${stateApo.schemeName} ${stateApo.proposalId}`.toLowerCase().includes(searchText.toLowerCase())
  );
  const filteredApoIds = filteredStateApos.map((stateApo) => stateApo.selectionId);
  const allFilteredSelected = filteredApoIds.length > 0
    && filteredApoIds.every((selectionId) => selectedApoIds.includes(selectionId));
  const someFilteredSelected = filteredApoIds.some((selectionId) => selectedApoIds.includes(selectionId));
  const selectedCount = selectedApoIds.filter((selectionId) =>
    stateApos.some((stateApo) => stateApo.selectionId === selectionId)
  ).length;
  const selectedStateApos = stateApos.filter((stateApo) =>
    selectedApoIds.includes(stateApo.selectionId)
  );

  const handleReview = async (stateApo) => {
    setPdfLoading(true);
    setPdfError("");
    try {
      await openApoPdfPreview(stateApo.schemeId, stateApo.officeId);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Unable to open the State APO PDF.");
    } finally {
      setPdfLoading(false);
    }
  };

  const toggleApoSelection = (selectionId) => {
    setDecisionError("");
    setDecisionSuccess("");
    setSelectedApoIds((currentIds) =>
      currentIds.includes(selectionId)
        ? currentIds.filter((currentId) => currentId !== selectionId)
        : [...currentIds, selectionId]
    );
  };

  const handleStateChange = (event) => {
    setSelectedStateCode(event.target.value);
    setSearchText("");
    setPage(0);
    setSelectedApoIds([]);
    setDecisionError("");
    setDecisionSuccess("");
  };

  useEffect(() => {
    const controller = new AbortController();

    const loadNominatedStates = async () => {
      setStateOptionsLoading(true);
      setStateOptionsError("");
      setNominatedStates([]);
      setSelectedStateCode("");

      if (!schemeId) {
        setStateOptionsError("A scheme ID is required to load nominated states.");
        setStateOptionsLoading(false);
        return;
      }

      if (!token || token.toLowerCase() === "authenticated") {
        setStateOptionsError("Your session has expired. Please sign in again.");
        setStateOptionsLoading(false);
        return;
      }

      try {
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.nominatedStates(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        const responseData = await response.json();
        if (!Array.isArray(responseData)) {
          throw new Error("The nominated states API returned unexpected data.");
        }

        const mappedStates = responseData.map(mapNominatedState);
        setNominatedStates(Array.from(new Map(mappedStates.map((state) => [state.code, state])).values()));
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error loading nominated states:", error);
          setStateOptionsError(error instanceof Error ? error.message : "Failed to load nominated states.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setStateOptionsLoading(false);
        }
      }
    };

    loadNominatedStates();
    return () => controller.abort();
  }, [schemeId, token]);

  const toggleAllFiltered = () => {
    setDecisionError("");
    setDecisionSuccess("");
    setSelectedApoIds((currentIds) => {
      if (allFilteredSelected) {
        return currentIds.filter((selectionId) => !filteredApoIds.includes(selectionId));
      }
      return [...new Set([...currentIds, ...filteredApoIds])];
    });
  };

  const handleSubmitDecision = async (event) => {
    event.preventDefault();
    setDecisionError("");
    setDecisionSuccess("");

    if (selectedStateApos.length === 0) {
      setDecisionError("Select at least one State APO before submitting.");
      return;
    }

    const decisionRemarks = remarks.trim();
    if (!decisionRemarks) {
      setDecisionError("Enter remarks or recommendations before submitting.");
      return;
    }

    const incompleteApo = selectedStateApos.find((stateApo) => (
      !Number.isSafeInteger(Number(stateApo.schemeId)) ||
      Number(stateApo.schemeId) <= 0 ||
      !(
        (typeof stateApo.stateCode === "string" && stateApo.stateCode.trim()) ||
        (typeof stateApo.stateCode === "number" && Number.isFinite(stateApo.stateCode))
      )
    ));
    if (incompleteApo) {
      const missingDetails = [];
      if (!Number.isSafeInteger(Number(incompleteApo.schemeId)) || Number(incompleteApo.schemeId) <= 0) {
        missingDetails.push("schemeId");
      }
      if (!(
        (typeof incompleteApo.stateCode === "string" && incompleteApo.stateCode.trim()) ||
        (typeof incompleteApo.stateCode === "number" && Number.isFinite(incompleteApo.stateCode))
      )) {
        missingDetails.push("stateCode");
      }
      setDecisionError(`${incompleteApo.proposalId} is missing required ${missingDetails.join(", ")}.`);
      return;
    }

    if (!token || token.toLowerCase() === "authenticated") {
      setDecisionError("Your session has expired. Please sign in again.");
      return;
    }

    const role = sessionStorage.getItem("campaUserRole")?.trim();
    if (!role) {
      setDecisionError("Your user role is unavailable. Please sign in again.");
      return;
    }

    const requestBody = selectedStateApos.map((stateApo) => ({
      schemeId: Number(stateApo.schemeId),
      stateCode: stateApo.stateCode,
      pdDecision: decision === "approve" ? "APPROVE_FORWARD_TO_CAMPA" : "RETURN_TO_CWLW",
      pdRemarks: decisionRemarks,
      fileName: uploadMom?.name || stateApo.fileName || null,
      role
    }));

    setDecisionSubmitting(true);
    try {
      const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
      const formData = new FormData();
      formData.append("request", JSON.stringify(requestBody));
      if (uploadMom) {
        formData.append("uploadMom", uploadMom);
      }

      const response = await fetch(apiUrls.cwlwDecision, {
        method: "POST",
        headers: { Authorization: authorization },
        body: formData
      });

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response));
      }

      setDecisionSuccess(`Decision submitted for ${selectedStateApos.length} State APO(s).`);
      setSelectedApoIds([]);
      setRemarks("");
      setUploadMom(null);
      if (uploadMomInputRef.current) {
        uploadMomInputRef.current.value = "";
      }
      setListingRefreshKey((currentKey) => currentKey + 1);
    } catch (error) {
      console.error("Error submitting PD State APO decision:", error);
      setDecisionError(error instanceof Error ? error.message : "Failed to submit State APO decision.");
    } finally {
      setDecisionSubmitting(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    const loadStateApos = async () => {
      setLoading(true);
      setLoadError("");
      setStateApos([]);
      setSelectedApoIds([]);

      if (!schemeId) {
        setLoadError("A scheme ID is required to load State APOs.");
        setLoading(false);
        return;
      }

      if (!token || token.toLowerCase() === "authenticated") {
        setLoadError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.fetchPdCampaDfoListing(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        const listingData = await response.json();
        const listingRecords = Array.isArray(listingData) ? listingData : [listingData];
        setStateApos(listingRecords.map(mapStateApoListing));
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error loading PD State APO listing:", error);
          setLoadError(error instanceof Error ? error.message : "Failed to load State APOs.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadStateApos();
    return () => controller.abort();
  }, [listingRefreshKey, schemeId, token]);

  useEffect(() => {
    if (userType !== "programDivision" || !token) {
      return undefined;
    }

    expiresAt.current = Date.now() + sessionTimeoutSeconds * 1000;
    const updateCountdown = () => {
      const secondsLeft = Math.ceil((expiresAt.current - Date.now()) / 1000);
      if (secondsLeft <= 0) {
        sessionStorage.removeItem("campaJwt");
        navigate("/login", { replace: true });
      }
    };

    const timer = window.setInterval(updateCountdown, 1000);
    document.addEventListener("visibilitychange", updateCountdown);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateCountdown);
    };
  }, [navigate, token, userType]);

  if (userType !== "programDivision") {
    return <Navigate to="/login" replace />;
  }

  if (!token) {
    const loginParams = new URLSearchParams(searchParams);
    loginParams.set("userType", userType);
    return <Navigate to={`/signin?${loginParams.toString()}`} replace />;
  }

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
          selected
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#fff", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><AccountBalanceOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="State APO" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
        <ListItemButton
          component={RouterLink}
          to={`/dashboard/programDivision/central-apo${dashboardQuerySuffix}`}
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#e4efe7", "&.Mui-selected": { bgcolor: "#286347", color: "#fff" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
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
                PROGRAMME DIVISION
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                State APO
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
          <Paper
            elevation={0}
            sx={{
              mb: 2.5,
              p: { xs: 2, md: 2.5 },
              border: "1px solid #e1e9e3",
              borderLeft: "4px solid #174b35",
              borderRadius: 2,
              bgcolor: "#f7faf7"
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "center" }}
              justifyContent="space-between"
              spacing={2}
            >
              <Box>
                <Typography component="h2" sx={{ fontSize: 17, fontWeight: 700, color: "#23332d" }}>
                  Choose a State
                </Typography>
                <Typography sx={{ mt: 0.5, fontSize: 13, color: "#6a8176" }}>
                  View State APOs submitted by DFOs in the selected state.
                </Typography>
              </Box>
              <TextField
                select
                label="Select State"
                size="small"
                value={selectedStateCode}
                onChange={handleStateChange}
                InputLabelProps={{ shrink: true }}
                SelectProps={{
                  displayEmpty: true,
                  renderValue: (value) => {
                    if (value === allStatesValue) {
                      return "Select All States";
                    }

                    return value
                      ? nominatedStates.find((state) => state.code === value)?.name || value
                      : "Select a state";
                  }
                }}
                error={Boolean(stateOptionsError)}
                helperText={
                  stateOptionsError
                  || (stateOptionsLoading
                    ? "Loading nominated states..."
                    : nominatedStates.length === 0
                      ? "No nominated states are available for this scheme."
                      : "")
                }
                sx={{
                  width: { xs: "100%", sm: 750 },
                  "& .MuiInputLabel-root": { fontSize: 13 },
                  "& .MuiOutlinedInput-root": { bgcolor: "#fff", borderRadius: 1, fontSize: 13 }
                }}
              >
                <MenuItem value="" disabled sx={{ fontSize: 13 }}>Select a state</MenuItem>
                <MenuItem value={allStatesValue} sx={{ fontSize: 13 }}>Select All States</MenuItem>
                {nominatedStates.map((state) => (
                  <MenuItem key={state.code} value={state.code} sx={{ fontSize: 13 }}>{state.name}</MenuItem>
                ))}
              </TextField>
            </Stack>
          </Paper>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 320px" },
              alignItems: "stretch",
              gap: 2.5
            }}
          >
            <Paper
              elevation={0}
              sx={{
                display: "flex",
                flexDirection: "column",
                minHeight: { lg: 500 },
                overflow: "hidden",
                border: "1px solid #e1e9e3",
                borderRadius: 2,
                bgcolor: "#fff",
                boxShadow: "0 2px 8px rgba(31,56,44,0.06)"
              }}
            >
              <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
                  {allStatesSelected
                    ? `State APOs for All States (${filteredStateApos.length})`
                    : selectedStateName
                      ? `State APOs for ${selectedStateName} (${filteredStateApos.length})`
                      : "Select a state to view State APOs"}
                </Typography>
                <TextField
                  placeholder="Search State APOs by scheme name or proposal ID..."
                  size="small"
                  value={searchText}
                  onChange={(event) => {
                    setSearchText(event.target.value);
                    setPage(0);
                  }}
                  InputProps={{
                    startAdornment: <SearchIcon sx={{ mr: 1, color: "#98a29c", fontSize: 19 }} />
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { bgcolor: "#f9faf9", borderRadius: 0.75, fontSize: 13 } }}
                />
                {pdfError && (
                  <Alert severity="error" onClose={() => setPdfError("")}>
                    {pdfError}
                  </Alert>
                )}
              </Stack>

              <TableContainer sx={{ flexGrow: 1, minWidth: 0 }}>
                <Table sx={{ width: "100%", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "4%" }} />
                    <col style={{ width: "5%" }} />
                    <col style={{ width: "25%" }} />
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "13%" }} />
                    <col style={{ width: "12%" }} />
                  </colgroup>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#174b35" }}>
                      <TableCell padding="checkbox" align="center" sx={{ px: 0.5, borderBottom: "none" }}>
                        <Checkbox
                          checked={allFilteredSelected}
                          indeterminate={someFilteredSelected && !allFilteredSelected}
                          onChange={toggleAllFiltered}
                          disabled={filteredApoIds.length === 0}
                          inputProps={{ "aria-label": "Select all filtered State APOs" }}
                          sx={{ color: "#fff", "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#fff" } }}
                        />
                      </TableCell>
                      {["S. No.", "Scheme Name", "Proposal ID", "Office Name", "Approved State Outlay (Rs)", "PD Status", "Last Updated", "Action"].map((heading) => (
                        <TableCell
                          key={heading}
                          align={heading === "Action" || heading === "Approved State Outlay (Rs)" ? "center" : "left"}
                          sx={{
                            py: 1.5,
                            px: { xs: 0.5, sm: 1 },
                            borderBottom: "none",
                            color: "#fff",
                            fontSize: { xs: 9, sm: 10, md: 11 },
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: 0.2,
                            overflowWrap: "anywhere"
                          }}
                        >
                          {heading}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>Loading State APOs...</TableCell>
                      </TableRow>
                    ) : loadError ? (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#c62828" }}>
                          Error loading State APOs: {loadError}
                        </TableCell>
                      </TableRow>
                    ) : !selectedStateCode ? (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>
                          Select a state above to view its State APOs
                        </TableCell>
                      </TableRow>
                    ) : filteredStateApos.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>No State APOs found</TableCell>
                      </TableRow>
                    ) : (
                      filteredStateApos.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((stateApo) => {
                        const statusColors = getStatusColors(stateApo.status);

                        return (
                        <TableRow key={stateApo.selectionId} sx={{ borderBottom: "1px solid #e1e9e3" }}>
                          <TableCell padding="checkbox" align="center" sx={{ px: 0.5 }}>
                            <Checkbox
                              checked={selectedApoIds.includes(stateApo.selectionId)}
                              onChange={() => toggleApoSelection(stateApo.selectionId)}
                              inputProps={{ "aria-label": `Select State APO ${stateApo.proposalId}, row ${stateApo.sno}` }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 } }}>{stateApo.sno}</TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, fontWeight: 500, overflowWrap: "anywhere" }}>
                            {stateApo.schemeName}
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>
                            {stateApo.proposalId}
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>
                            {stateApo.officeName || "—"}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>
                            {stateApo.outlay}
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 } }}>
                            <Chip
                              label={stateApo.status}
                              size="small"
                              sx={{
                                maxWidth: "100%",
                                border: `1px solid ${statusColors.border}`,
                                borderRadius: 1,
                                bgcolor: statusColors.background,
                                color: statusColors.text,
                                fontSize: { xs: 9, sm: 10 },
                                fontWeight: 600
                              }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 9, sm: 11 }, color: "#46564e" }}>
                            {stateApo.lastUpdated}
                          </TableCell>
                          <TableCell align="center" sx={{ py: 2, px: { xs: 0.25, sm: 0.75 } }}>
                            <Button
                              size="small"
                              variant="outlined"
                              disabled={pdfLoading}
                              aria-label={`Review ${stateApo.proposalId}`}
                              startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                              onClick={() => handleReview(stateApo)}
                              sx={{
                                minWidth: { xs: 30, sm: 0 },
                                px: { xs: 0.5, sm: 1 },
                                py: 0.35,
                                borderRadius: 1,
                                borderColor: "#16813b",
                                color: "#08752c",
                                fontSize: { xs: 0, sm: 11 },
                                fontWeight: 700,
                                textTransform: "none",
                                whiteSpace: "nowrap",
                                "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 } },
                                "&:hover": { borderColor: "#0f6b30", bgcolor: "#f3fbf5" }
                              }}
                            >
                              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                                {pdfLoading ? "Opening..." : "Review"}
                              </Box>
                            </Button>
                          </TableCell>
                        </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <TablePagination
                rowsPerPageOptions={[5, 10, 25]}
                component="div"
                count={filteredStateApos.length}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={(event, newPage) => setPage(newPage)}
                onRowsPerPageChange={(event) => {
                  setRowsPerPage(parseInt(event.target.value, 10));
                  setPage(0);
                }}
                sx={{ mt: "auto", borderTop: "1px solid #edf1ed", "& .MuiTablePagination-selectLabel": { margin: 0 } }}
              />
            </Paper>

            <Paper
              component="form"
              elevation={0}
              onSubmit={handleSubmitDecision}
              sx={{
                p: 2.5,
                minHeight: { lg: 500 },
                display: "flex",
                flexDirection: "column",
                border: "1px solid #e1e9e3",
                borderRadius: 2,
                bgcolor: "#fff",
                boxShadow: "0 2px 8px rgba(31,56,44,0.06)"
              }}
            >
              <FormControl component="fieldset" sx={{ width: "100%" }}>
                <FormLabel sx={{ mb: 1.5, color: "#1d382b", fontSize: 14, fontWeight: 700 }}>
                  Review &amp; Decision by PD <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
                </FormLabel>
                <Typography sx={{ mb: 1, color: "#687789", fontSize: 11 }}>
                  {selectedCount} State APO(s) selected
                </Typography>
                {decisionError && <Alert severity="error" sx={{ mb: 2 }}>{decisionError}</Alert>}
                {decisionSuccess && <Alert severity="success" sx={{ mb: 2 }}>{decisionSuccess}</Alert>}
                <RadioGroup
                  value={decision}
                  onChange={(event) => {
                    setDecision(event.target.value);
                    if (event.target.value !== "approve") {
                      setUploadMom(null);
                      if (uploadMomInputRef.current) {
                        uploadMomInputRef.current.value = "";
                      }
                    }
                    setDecisionError("");
                    setDecisionSuccess("");
                  }}
                  sx={{ mb: 2 }}
                >
                  <FormControlLabel
                    value="approve"
                    control={<Radio size="small" sx={{ "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 600 }}>Approve and Forward to CAMPA</Typography>}
                    sx={{ ml: 0 }}
                  />
                  <FormControlLabel
                    value="return"
                    control={<Radio size="small" sx={{ "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 500 }}>Return to CWLW with Recommendation</Typography>}
                    sx={{ ml: 0 }}
                  />
                </RadioGroup>
              </FormControl>

              <Typography component="label" htmlFor="pd-state-apo-remarks" sx={{ mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
                Remarks / Recommendations <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              </Typography>
              <TextField
                id="pd-state-apo-remarks"
                fullWidth
                required
                multiline
                minRows={4}
                value={remarks}
                onChange={(event) => {
                  setRemarks(event.target.value.slice(0, 500));
                  setDecisionError("");
                  setDecisionSuccess("");
                }}
                placeholder="Enter remarks / recommendations (max 500 words)"
                slotProps={{
                  htmlInput: {
                    maxLength: 500,
                    "aria-label": "Remarks or recommendations",
                    "data-gramm": "false",
                    "data-gramm_editor": "false"
                  }
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 1, fontSize: 12 } }}
              />
              <Typography sx={{ mt: 0.5, mb: 2, color: "#687789", fontSize: 11, textAlign: "right" }}>
                {remarks.length} / 500
              </Typography>

              {decision === "approve" && (
                <Box sx={{ mb: 2 }}>
                  <Typography component="label" htmlFor="pd-state-apo-upload-mom" sx={{ display: "block", mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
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
                      id="pd-state-apo-upload-mom"
                      type="file"
                      name="uploadMom"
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
                        setDecisionSuccess("");
                      }}
                    />
                  </Button>
                  <Typography component="span" sx={{ ml: 1, color: "#687789", fontSize: 11 }}>
                    {uploadMom?.name || selectedStateApos.map((stateApo) => stateApo.fileName).filter(Boolean).join(", ") || "No file selected"}
                  </Typography>
                  {!uploadMom && selectedStateApos.filter((stateApo) => stateApo.pdfData && stateApo.fileName).map((stateApo) => (
                    <Button
                      key={stateApo.selectionId}
                      component="a"
                      href={`data:application/octet-stream;base64,${stateApo.pdfData}`}
                      download={stateApo.fileName}
                      size="small"
                      sx={{ ml: 1, fontSize: 11, textTransform: "none" }}
                    >
                      Download
                    </Button>
                  ))}
                </Box>
              )}

              <Box sx={{ mt: "auto", display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={decisionSubmitting || selectedCount === 0 || !remarks.trim()}
                  endIcon={<ArrowForwardIcon />}
                  sx={{ px: 2.5, bgcolor: "#064b2a", fontSize: 12, fontWeight: 700, textTransform: "none" }}
                >
                  {decisionSubmitting ? "Submitting..." : "Submit Decision"}
                </Button>
              </Box>
            </Paper>
          </Box>
        </Container>
      </Box>
    </Box>
  );
}

export default PdStateApoPage;
