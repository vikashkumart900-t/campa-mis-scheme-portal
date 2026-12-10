import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  FormLabel,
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
  Typography
} from "@mui/material";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { openApoPdfPreview } from "../../api/proposalPdf";

const allStatesValue = "__ALL_STATES__";

function mapStateApoListing(responseData, index) {
  if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
    throw new Error("The State APO listing API returned unexpected data.");
  }

  const schemeId = Number(responseData.schemeId);
  const proposalId = String(responseData.proposalId ?? "").trim();
  const schemeName = String(responseData.schemeName ?? "").trim();
  const officeName = String(responseData.officeName ?? "").trim();
  const stateFund = Number(responseData.stateFund);
  const officeId = Number(responseData.officeId ?? responseData.dfoOfficeId);
  const stateCode = responseData.stateCode ?? responseData.state_code ?? responseData.statecode;
  const status = String(
    responseData.campaStatus ?? responseData.pdStatus ?? responseData.cwlwStatus ?? responseData.status ?? ""
  ).trim();
  const lastUpdatedAt = new Date(responseData.lastUpdatedAt);

  if (
    !Number.isSafeInteger(schemeId) ||
    schemeId <= 0 ||
    !proposalId ||
    !schemeName ||
    !officeName ||
    !Number.isSafeInteger(officeId) ||
    officeId <= 0 ||
    !(
      (typeof stateCode === "string" && stateCode.trim()) ||
      (typeof stateCode === "number" && Number.isFinite(stateCode))
    ) ||
    responseData.stateFund === null ||
    responseData.stateFund === undefined ||
    String(responseData.stateFund).trim() === "" ||
    !Number.isFinite(stateFund)
  ) {
    throw new Error("The State APO listing API returned incomplete scheme details.");
  }

  const statusLabels = {
    APPROVE_FORWARD_TO_CAMPA: "Forwarded to CAMPA",
    RETURN_TO_CWLW: "Returned to CWLW",
    APPROVED: "Approved",
    RETURN_TO_PD: "Returned to PD",
    PENDING: "Pending"
  };

  return {
    sno: index + 1,
    schemeId,
    proposalId,
    officeId,
    selectionId: `${schemeId}:${officeId}`,
    stateCode,
    schemeName,
    officeName,
    outlay: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(stateFund),
    status: statusLabels[status] || status.replaceAll("_", " ") || "Pending",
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

function CampaStateApoPage() {
  const [searchParams] = useSearchParams();
  const schemeId = searchParams.get("schemeId");
  const token = sessionStorage.getItem("campaJwt")?.trim() || "";
  const [stateApos, setStateApos] = useState([]);
  const [selectedStateCode, setSelectedStateCode] = useState("");
  const [nominatedStates, setNominatedStates] = useState([]);
  const [stateOptionsLoading, setStateOptionsLoading] = useState(true);
  const [stateOptionsError, setStateOptionsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [decisionSuccess, setDecisionSuccess] = useState("");
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedStateApoIds, setSelectedStateApoIds] = useState([]);
  const [decision, setDecision] = useState("approve");
  const [remarks, setRemarks] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [listingRefreshKey, setListingRefreshKey] = useState(0);
  const selectedStateName = nominatedStates.find((state) => state.code === selectedStateCode)?.name;
  const allStatesSelected = selectedStateCode === allStatesValue;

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

  useEffect(() => {
    const controller = new AbortController();

    const loadStateApos = async () => {
      setLoading(true);
      setLoadError("");
      setStateApos([]);
      setSelectedStateApoIds([]);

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
          console.error("Error loading National CAMPA State APO listing:", error);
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

  const filteredStateApos = stateApos.filter((stateApo) =>
    selectedStateCode
    && (
      allStatesSelected
      || normalizeStateCode(stateApo.stateCode) === normalizeStateCode(selectedStateCode)
    )
    && `${stateApo.schemeName} ${stateApo.proposalId} ${stateApo.officeName}`.toLowerCase().includes(searchText.toLowerCase())
  );
  const visibleStateApos = filteredStateApos.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const filteredStateApoIds = filteredStateApos.map((stateApo) => stateApo.selectionId);
  const selectedCount = selectedStateApoIds.filter((selectionId) =>
    stateApos.some((stateApo) => stateApo.selectionId === selectionId)
  ).length;
  const selectedStateApos = stateApos.filter((stateApo) =>
    selectedStateApoIds.includes(stateApo.selectionId)
  );
  const allFilteredSelected = filteredStateApoIds.length > 0
    && filteredStateApoIds.every((selectionId) => selectedStateApoIds.includes(selectionId));
  const someFilteredSelected = filteredStateApoIds.some((selectionId) =>
    selectedStateApoIds.includes(selectionId)
  );

  const handleStateChange = (event) => {
    setSelectedStateCode(event.target.value);
    setSearchText("");
    setPage(0);
    setSelectedStateApoIds([]);
    setDecisionError("");
    setDecisionSuccess("");
  };

  const toggleStateApo = (selectionId) => {
    setDecisionError("");
    setDecisionSuccess("");
    setSelectedStateApoIds((currentIds) =>
      currentIds.includes(selectionId)
        ? currentIds.filter((currentId) => currentId !== selectionId)
        : [...currentIds, selectionId]
    );
  };

  const toggleAllFilteredStateApos = () => {
    setDecisionError("");
    setDecisionSuccess("");
    setSelectedStateApoIds((currentIds) => {
      if (allFilteredSelected) {
        return currentIds.filter((selectionId) => !filteredStateApoIds.includes(selectionId));
      }
      return [...new Set([...currentIds, ...filteredStateApoIds])];
    });
  };

  const handleSubmit = async (event) => {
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
      setDecisionError(`${incompleteApo.proposalId} is missing a valid scheme ID or state code.`);
      return;
    }

    if (!token || token.toLowerCase() === "authenticated") {
      setDecisionError("Your session has expired. Please sign in again.");
      return;
    }

    const role = sessionStorage.getItem("campaUserRole")?.trim() || "NATIONAL_CAMPA";

    const requestBody = selectedStateApos.map((stateApo) => ({
      schemeId: Number(stateApo.schemeId),
      stateCode: stateApo.stateCode,
      campaDecision: decision === "approve" ? "APPROVED" : "RETURN_TO_PD",
      campaRemarks: decisionRemarks,
      role
    }));

    setDecisionSubmitting(true);
    try {
      const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
      const response = await fetch(apiUrls.cwlwDecision, {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response));
      }

      setDecisionSuccess(`Decision submitted for ${selectedStateApos.length} State APO(s).`);
      setSelectedStateApoIds([]);
      setRemarks("");
      setListingRefreshKey((currentKey) => currentKey + 1);
    } catch (error) {
      console.error("Error submitting National CAMPA State APO decision:", error);
      setDecisionError(error instanceof Error ? error.message : "Failed to submit State APO decision.");
    } finally {
      setDecisionSubmitting(false);
    }
  };

  return (
    <Box sx={{ width: "100%" }}>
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
          gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "minmax(0, 1fr) 320px" },
          alignItems: "stretch",
          gap: 2.5
        }}
      >
        <Paper
          elevation={0}
          sx={{
            display: "flex",
            minWidth: 0,
            minHeight: { xl: 500 },
            flexDirection: "column",
            overflow: "hidden",
            border: "1px solid #e1e9e3",
            borderRadius: 2,
            bgcolor: "#fff",
            boxShadow: "0 2px 8px rgba(31,56,44,0.06)"
          }}
        >
          <Stack sx={{ p: { xs: 2, md: 3 } }} spacing={2}>
            <Stack direction="row" spacing={1} alignItems="center">
              <AccountBalanceOutlinedIcon sx={{ color: "#174b35" }} />
              <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, color: "#23332d" }}>
                {allStatesSelected
                  ? `State APOs for All States (${filteredStateApos.length})`
                  : selectedStateName
                    ? `State APOs for ${selectedStateName} (${filteredStateApos.length})`
                    : "Select a state to view State APOs"}
              </Typography>
            </Stack>
            <TextField
              fullWidth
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
            <Table sx={{ width: "100%", tableLayout: "fixed" }} aria-label="State APOs">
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
                      checked={allFilteredSelected}
                      indeterminate={someFilteredSelected && !allFilteredSelected}
                      onChange={toggleAllFilteredStateApos}
                      disabled={filteredStateApoIds.length === 0}
                      inputProps={{ "aria-label": "Select all filtered State APOs" }}
                      sx={{ color: "#fff", "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "#fff" } }}
                    />
                  </TableCell>
                  {["S. No.", "Scheme Name", "Proposal ID", "Office Name", "Approved State Outlay (Rs)", "CAMPA Status", "Last Updated", "Action"].map((heading) => (
                    <TableCell
                      key={heading}
                      align={heading === "Action" || heading === "Approved State Outlay (Rs)" ? "center" : "left"}
                      sx={{
                        py: 1.5,
                        px: { xs: 0.5, sm: 1 },
                        borderBottom: "none",
                        color: "#fff",
                        fontSize: 11,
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
                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>
                      Loading State APOs...
                    </TableCell>
                  </TableRow>
                ) : loadError ? (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ py: 2 }}>
                      <Alert severity="error">{loadError}</Alert>
                    </TableCell>
                  </TableRow>
                ) : !selectedStateCode ? (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>
                      Select a state above to view its State APOs
                    </TableCell>
                  </TableRow>
                ) : visibleStateApos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: "#6a8176" }}>
                      No State APOs found
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleStateApos.map((stateApo, index) => {
                    const statusColors = getStatusColors(stateApo.status);

                    return (
                    <TableRow key={stateApo.selectionId} sx={{ borderBottom: "1px solid #e1e9e3" }}>
                      <TableCell padding="checkbox" align="center" sx={{ px: 0.5 }}>
                        <Checkbox
                          checked={selectedStateApoIds.includes(stateApo.selectionId)}
                          onChange={() => toggleStateApo(stateApo.selectionId)}
                          inputProps={{ "aria-label": `Select State APO ${stateApo.proposalId}` }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1, fontSize: 12 }}>
                        {stateApo.sno ?? page * rowsPerPage + index + 1}
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1, fontSize: 12, fontWeight: 500, overflowWrap: "anywhere" }}>
                        {stateApo.schemeName}
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1, fontSize: 12, color: "#46564e", overflowWrap: "anywhere" }}>
                        {stateApo.proposalId}
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1, fontSize: 12, color: "#46564e", overflowWrap: "anywhere" }}>
                        {stateApo.officeName}
                      </TableCell>
                      <TableCell align="center" sx={{ py: 2, px: 1, fontSize: 12, color: "#46564e", overflowWrap: "anywhere" }}>
                        {stateApo.outlay}
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1 }}>
                        <Chip
                          label={stateApo.status}
                          size="small"
                          sx={{
                            maxWidth: "100%",
                            border: `1px solid ${statusColors.border}`,
                            borderRadius: 1,
                            bgcolor: statusColors.background,
                            color: statusColors.text,
                            fontSize: 10,
                            fontWeight: 600
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ py: 2, px: 1, fontSize: 11, color: "#46564e" }}>
                        {stateApo.lastUpdated}
                      </TableCell>
                      <TableCell align="center" sx={{ py: 2, px: 0.75 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={pdfLoading}
                          aria-label={`Review ${stateApo.proposalId}`}
                          startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                          onClick={() => handleReview(stateApo)}
                          sx={{
                            px: 1,
                            py: 0.35,
                            borderRadius: 1,
                            borderColor: "#16813b",
                            color: "#08752c",
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: "none",
                            whiteSpace: "nowrap",
                            "&:hover": { borderColor: "#0f6b30", bgcolor: "#f3fbf5" }
                          }}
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
          onSubmit={handleSubmit}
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
              Review &amp; Decision by CAMPA <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
            </FormLabel>
            <Typography sx={{ mb: 1, color: "#687789", fontSize: 11 }}>
              {selectedCount} State APO(s) selected
            </Typography>
            {decisionError && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{decisionError}</Alert>}
            {decisionSuccess && <Alert severity="success" role="status" sx={{ mb: 2 }}>{decisionSuccess}</Alert>}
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
                label={<Typography sx={{ fontSize: 12, fontWeight: 600 }}>Approved</Typography>}
                sx={{ ml: 0 }}
              />
              <FormControlLabel
                value="return"
                control={<Radio size="small" sx={{ "&.Mui-checked": { color: "#16813b" } }} />}
                label={<Typography sx={{ fontSize: 12, fontWeight: 500 }}>Return to PD with Recommendation</Typography>}
                sx={{ ml: 0 }}
              />
            </RadioGroup>
          </FormControl>

          <Typography component="label" htmlFor="campa-state-apo-remarks" sx={{ mb: 0.75, color: "#23332d", fontSize: 12, fontWeight: 700 }}>
            Remarks / Recommendations <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
          </Typography>
          <TextField
            id="campa-state-apo-remarks"
            data-gramm="false"
            data-gramm_editor="false"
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

          <Box sx={{ mt: "auto", display: "flex", justifyContent: "flex-end" }}>
            <Button
              type="submit"
              variant="contained"
              disabled={decisionSubmitting || selectedCount === 0 || !remarks.trim()}
              endIcon={<ArrowForwardIcon />}
              sx={{
                px: 2.5,
                bgcolor: "#064b2a",
                fontSize: 12,
                fontWeight: 700,
                textTransform: "none",
                "&.Mui-disabled": { bgcolor: "#064b2a", color: "#fff", opacity: 0.45 }
              }}
            >
              {decisionSubmitting ? "Submitting..." : "Submit Decision"}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}

export default CampaStateApoPage;
