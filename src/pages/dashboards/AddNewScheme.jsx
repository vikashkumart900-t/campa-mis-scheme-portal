import { useEffect, useState } from "react";
import { Alert, Box, Button, MenuItem, Paper, TextField } from "@mui/material";
import { apiUrls } from "../../api/urls";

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
      sx={{
        p: { xs: 2, md: 3 },
        border: "1px solid #e1e9e3",
        borderRadius: 2,
        "& .MuiFormLabel-asterisk": { color: "error.main" }
      }}
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
      {!loading && !error && mappings.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>No divisions or organizations are available.</Alert>
      )}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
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
      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
        <Button
          type="submit"
          variant="contained"
          disabled={submitting}
          sx={{ bgcolor: "#064b2a", "&:hover": { bgcolor: "#174b35" } }}
        >
          {submitting ? "Submitting..." : "Submit"}
        </Button>
      </Box>
    </Paper>
  );
}

export default AddNewScheme;
