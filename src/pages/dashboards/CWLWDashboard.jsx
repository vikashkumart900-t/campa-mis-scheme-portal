import { useEffect, useState } from "react";
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
  Checkbox,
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
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { openApoPdfPreview } from "../../api/proposalPdf";

const drawerWidth = 256;

function mapStateApoListing(responseData, index) {
  if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
    throw new Error("The State APO listing API returned unexpected data.");
  }

  const schemeId = String(responseData.schemeId ?? "").trim();
  const proposalId = String(responseData.proposalId ?? "").trim();
  const schemeName = String(responseData.schemeName ?? "").trim();
  const officeName = String(responseData.officeName ?? "").trim();
  const stateFund = Number(responseData.stateFund);
  const dfoOfficeId = Number(responseData.officeId ?? responseData.dfoOfficeId);
  const stateCode = responseData.stateCode;
  const cwlwStatus = String(responseData.cwlwStatus ?? responseData.status ?? "").trim().toUpperCase();
  const lastUpdatedAt = new Date(responseData.lastUpdatedAt);
  const numericSchemeId = Number(schemeId);

  if (
    !schemeId ||
    !Number.isSafeInteger(numericSchemeId) ||
    numericSchemeId <= 0 ||
    !proposalId ||
    !schemeName ||
    !officeName ||
    !Number.isFinite(stateFund) ||
    !Number.isSafeInteger(dfoOfficeId) ||
    dfoOfficeId <= 0 ||
    !(
      (typeof stateCode === "string" && stateCode.trim()) ||
      (typeof stateCode === "number" && Number.isFinite(stateCode))
    ) ||
    !responseData.lastUpdatedAt ||
    Number.isNaN(lastUpdatedAt.getTime())
  ) {
    throw new Error("The State APO listing API returned incomplete scheme or DFO office details.");
  }

  return {
    sno: index + 1,
    schemeId,
    proposalId,
    dfoOfficeId,
    selectionId: `${schemeId}:${dfoOfficeId}`,
    stateCode,
    schemeName,
    officeName,
    outlay: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(stateFund),
    apoStatus: cwlwStatus === "APPROVED" || cwlwStatus === "APPROVE_FORWARD_TO_PD"
      ? "Forwarded to PD"
      : cwlwStatus === "RETURNED" || cwlwStatus === "RETURN_TO_DFO"
        ? "Returned to DFO"
        : cwlwStatus === "PENDING"
          ? "Pending"
          : "None",
    lastUpdated: new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(lastUpdatedAt)
  };
}

function getApoStatusColors(status) {
  if (status === "Forwarded to PD") {
    return { border: "#9fd4a8", background: "#d8f3dc", text: "#08752c" };
  }
  if (status === "Returned to DFO") {
    return { border: "#efb0b0", background: "#ffe1e1", text: "#b71c1c" };
  }
  return { border: "#f1d99b", background: "#fff0c2", text: "#885600" };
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

function CWLWDashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [decision, setDecision] = useState("approve");
  const [remarks, setRemarks] = useState("");
  const [stateApos, setStateApos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [selectedStateApoIds, setSelectedStateApoIds] = useState([]);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [decisionSuccess, setDecisionSuccess] = useState("");
  const [listingRefreshKey, setListingRefreshKey] = useState(0);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const dashboardQuery = searchParams.toString();
  const schemeId = searchParams.get("schemeId");
  const dashboardUrl = dashboardQuery ? `/dashboard/state_hod?${dashboardQuery}` : "/dashboard/state_hod";
  const filteredStateApos = stateApos.filter((stateApo) =>
    `${stateApo.schemeName} ${stateApo.proposalId} ${stateApo.officeName}`.toLowerCase().includes(searchText.toLowerCase())
  );
  const filteredStateApoIds = filteredStateApos.map((stateApo) => stateApo.selectionId);
  const allFilteredStateAposSelected = filteredStateApoIds.length > 0
    && filteredStateApoIds.every((stateApoId) => selectedStateApoIds.includes(stateApoId));
  const someFilteredStateAposSelected = filteredStateApoIds.some(
    (stateApoId) => selectedStateApoIds.includes(stateApoId)
  );
  const selectedStateApos = stateApos.filter((stateApo) =>
    selectedStateApoIds.includes(stateApo.selectionId)
  );

  const toggleStateApoSelection = (stateApoId) => {
    setSelectedStateApoIds((currentIds) =>
      currentIds.includes(stateApoId)
        ? currentIds.filter((currentId) => currentId !== stateApoId)
        : [...currentIds, stateApoId]
    );
  };

  const toggleAllFilteredStateApos = () => {
    setSelectedStateApoIds((currentIds) => {
      if (allFilteredStateAposSelected) {
        return currentIds.filter((stateApoId) => !filteredStateApoIds.includes(stateApoId));
      }
      return [...new Set([...currentIds, ...filteredStateApoIds])];
    });
  };

  const handleReview = async (stateApo) => {
    setPdfLoading(true);
    setPdfError("");
    try {
      await openApoPdfPreview(stateApo.schemeId, stateApo.dfoOfficeId);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Unable to open the State APO PDF.");
    } finally {
      setPdfLoading(false);
    }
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

    const token = sessionStorage.getItem("campaJwt")?.trim();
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
      officeId: stateApo.dfoOfficeId,
      stateCode: stateApo.stateCode,
      cwlwDecision: decision === "approve" ? "APPROVE_FORWARD_TO_PD" : "RETURN_TO_DFO",
      cwlwRemarks: decisionRemarks,
      role
    }));

    setDecisionSubmitting(true);
    try {
      const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
      const formData = new FormData();
      formData.append("request", JSON.stringify(requestBody));

      const response = await fetch(apiUrls.cwlwDecision, {
        method: "POST",
        headers: { Authorization: authorization },
        body: formData
      });

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response));
      }

      setDecisionSuccess(`Decision submitted for ${selectedStateApos.length} State APO(s).`);
      setSelectedStateApoIds([]);
      setRemarks("");
      setListingRefreshKey((currentKey) => currentKey + 1);
    } catch (error) {
      console.error("Error submitting CWLW State APO decision:", error);
      setDecisionError(error instanceof Error ? error.message : "Failed to submit State APO decision.");
    } finally {
      setDecisionSubmitting(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const loadStateApoListing = async () => {
      setLoading(true);
      setLoadError("");
      setStateApos([]);

      if (!schemeId) {
        setLoadError("A scheme ID is required to load State APOs.");
        setLoading(false);
        return;
      }

      const token = sessionStorage.getItem("campaJwt")?.trim();
      if (!token || token.toLowerCase() === "authenticated") {
        setLoadError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.fetchCwlwDfoListing(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        const listingData = await response.json();
        const listingRecords = Array.isArray(listingData) ? listingData : [listingData];
        setStateApos(listingRecords.map(mapStateApoListing));
        setSelectedStateApoIds([]);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error loading State APO listing:", error);
          setLoadError(error instanceof Error ? error.message : "Failed to load State APOs.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadStateApoListing();
    return () => controller.abort();
  }, [listingRefreshKey, schemeId]);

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
          selected
          onClick={() => setMobileNavOpen(false)}
          sx={{ mb: 0.5, borderRadius: 1, color: "#fff", "&.Mui-selected": { bgcolor: "#286347" }, "&.Mui-selected:hover": { bgcolor: "#286347" } }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}><DashboardOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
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
                CHIEF WILDLIFE WARDEN
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                Dashboard
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 10, fontWeight: 700 }}>CWLW</Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userEmail || "CWLW account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 4 } }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "minmax(0, 1fr) 320px" },
              alignItems: "stretch",
              gap: 2.5
            }}
          >
            <Paper
              elevation={0}
              sx={{
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
                minHeight: { xl: 500 },
                overflow: "hidden",
                border: "1px solid #e1e9e3",
                borderRadius: 2,
                bgcolor: "#fff",
                boxShadow: "0 2px 8px rgba(31,56,44,0.06)"
              }}
            >
              <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2}>
                <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
                  State APOs ({filteredStateApos.length})
                </Typography>
                <TextField
                  placeholder="Search State APOs by scheme, proposal ID, or office..."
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
              </Stack>
              {pdfError && (
                <Alert severity="error" onClose={() => setPdfError("")} sx={{ mx: 2, mb: 2 }}>
                  {pdfError}
                </Alert>
              )}

              <TableContainer sx={{ flexGrow: 1, minWidth: 0 }}>
                <Table sx={{ width: "100%", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "5%" }} />
                    <col style={{ width: "4%" }} />
                    <col style={{ width: "19%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "11%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "15%" }} />
                  </colgroup>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#174b35" }}>
                      <TableCell padding="checkbox" align="center" sx={{ px: 0.5, borderBottom: "none" }}>
                        <Checkbox
                          checked={allFilteredStateAposSelected}
                          indeterminate={someFilteredStateAposSelected && !allFilteredStateAposSelected}
                          onChange={toggleAllFilteredStateApos}
                          disabled={loading || filteredStateApoIds.length === 0}
                          inputProps={{ "aria-label": "Select all filtered State APOs" }}
                          sx={{ color: "#fff", "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#fff" } }}
                        />
                      </TableCell>
                      {["S. No.", "Scheme Name", "Proposal ID", "Office Name", "Approved State Outlay (Rs)", "CWLW Status", "Last Updated", "Action"].map((heading) => (
                        <TableCell
                          key={heading}
                          align={heading === "Action" || heading === "Approved State Outlay (Rs)" ? "center" : "left"}
                          sx={{ py: 1.5, px: { xs: 0.5, sm: 1 }, borderBottom: "none", color: "#fff", fontSize: { xs: 9, sm: 10, md: 11 }, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.2, overflowWrap: "anywhere" }}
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
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#c62828" }}>Error loading State APOs: {loadError}</TableCell>
                      </TableRow>
                    ) : filteredStateApos.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>No State APOs found</TableCell>
                      </TableRow>
                    ) : (
                      filteredStateApos.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((stateApo) => {
                        const statusColors = getApoStatusColors(stateApo.apoStatus);

                        return (
                          <TableRow key={stateApo.selectionId} sx={{ borderBottom: "1px solid #e1e9e3" }}>
                          <TableCell padding="checkbox" align="center" sx={{ px: 0.5 }}>
                            <Checkbox
                              checked={selectedStateApoIds.includes(stateApo.selectionId)}
                              onChange={() => toggleStateApoSelection(stateApo.selectionId)}
                              inputProps={{ "aria-label": `Select State APO ${stateApo.proposalId}` }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, overflowWrap: "anywhere" }}>{stateApo.sno}</TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, fontWeight: 500, overflowWrap: "anywhere" }}>{stateApo.schemeName}</TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>{stateApo.proposalId}</TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>{stateApo.officeName}</TableCell>
                          <TableCell align="center" sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 10, sm: 12 }, color: "#46564e", overflowWrap: "anywhere" }}>{stateApo.outlay}</TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, overflowWrap: "anywhere" }}>
                            <Chip
                              label={stateApo.apoStatus}
                              size="small"
                              sx={{ maxWidth: "100%", height: "auto", border: `1px solid ${statusColors.border}`, borderRadius: 1, bgcolor: statusColors.background, color: statusColors.text, fontSize: { xs: 9, sm: 10 }, fontWeight: 600, "& .MuiChip-label": { display: "block", whiteSpace: "normal", px: 0.75, py: 0.5, textAlign: "center" } }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 2, px: { xs: 0.5, sm: 1 }, fontSize: { xs: 9, sm: 11 }, color: "#46564e", overflowWrap: "anywhere" }}>{stateApo.lastUpdated}</TableCell>
                          <TableCell align="center" sx={{ py: 2, px: { xs: 0.25, sm: 0.75 } }}>
                            <Button
                              size="small"
                              variant="outlined"
                              disabled={pdfLoading}
                              onClick={() => handleReview(stateApo)}
                              startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                              sx={{ minWidth: 0, px: 1, py: 0.35, borderRadius: 1, borderColor: "#16813b", color: "#08752c", fontSize: 11, fontWeight: 700, textTransform: "none", "&:hover": { borderColor: "#0f6b30", bgcolor: "#f3fbf5" } }}
                            >
                              {pdfLoading ? "Opening..." : "Review"}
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
                  Review &amp; Decision by CWLW <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
                </FormLabel>
                <Typography sx={{ mb: 1, color: "#687789", fontSize: 11 }}>
                  {selectedStateApos.length} State APO(s) selected
                </Typography>
                {decisionError && <Alert severity="error" sx={{ mb: 2 }}>{decisionError}</Alert>}
                {decisionSuccess && <Alert severity="success" sx={{ mb: 2 }}>{decisionSuccess}</Alert>}
                <RadioGroup
                  value={decision}
                  onChange={(event) => {
                    setDecision(event.target.value);
                    setDecisionError("");
                    setDecisionSuccess("");
                  }}
                  sx={{ mb: 2 }}
                >
                  <FormControlLabel
                    value="approve"
                    control={<Radio size="small" sx={{ "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 600 }}>Approve and Forward to PD</Typography>}
                    sx={{ ml: 0 }}
                  />
                  <FormControlLabel
                    value="return"
                    control={<Radio size="small" sx={{ "&.Mui-checked": { color: "#16813b" } }} />}
                    label={<Typography sx={{ fontSize: 12, fontWeight: 500 }}>Return to DFO with Recommendation</Typography>}
                    sx={{ ml: 0 }}
                  />
                </RadioGroup>
              </FormControl>

              <Typography component="label" htmlFor="cwlw-decision-remarks" sx={{ mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
                Remarks / Recommendations <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              </Typography>
              <TextField
                id="cwlw-decision-remarks"
                fullWidth
                required
                multiline
                minRows={4}
                spellCheck={false}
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
                    "data-enable-grammarly": "false",
                    "data-gramm": "false",
                    "data-gramm_editor": "false"
                  }
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: 1, fontSize: 12 } }}
              />
              <Typography sx={{ mt: 0.5, mb: 2, color: "#687789", fontSize: 11, textAlign: "right" }}>
                {remarks.length} / 500
              </Typography>

              <Box sx={{ mt: "auto", display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={decisionSubmitting || selectedStateApos.length === 0}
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

export default CWLWDashboard;
