import { useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { apiUrls } from "../../api/urls";

const panelSx = {
  border: "1px solid #e1e9e3",
  borderRadius: 2,
  bgcolor: "#fff",
  boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
};

function AddNewScheme() {
  const [mappings, setMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [schemeName, setSchemeName] = useState("");
  const [schemeType, setSchemeType] = useState("");
  const [divisionId, setDivisionId] = useState("");
  const [organizationId, setOrganizationId] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    fetch(apiUrls.programDivisionOrganizations, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        if (!Array.isArray(data) || data.some((item) =>
          !item ||
          item.programDivisionId == null ||
          typeof item.divisionName !== "string" ||
          item.organizationId == null ||
          typeof item.organizationName !== "string"
        )) {
          throw new Error("The programme division and organization API returned unexpected data.");
        }
        setMappings(data);
      })
      .catch((fetchError) => {
        if (fetchError.name !== "AbortError") {
          setError(`Unable to load divisions and organizations: ${fetchError.message}`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const divisions = Array.from(new Map(
    mappings.map((item) => [String(item.programDivisionId), item])
  ).values()).sort((first, second) => first.divisionName.localeCompare(second.divisionName));
  const organizations = Array.from(new Map(
    mappings
      .filter((item) => String(item.programDivisionId) === divisionId)
      .map((item) => [String(item.organizationId), item])
  ).values()).sort((first, second) => first.organizationName.localeCompare(second.organizationName));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError("");
    setSuccess("");

    const numericDivisionId = Number(divisionId);
    const numericOrganizationId = Number(organizationId);
    if (!schemeName.trim() || !schemeType) {
      setSubmitError("Enter a scheme name and select a scheme type.");
      return;
    }
    if ((divisionId && (!Number.isSafeInteger(numericDivisionId) || numericDivisionId <= 0)) ||
      (organizationId && (!Number.isSafeInteger(numericOrganizationId) || numericOrganizationId <= 0))) {
      setSubmitError("Select a valid division and organization.");
      return;
    }

    const token = sessionStorage.getItem("campaJwt")?.trim();
    if (!token) {
      setSubmitError("Your session has expired. Please sign in again.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(apiUrls.createScheme, {
        method: "POST",
        headers: {
          Authorization: /^Bearer\s/i.test(token) ? token : `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          schemeName: schemeName.trim(),
          ...(divisionId && { programDivisionId: numericDivisionId }),
          ...(organizationId && { organizationId: numericOrganizationId }),
          schemeType
        })
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Request failed with status ${response.status}`);
      }

      setSchemeName("");
      setSchemeType("");
      setDivisionId("");
      setOrganizationId("");
      setSuccess("Scheme created successfully.");
    } catch (submitFailure) {
      setSubmitError(`Unable to create scheme: ${submitFailure.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      elevation={0}
      sx={{ ...panelSx, overflow: "hidden", "& .MuiFormLabel-asterisk": { color: "error.main" } }}
    >
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 2,
          display: "flex",
          alignItems: "center",
          gap: 1.75,
          borderBottom: "1px solid #e8eee9"
        }}
      >
        <Avatar
          variant="rounded"
          sx={{ width: 48, height: 48, bgcolor: "#e8f5ec", color: "#16813b", borderRadius: 2 }}
        >
          <AddBusinessOutlinedIcon />
        </Avatar>
        <Box>
          <Typography sx={{ color: "#6a8176", fontSize: 10, fontWeight: 700, letterSpacing: 1.1 }}>
            SCHEME SETUP
          </Typography>
          <Typography component="h2" sx={{ mt: 0.25, color: "#23332d", fontSize: 19, fontWeight: 700 }}>
            Create a new scheme
          </Typography>
          <Typography sx={{ mt: 0.25, color: "#6a8176", fontSize: 13 }}>
            Enter the scheme details and assign its division and organization.
          </Typography>
        </Box>
      </Box>

      <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2}>
          {error && <Alert severity="error" role="alert">{error}</Alert>}
          {submitError && <Alert severity="error" role="alert">{submitError}</Alert>}
          {success && <Alert severity="success" role="status">{success}</Alert>}
          {!loading && !error && mappings.length === 0 && (
            <Alert severity="info">No divisions or organizations are available.</Alert>
          )}

          <Box>
            <Typography sx={{ color: "#23332d", fontSize: 14, fontWeight: 700 }}>
              Scheme details
            </Typography>
            <Typography sx={{ mt: 0.25, color: "#6a8176", fontSize: 12 }}>
              Fields marked with an asterisk are required.
            </Typography>
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
            <TextField
              required
              disabled={submitting}
              fullWidth
              size="small"
              label="Scheme Name"
              name="schemeName"
              value={schemeName}
              onChange={(event) => setSchemeName(event.target.value)}
            />
            <TextField
              select
              required
              disabled={submitting}
              fullWidth
              size="small"
              label="Scheme Type"
              name="schemeType"
              value={schemeType}
              onChange={(event) => setSchemeType(event.target.value)}
            >
              <MenuItem value="" disabled>Select scheme type</MenuItem>
              <MenuItem value="state">State</MenuItem>
              <MenuItem value="central">Central</MenuItem>
              <MenuItem value="central-state">Central-State</MenuItem>
            </TextField>
            <TextField
              select
              disabled={submitting || loading || Boolean(error) || divisions.length === 0}
              fullWidth
              size="small"
              label="Division Name"
              name="divisionName"
              value={divisionId}
              onChange={(event) => {
                setDivisionId(event.target.value);
                setOrganizationId("");
              }}
              helperText={loading ? "Loading divisions..." : ""}
            >
              <MenuItem value="">None</MenuItem>
              {divisions.map((division) => (
                <MenuItem key={division.programDivisionId} value={String(division.programDivisionId)}>
                  {division.divisionName}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              disabled={submitting || !divisionId || loading || Boolean(error) || organizations.length === 0}
              fullWidth
              size="small"
              label="Organization Name"
              name="organizationName"
              value={organizationId}
              onChange={(event) => setOrganizationId(event.target.value)}
              helperText={!divisionId && !loading && !error ? "Select a division first." : ""}
            >
              <MenuItem value="">None</MenuItem>
              {organizations.map((organization) => (
                <MenuItem key={organization.organizationId} value={String(organization.organizationId)}>
                  {organization.organizationName}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box sx={{ display: "flex", justifyContent: "flex-end", pt: 1.5, borderTop: "1px solid #e8eee9" }}>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting}
              startIcon={<SaveOutlinedIcon />}
              sx={{
                minHeight: 40,
                px: 2.25,
                bgcolor: "#16813b",
                fontWeight: 700,
                textTransform: "none",
                "&:hover": { bgcolor: "#0f6b30" }
              }}
            >
              {submitting ? "Creating..." : "Create Scheme"}
            </Button>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}

export default AddNewScheme;
