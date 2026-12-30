import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { apiUrls } from "../../api/urls";
import { openApoPdfPreview } from "../../api/proposalPdf";

const tableHeadCellSx = {
  py: 1.75,
  px: 1.5,
  color: "#fff",
  fontSize: 12,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: 0.5
};
const tableBodyCellSx = {
  py: 1.75,
  px: 1.5,
  fontSize: 13,
  color: "#46564e"
};

function mapStateApoSummary(responseData) {
  if (!responseData || typeof responseData !== "object" || Array.isArray(responseData)) {
    throw new Error("The state APO summary API returned unexpected data.");
  }

  const schemeId = String(responseData.schemeId ?? "").trim();
  const proposalId = String(responseData.proposalId ?? "").trim();
  const schemeName = String(responseData.schemeName ?? "").trim();
  const stateFund = Number(responseData.stateFund);
  const lastUpdatedAt = new Date(responseData.lastUpdatedAt);

  if (
    !schemeId ||
    !proposalId ||
    !schemeName ||
    !Number.isFinite(stateFund) ||
    !responseData.lastUpdatedAt ||
    Number.isNaN(lastUpdatedAt.getTime())
  ) {
    throw new Error("The state APO summary API returned incomplete scheme details.");
  }

  return {
    schemeId,
    proposalId,
    schemeName,
    approvedStateOutlay: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(stateFund),
    apoStatus: responseData.status === "Success" ? "Forwarded to CWLW" : "Pending",
    lastUpdated: new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(lastUpdatedAt)
  };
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

function DfoApoListingPage({ schemeId, officeId }) {
  const [schemes, setSchemes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const handleReview = async (selectedSchemeId) => {
    setPdfLoading(true);
    setPdfError("");
    try {
      await openApoPdfPreview(selectedSchemeId, officeId);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Unable to open the State APO PDF.");
    } finally {
      setPdfLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const loadSchemeSummary = async () => {
      setLoadError("");
      setIsLoading(true);
      setSchemes([]);

      if (!schemeId) {
        setLoadError("A scheme ID is required to load scheme details.");
        setIsLoading(false);
        return;
      }

      const token = sessionStorage.getItem("campaJwt")?.trim();
      if (!token || token.toLowerCase() === "authenticated") {
        setLoadError("Your session has expired. Please sign in again.");
        setIsLoading(false);
        return;
      }

      try {
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.fetchStateApoSummary(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        setSchemes([mapStateApoSummary(await response.json())]);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error loading state APO summary:", error);
          setLoadError(error instanceof Error ? error.message : "Failed to load scheme summary.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadSchemeSummary();
    return () => controller.abort();
  }, [schemeId]);

  return (
    <Paper
      elevation={0}
      sx={{
        overflow: "hidden",
        border: "1px solid #e1e9e3",
        borderRadius: 2,
        bgcolor: "#fff"
      }}
    >
      <Box sx={{ px: 2, py: 1.5, borderBottom: "1px solid #e1e9e3" }}>
        <Typography component="h2" sx={{ color: "#174b35", fontSize: 16, fontWeight: 700, lineHeight: 1.4 }}>
          My Assigned Schemes
        </Typography>
      </Box>

      {pdfError && (
        <Alert severity="error" onClose={() => setPdfError("")} sx={{ mx: 2, mt: 2 }}>
          {pdfError}
        </Alert>
      )}

      <TableContainer sx={{ overflowX: "auto" }}>
        <Table aria-label="My assigned schemes" sx={{ minWidth: 1080, tableLayout: "fixed" }}>
          <TableHead>
            <TableRow sx={{ bgcolor: "#174b35", borderBottom: "2px solid #e1e9e3" }}>
              <TableCell sx={{ ...tableHeadCellSx, width: 64 }}>
                S. No.
              </TableCell>
              <TableCell sx={{ ...tableHeadCellSx, width: 130 }}>
                Proposal ID
              </TableCell>
              <TableCell sx={tableHeadCellSx}>
                Scheme
              </TableCell>
              <TableCell align="center" sx={{ ...tableHeadCellSx, width: 155 }}>
                Approved State Outlay (Rs)
              </TableCell>
              <TableCell align="center" sx={{ ...tableHeadCellSx, width: 165 }}>
                DFO APO Status
              </TableCell>
              <TableCell align="center" sx={{ ...tableHeadCellSx, width: 140 }}>
                Last Updated
              </TableCell>
              <TableCell align="center" sx={{ ...tableHeadCellSx, width: 150 }}>
                Action
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 3, color: "#6a8176" }}>
                  Loading assigned scheme...
                </TableCell>
              </TableRow>
            ) : loadError ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 3, color: "#c62828" }}>
                  Error loading assigned scheme: {loadError}
                </TableCell>
              </TableRow>
            ) : schemes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 3, color: "#6a8176" }}>
                  No assigned schemes found.
                </TableCell>
              </TableRow>
            ) : (
              schemes.map((scheme, index) => {
                const isForwarded = scheme.apoStatus === "Forwarded to CWLW";
                const statusColors = isForwarded
                  ? { border: "#c5d8f3", background: "#e4efff", text: "#184a91" }
                  : { border: "#f1d99b", background: "#fff0c2", text: "#885600" };

                return (
                  <TableRow
                    key={scheme.schemeId}
                    sx={{ borderBottom: "1px solid #e1e9e3", "&:hover": { bgcolor: "#f9faf9" } }}
                  >
                    <TableCell sx={{ ...tableBodyCellSx, color: "#23332d", fontWeight: 500 }}>
                      {index + 1}
                    </TableCell>
                    <TableCell sx={{ ...tableBodyCellSx, whiteSpace: "nowrap" }}>
                      {scheme.proposalId}
                    </TableCell>
                    <TableCell sx={{ ...tableBodyCellSx, color: "#23332d", fontWeight: 500 }}>
                      {scheme.schemeName}
                    </TableCell>
                    <TableCell align="center" sx={{ ...tableBodyCellSx, whiteSpace: "nowrap" }}>
                      {scheme.approvedStateOutlay}
                    </TableCell>
                    <TableCell align="center" sx={{ py: 1.75, px: 1.5 }}>
                      <Button
                        disabled
                        variant="outlined"
                        sx={{
                          minWidth: 0,
                          px: 1.25,
                          py: 0.5,
                          borderRadius: 1,
                          borderColor: statusColors.border,
                          bgcolor: statusColors.background,
                          color: statusColors.text,
                          fontSize: 11,
                          fontWeight: 700,
                          textTransform: "none",
                          whiteSpace: "nowrap",
                          "&.Mui-disabled": {
                            borderColor: statusColors.border,
                            bgcolor: statusColors.background,
                            color: statusColors.text,
                            opacity: 1
                          }
                        }}
                      >
                        {scheme.apoStatus}
                      </Button>
                    </TableCell>
                    <TableCell align="center" sx={{ ...tableBodyCellSx, whiteSpace: "nowrap" }}>
                      {scheme.lastUpdated}
                    </TableCell>
                    <TableCell align="center" sx={{ py: 1.75, px: 1.5 }}>
                      <Button
                        onClick={() => handleReview(scheme.schemeId)}
                        disabled={pdfLoading}
                        variant="outlined"
                        startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                        sx={{
                          minWidth: 0,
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
    </Paper>
  );
}

export default DfoApoListingPage;
