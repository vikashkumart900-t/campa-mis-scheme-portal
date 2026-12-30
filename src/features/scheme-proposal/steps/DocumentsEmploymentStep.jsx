import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { Info, Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { apiUrls } from "../../../api/urls";
import { getFinancialYears } from "../utils/financialYears";

const sectionSx = {
  mb: 1.5,
  p: { xs: 2, md: 2.5 },
  border: "1px solid #e0e4ea",
  borderRadius: 2,
  bgcolor: "#f9fafb"
};
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#fff", fontSize: 12 },
  "& .MuiInputBase-input": { py: 0.75, px: 1.25, fontSize: 12 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#dce2e8" }
};
const menuItemSx = { fontSize: 12 };
const fieldLabelSx = {
  display: "block",
  mb: 0.75,
  color: "#344457",
  fontSize: 10,
  fontWeight: 700,
  textTransform: "uppercase"
};
const sectionTitleSx = {
  mb: 1.5,
  color: "#132e4c",
  fontSize: 14,
  fontWeight: 700
};
const subSectionTitleSx = {
  display: "flex",
  alignItems: "center",
  gap: 0.5,
  color: "#132e4c",
  fontSize: 10,
  fontWeight: 700,
  textTransform: "uppercase"
};
const tableHeaderSx = {
  px: 1,
  py: 1.25,
  bgcolor: "#07351f",
  color: "#fff",
  borderRight: "1px solid #ffffff30",
  fontSize: 9,
  fontWeight: 700,
  lineHeight: 1.25,
  textTransform: "uppercase"
};
const tableCellSx = {
  px: 0.75,
  py: 0.75,
  borderRight: "1px solid #e0e4ea",
  verticalAlign: "middle"
};
const emptyKmlFile = () => ({ description: "", file: null });
const emptyImageGalleryRow = () => ({ description: "", files: null });
const emptyTargetAudienceRow = () => ({
  audience: "",
  trainingType: "",
  number: "",
  rate: "",
  estimatedCost: "",
  remarks: ""
});

const getRecordId = (id) => {
  if (id == null) return undefined;
  if (!Number.isSafeInteger(id)) throw new Error("Invalid target audience ID.");
  return id;
};

const toNumberOrNull = (value) => {
  if (value == null || String(value).trim() === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new Error("Invalid target audience amount.");
  return number;
};

const restoreTargetAudienceRows = (rows) => rows.length
  ? rows.map((row) => ({
    recordId: getRecordId(row.id),
    audience: row.targetAudience ?? "",
    trainingType: row.typeOfTraining ?? "",
    number: row.numberOfAudience ?? "",
    rate: row.ratePerPerson ?? "",
    estimatedCost: row.estimatedCost ?? "",
    remarks: row.remarks ?? ""
  }))
  : [emptyTargetAudienceRow()];

const serializeTargetAudienceRows = (rows) => rows
  .filter((row) => row.recordId != null || [row.audience, row.trainingType, row.number, row.rate, row.estimatedCost, row.remarks]
    .some((value) => value != null && String(value).trim() !== ""))
  .map((row) => {
    const id = getRecordId(row.recordId);
    return {
      ...(id == null ? {} : { id }),
      targetAudience: (row.audience || "").trim(),
      typeOfTraining: (row.trainingType || "").trim(),
      numberOfAudience: toNumberOrNull(row.number),
      ratePerPerson: toNumberOrNull(row.rate),
      estimatedCost: toNumberOrNull(row.estimatedCost),
      remarks: (row.remarks || "").trim()
    };
  });

// Shared with the wizard; changes to these exports invalidate the Fast Refresh boundary.
// eslint-disable-next-line react-refresh/only-export-components
export { emptyTargetAudienceRow, serializeTargetAudienceRows };

const emptyEmploymentRow = (financialYear) => ({
  financialYear,
  laborCost: "",
  mandays: "",
  tribals: "",
  forestDwellers: ""
});
const currentDate = new Date();
const currentFinancialYear = currentDate.getFullYear() - (currentDate.getMonth() < 3 ? 1 : 0);
const fallbackFinancialYears = Array.from({ length: 11 }, (_, index) => {
  const startYear = currentFinancialYear - 1 + index;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
});

function fileListMessage(fileList) {
  return Array.from(fileList || []).map((file) => file.name).join(", ") || "No file chosen";
}

function base64ToFile(fileName, fileData, contentType) {
  if (typeof fileData !== "string" || !fileData) return null;

  const dataUrlMatch = fileData.match(/^data:([^;,]+)?;base64,([\s\S]*)$/);
  let base64 = (dataUrlMatch ? dataUrlMatch[2] : fileData)
    .replace(/\s/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";

  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const extension = fileName.split(".").pop()?.toLowerCase();
  const mimeType = dataUrlMatch?.[1] || contentType || ({
    kml: "application/vnd.google-earth.kml+xml",
    kmz: "application/vnd.google-earth.kmz",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg"
  })[extension] || "application/octet-stream";

  return new File([bytes], fileName, { type: mimeType });
}

function DocumentFilePicker({ accept, registration, fileName, error }) {
  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          minWidth: 0,
          height: 32,
          overflow: "hidden",
          border: "1px solid",
          borderColor: error ? "error.main" : "#dce2e8",
          borderRadius: 1,
          bgcolor: "#fff"
        }}
      >
        <Button
          component="label"
          sx={{
            flexShrink: 0,
            minWidth: 0,
            px: 1.25,
            borderRight: "1px solid #dce2e8",
            borderRadius: 0,
            bgcolor: "#f5f7fa",
            color: "#344457",
            fontSize: 11,
            textTransform: "none",
            "&:hover": { bgcolor: "#edf0f4" }
          }}
        >
          Choose File
          <input type="file" hidden accept={accept} {...registration} />
        </Button>
        <Typography
          sx={{
            display: "flex",
            alignItems: "center",
            minWidth: 0,
            px: 1,
            color: fileName ? "#132e4c" : "#667085",
            fontSize: 11,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
          title={fileName || "No file chosen"}
        >
          {fileName || "No file chosen"}
        </Typography>
      </Box>
      {error && <Typography role="alert" sx={{ mt: 0.25, color: "error.main", fontSize: 10 }}>{error.message}</Typography>}
    </Box>
  );
}

function DocumentsEmploymentStep() {
  const [searchParams] = useSearchParams();
  const schemeId = searchParams.get("schemeId");
  const accessToken = sessionStorage.getItem("campaJwt")?.trim();
  const {
    control,
    getValues,
    register,
    setValue,
    watch,
    setError,
    clearErrors,
    formState: { errors }
  } = useFormContext();
  const [loadedRequest, setLoadedRequest] = useState(null);
  const canLoadDocuments = Boolean(
    schemeId && schemeId !== "authenticated" && accessToken && accessToken.toLowerCase() !== "authenticated"
  );
  const documentLoading = canLoadDocuments && (
    loadedRequest?.schemeId !== schemeId || loadedRequest?.accessToken !== accessToken
  );
  const [documentError, setDocumentError] = useState("");
  const {
    fields: targetAudienceRows,
    append: appendTargetAudience,
    remove: removeTargetAudience,
    replace: replaceTargetAudience
  } = useFieldArray({ control, name: "documentsEmployment.targetAudienceRows" });
  const {
    fields: employmentRows,
    append: appendEmployment,
    remove: removeEmployment,
    replace: replaceEmployment
  } = useFieldArray({ control, name: "documentsEmployment.employmentRows" });
  const {
    fields: kmlFields,
    append: appendKml,
    remove: removeKml,
    replace: replaceKml
  } = useFieldArray({ control, name: "documentsEmployment.kmlFiles" });
  const {
    fields: imageGalleryFields,
    append: appendImageGallery,
    remove: removeImageGallery,
    replace: replaceImageGallery
  } = useFieldArray({ control, name: "documentsEmployment.imageGallery" });

  useEffect(() => {
    const controller = new AbortController();
    if (!canLoadDocuments) return;

    const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;

    fetch(apiUrls.documentDetails(schemeId), {
      signal: controller.signal,
      headers: { Authorization: authorization }
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        if (data) {
          let documentRestoreError = "";
          if (data.capacityBuildingDetails) {
            setValue("documentsEmployment.capacityProgramDetails", data.capacityBuildingDetails, { shouldDirty: false });
          }

          if (Array.isArray(data.schemeTargetAudience)) {
            replaceTargetAudience(restoreTargetAudienceRows(data.schemeTargetAudience));
          }

          if (data.documents && Array.isArray(data.documents)) {
            const kmlDocs = data.documents.filter((doc) => doc.documentType === "KML");
            const imageDocs = data.documents.filter((doc) => doc.documentType === "IMAGE");
            const missingFiles = [];

            if (kmlDocs.length > 0) {
              replaceKml(kmlDocs.map((doc) => {
                const file = base64ToFile(
                  doc.fileName || "supporting-document.kml",
                  doc.supportingDocumentData,
                  doc.contentType
                );
                if (!file && doc.fileName) missingFiles.push(doc.fileName);
                return {
                  description: doc.description || "",
                  file: file ? [file] : null,
                  uploadedFileName: doc.fileName || ""
                };
              }));
            }

            if (imageDocs.length > 0) {
              replaceImageGallery(imageDocs.map((doc) => {
                const file = base64ToFile(
                  doc.fileName || "supporting-image.png",
                  doc.supportingDocumentData,
                  doc.contentType
                );
                if (!file && doc.fileName) missingFiles.push(doc.fileName);
                return {
                  description: doc.description || "",
                  files: file ? [file] : null,
                  uploadedFileName: doc.fileName || ""
                };
              }));
            }
            documentRestoreError = missingFiles.length
              ? `Unable to restore saved file content for: ${missingFiles.join(", ")}. Choose those files again before saving.`
              : "";
          }

          if (Array.isArray(data.employmentDetails)) {
            replaceEmployment(data.employmentDetails.map((emp) => ({
              financialYear: emp.financialYear || "",
              laborCost: emp.labourCost != null && emp.labourCost !== "" ? Number(emp.labourCost) : "",
              mandays: emp.mandaysGenerated != null && emp.mandaysGenerated !== "" ? Number(emp.mandaysGenerated) : "",
              tribals: emp.tribals != null && emp.tribals !== "" ? Number(emp.tribals) : "",
              forestDwellers: emp.forestDwellersBenefitted != null && emp.forestDwellersBenefitted !== ""
                ? Number(emp.forestDwellersBenefitted)
                : ""
            })));
          }

          setDocumentError(documentRestoreError);
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.error("Error fetching document details:", error);
          setDocumentError(`Unable to load document details: ${error.message}`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadedRequest({ schemeId, accessToken });
        }
      });

    return () => controller.abort();
  }, [schemeId, accessToken, canLoadDocuments, setValue, replaceTargetAudience, replaceEmployment, replaceKml, replaceImageGallery]);

  const documentErrors = errors.documentsEmployment || {};
  const kmlFileValues = watch("documentsEmployment.kmlFiles") || [];
  const imageGalleryValues = watch("documentsEmployment.imageGallery") || [];
  const employmentRowValues = watch("documentsEmployment.employmentRows") || [];
  const dateOfProposal = watch("dateOfProposal");
  const expectedCompletionDate = watch("expectedCompletionDate");
  const financialYears = getFinancialYears(dateOfProposal, expectedCompletionDate);
  const selectableFinancialYears = financialYears.length > 0 ? financialYears : fallbackFinancialYears;
  const handleFinancialYearChange = (event, onChange) => {
    const financialYear = event.target.value;
    onChange(event);
    if (!financialYear) return;

    const existingRows = getValues("documentsEmployment.employmentRows") || [];
    if (existingRows.some((row) => row.financialYear === financialYear)) {
      setError("documentsEmployment.selectedFinancialYear", {
        type: "manual",
        message: "Year already exists"
      });
      return;
    }

    clearErrors(["documentsEmployment.selectedFinancialYear", "documentsEmployment.employmentRows"]);
    appendEmployment(emptyEmploymentRow(financialYear));
  };

  return (
    <>
      {documentLoading && <Alert severity="info" sx={{ mb: 1 }}>Loading documents and employment details...</Alert>}
      {documentError && <Alert severity="error" role="alert" sx={{ mb: 1 }}>{documentError}</Alert>}
      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h1" sx={sectionTitleSx}>
          9. Capacity Building & Awareness Programmes Information Collection & Communication
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1 }}>
          <Typography component="h2" sx={subSectionTitleSx}>Target audience details</Typography>
          <IconButton
            type="button"
            aria-label="Add target audience"
            onClick={() => appendTargetAudience(emptyTargetAudienceRow())}
            sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#0b6037", color: "#fff", "&:hover": { bgcolor: "#07522f" } }}
          >
            <Plus size={16} />
          </IconButton>
        </Box>
        <TableContainer component={Paper} elevation={0} sx={{ border: "1px solid #e0e4ea", borderRadius: 1.5, bgcolor: "#fff", overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 1000 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderSx}>Target audience</TableCell>
                <TableCell sx={tableHeaderSx}>Type of training</TableCell>
                <TableCell sx={tableHeaderSx}>No. of audience</TableCell>
                <TableCell sx={tableHeaderSx}>Rate per person</TableCell>
                <TableCell sx={tableHeaderSx}>Estimated cost</TableCell>
                <TableCell sx={tableHeaderSx}>Remarks</TableCell>
                <TableCell sx={tableHeaderSx}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {targetAudienceRows.map((row, index) => {
                const baseName = `documentsEmployment.targetAudienceRows.${index}`;
                const rowErrors = documentErrors.targetAudienceRows?.[index];
                return (
                  <TableRow key={row.id}>
                    {[
                      ["audience", "Target audience", ["Local Villagers", "Frontline Workers", "Others"]],
                      ["trainingType", "Type of training", ["Physical", "Virtual"]]
                    ].map(([fieldName, label, options]) => (
                      <TableCell key={fieldName} sx={{ ...tableCellSx, minWidth: 180 }}>
                        <Controller
                          name={`${baseName}.${fieldName}`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              select
                              fullWidth
                              size="small"
                              sx={inputSx}
                              value={field.value ?? ""}
                              slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": `${label} ${index + 1}` } } }}
                            >
                              <MenuItem value="" sx={menuItemSx}>Select</MenuItem>
                              {field.value && !options.includes(field.value) && (
                                <MenuItem value={field.value} sx={menuItemSx}>{field.value}</MenuItem>
                              )}
                              {options.map((option) => <MenuItem key={option} value={option} sx={menuItemSx}>{option}</MenuItem>)}
                            </TextField>
                          )}
                        />
                      </TableCell>
                    ))}
                    {[
                      ["number", "No.", "Enter number"],
                      ["rate", "Rate", "Enter rate"],
                      ["estimatedCost", "Estimated cost", "Enter estimated cost"]
                    ].map(([fieldName, label, placeholder]) => (
                      <TableCell key={fieldName} sx={{ ...tableCellSx, minWidth: 130 }}>
                        <TextField
                          type="number"
                          fullWidth
                          size="small"
                          placeholder={placeholder}
                          sx={{
                            ...inputSx,
                            "& input[type=number]": { MozAppearance: "textfield" },
                            "& input[type=number]::-webkit-inner-spin-button, & input[type=number]::-webkit-outer-spin-button": {
                              WebkitAppearance: "none",
                              margin: 0
                            }
                          }}
                          slotProps={{ htmlInput: { min: 0, step: fieldName === "number" ? 1 : "any", "aria-label": `${label} ${index + 1}` } }}
                          error={Boolean(rowErrors?.[fieldName])}
                          helperText={rowErrors?.[fieldName]?.message}
                          {...register(`${baseName}.${fieldName}`, {
                            min: { value: 0, message: "Value cannot be negative." },
                            ...(fieldName === "number" ? {
                              validate: (value) => value === "" || Number.isInteger(Number(value)) || "Enter a whole number."
                            } : {})
                          })}
                        />
                      </TableCell>
                    ))}
                    <TableCell sx={{ ...tableCellSx, minWidth: 180 }}>
                      <TextField
                        fullWidth
                        size="small"
                        sx={inputSx}
                        placeholder="Enter remarks"
                        slotProps={{ htmlInput: { "aria-label": `Remarks ${index + 1}` } }}
                        {...register(`${baseName}.remarks`)}
                      />
                    </TableCell>
                    <TableCell sx={{ ...tableCellSx, width: 70, textAlign: "center" }}>
                      <IconButton
                        type="button"
                        aria-label={`Remove target audience ${index + 1}`}
                        disabled={targetAudienceRows.length <= 1}
                        onClick={() => removeTargetAudience(index)}
                        sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#e52b2e", color: "#fff", "&:hover": { bgcolor: "#c81e24" }, "&.Mui-disabled": { bgcolor: "#f4a1a2", color: "#fff" } }}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h2" sx={sectionTitleSx}>
          10. Scheme supporting documents
        </Typography>

        <Paper elevation={0} sx={{ mb: 1.25, p: 1.5, border: "1px solid #e0e4ea", borderRadius: 1.5, bgcolor: "#fff" }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1 }}>
            <Typography component="h3" sx={subSectionTitleSx}>
              10.1 Upload KML files
              <Info size={12} color="#0785c2" title="KML or KMZ files, up to 20 MB each" />
            </Typography>
            <Box sx={{ display: "flex", gap: 0.5 }}>
              <IconButton
                type="button"
                aria-label="Add KML file"
                onClick={() => appendKml(emptyKmlFile())}
                sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#0b6037", color: "#fff", "&:hover": { bgcolor: "#07522f" } }}
              >
                <Plus size={16} />
              </IconButton>
            </Box>
          </Box>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.3fr 1fr 0.8fr 34px" }, gap: 1.25, px: 0.25, pb: 0.5 }}>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Description</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>KML file (.KML / .KMZ, up to 20 MB)</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Uploaded file</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Action</Typography>
          </Box>

          {kmlFields.map((field, index) => {
            const baseName = `documentsEmployment.kmlFiles.${index}`;
            const rowError = documentErrors.kmlFiles?.[index];
            const fileRegistration = register(`${baseName}.file`, {
              onChange: () => setDocumentError(""),
              validate: (files) => {
                if (!files?.length) return true;
                const file = files[0];
                if (!/\.(kml|kmz)$/i.test(file.name)) return "Choose a KML or KMZ file.";
                if (file.size > 20 * 1024 * 1024) return "File must be 20 MB or smaller.";
                return true;
              }
            });

            return (
              <Box
                key={field.id}
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "1.3fr 1fr 0.8fr 34px" },
                  gap: 1.25,
                  alignItems: "start",
                  pt: 0.75,
                  pb: 0.75,
                  borderTop: "1px solid #eef0f3",
                  "& > *": { minWidth: 0 }
                }}
              >
                <TextField
                  placeholder="Enter description for KML file"
                  fullWidth
                  size="small"
                  sx={inputSx}
                  error={Boolean(rowError?.description)}
                  helperText={rowError?.description?.message}
                  {...register(`${baseName}.description`)}
                />
                <DocumentFilePicker
                  accept=".kml,.kmz"
                  registration={fileRegistration}
                  fileName={kmlFileValues[index]?.file?.length
                    ? fileListMessage(kmlFileValues[index].file)
                    : kmlFileValues[index]?.uploadedFileName}
                  error={rowError?.file}
                />
                <Typography sx={{ pt: 1, color: "#667085", fontSize: 11, overflowWrap: "anywhere" }}>
                  {kmlFileValues[index]?.file?.length
                    ? fileListMessage(kmlFileValues[index].file)
                    : kmlFileValues[index]?.uploadedFileName || "No file chosen"}
                </Typography>
                <IconButton
                  type="button"
                  aria-label={`Remove KML file ${index + 1}`}
                  disabled={kmlFields.length <= 1}
                  onClick={() => removeKml(index)}
                  sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#e52b2e", color: "#fff", "&:hover": { bgcolor: "#c81e24" }, "&.Mui-disabled": { bgcolor: "#f4a1a2", color: "#fff" } }}
                >
                  <Trash2 size={16} />
                </IconButton>
              </Box>
            );
          })}
        </Paper>

        <Paper elevation={0} sx={{ p: 1.5, border: "1px solid #e0e4ea", borderRadius: 1.5, bgcolor: "#fff" }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1 }}>
            <Typography component="h3" sx={subSectionTitleSx}>
              10.2 Image Gallery
              <Info size={12} color="#0785c2" title="JPG, JPEG, or PNG images, up to 20 MB each" />
            </Typography>
            <IconButton
              type="button"
              aria-label="Add image gallery item"
              onClick={() => appendImageGallery(emptyImageGalleryRow())}
              sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#0b6037", color: "#fff", "&:hover": { bgcolor: "#07522f" } }}
            >
              <Plus size={16} />
            </IconButton>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.3fr 1fr 0.8fr 34px" }, gap: 1.25, px: 0.25, pb: 0.5 }}>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Description</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Images (JPG / JPEG / PNG, max 20 MB each)</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Uploaded file</Typography>
            <Typography sx={{ ...fieldLabelSx, mb: 0 }}>Action</Typography>
          </Box>
          {imageGalleryFields.map((field, index) => {
            const baseName = `documentsEmployment.imageGallery.${index}`;
            const rowError = documentErrors.imageGallery?.[index];
            const fileRegistration = register(`${baseName}.files`, {
              onChange: () => setDocumentError(""),
              validate: (files) => {
                if (!files?.length) return true;
                const selectedFiles = Array.from(files);
                if (!selectedFiles.every((file) => /\.(jpe?g|png)$/i.test(file.name))) {
                  return "Only JPG, JPEG, or PNG images are allowed.";
                }
                return selectedFiles.every((file) => file.size <= 20 * 1024 * 1024)
                  || "Each image must be 20 MB or smaller.";
              }
            });

            return (
              <Box
                key={field.id}
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "1.3fr 1fr 0.8fr 34px" },
                  gap: 1.25,
                  alignItems: "start",
                  pt: 0.75,
                  pb: 0.75,
                  borderTop: "1px solid #eef0f3",
                  "& > *": { minWidth: 0 }
                }}
              >
                <TextField
                  placeholder="Enter description for image file"
                  fullWidth
                  size="small"
                  sx={inputSx}
                  error={Boolean(rowError?.description)}
                  helperText={rowError?.description?.message}
                  {...register(`${baseName}.description`)}
                />
                <DocumentFilePicker
                  accept=".jpg,.jpeg,.png"
                  registration={fileRegistration}
                  fileName={imageGalleryValues[index]?.files?.length
                    ? fileListMessage(imageGalleryValues[index].files)
                    : imageGalleryValues[index]?.uploadedFileName}
                  error={rowError?.files}
                />
                <Typography sx={{ pt: 1, color: "#667085", fontSize: 11, overflowWrap: "anywhere" }}>
                  {imageGalleryValues[index]?.files?.length
                    ? fileListMessage(imageGalleryValues[index].files)
                    : imageGalleryValues[index]?.uploadedFileName || "No file chosen"}
                </Typography>
                <IconButton
                  type="button"
                  aria-label={`Remove image gallery item ${index + 1}`}
                  disabled={imageGalleryFields.length <= 1}
                  onClick={() => removeImageGallery(index)}
                  sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#e52b2e", color: "#fff", "&:hover": { bgcolor: "#c81e24" }, "&.Mui-disabled": { bgcolor: "#f4a1a2", color: "#fff" } }}
                >
                  <Trash2 size={16} />
                </IconButton>
              </Box>
            );
          })}
        </Paper>
      </Paper>

      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h2" sx={sectionTitleSx}>
          11. Projected Green Employment / Employment Generation
        </Typography>
        <Box sx={{ maxWidth: { xs: "100%", md: "33%" }, mb: 1 }}>
          <Typography component="label" htmlFor="employmentFinancialYear" sx={fieldLabelSx}>Select financial year</Typography>
          <Controller
            name="documentsEmployment.selectedFinancialYear"
            control={control}
            defaultValue=""
            render={({ field }) => (
              <TextField
                {...field}
                id="employmentFinancialYear"
                select
                displayEmpty
                fullWidth
                size="small"
                sx={inputSx}
                value={field.value ?? ""}
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: (selected) => selected || "Select Year"
                  }
                }}
                error={Boolean(documentErrors.selectedFinancialYear)}
                helperText={documentErrors.selectedFinancialYear?.message}
                onChange={(event) => handleFinancialYearChange(event, field.onChange)}
              >
                <MenuItem value="" sx={menuItemSx}>Select Year</MenuItem>
                {selectableFinancialYears.map((year) => <MenuItem key={year} value={year} sx={menuItemSx}>{year}</MenuItem>)}
              </TextField>
            )}
          />
        </Box>

        <TableContainer component={Paper} elevation={0} sx={{ border: "1px solid #e0e4ea", borderRadius: 1.5, bgcolor: "#fff", overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 900 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={tableHeaderSx}>S.No</TableCell>
                <TableCell sx={tableHeaderSx}>Financial year</TableCell>
                <TableCell sx={tableHeaderSx}>Labour cost (in Rs)</TableCell>
                <TableCell sx={tableHeaderSx}>Mandays generated</TableCell>
                <TableCell sx={tableHeaderSx}>Tribals (in no.)</TableCell>
                <TableCell sx={tableHeaderSx}>Forest dwellers benefitted (in no.)</TableCell>
                <TableCell sx={tableHeaderSx}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employmentRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 1, color: "#667085", textAlign: "center", fontSize: 12 }}>
                    <Box sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 0.75 }}>
                      <Info size={14} />
                      {financialYears.length === 0
                        ? <>No financial years are auto-generated yet. Fill <strong>Date of Proposal</strong> and <strong>Expected Completion Date</strong> in Section 3, or select a year above to add one manually.</>
                        : "Select a financial year above to add a row."}
                    </Box>
                  </TableCell>
                </TableRow>
              )}
              {employmentRows.map((row, index) => {
                const baseName = `documentsEmployment.employmentRows.${index}`;
                const rowErrors = documentErrors.employmentRows?.[index];
                return (
                  <TableRow key={row.id}>
                    <TableCell sx={{ ...tableCellSx, width: 55, textAlign: "center", fontSize: 11 }}>{index + 1}</TableCell>
                    <TableCell sx={{ ...tableCellSx, minWidth: 105, fontSize: 11, fontWeight: 600 }}>
                      {employmentRowValues[index]?.financialYear}
                    </TableCell>
                    {[
                      ["laborCost", "Enter labour cost"],
                      ["mandays", "Enter mandays"],
                      ["tribals", "Enter number"],
                      ["forestDwellers", "Enter number"]
                    ].map(([fieldName, placeholder]) => (
                      <TableCell key={fieldName} sx={{ ...tableCellSx, minWidth: 150 }}>
                        <TextField
                          type="number"
                          placeholder={placeholder}
                          fullWidth
                          size="small"
                          sx={inputSx}
                          slotProps={{ htmlInput: { min: 0, step: fieldName === "laborCost" ? "any" : 1 } }}
                          error={Boolean(rowErrors?.[fieldName])}
                          helperText={rowErrors?.[fieldName]?.message}
                          {...register(`${baseName}.${fieldName}`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "Value cannot be negative." },
                            ...(fieldName !== "laborCost" ? {
                              validate: (value) => value == null || Number.isNaN(value) || value === "" || Number.isInteger(value) || "Enter a whole number."
                            } : {})
                          })}
                        />
                      </TableCell>
                    ))}
                    <TableCell sx={{ ...tableCellSx, width: 70, textAlign: "center" }}>
                      <IconButton
                        type="button"
                        aria-label={`Remove employment year ${employmentRowValues[index]?.financialYear}`}
                        onClick={() => removeEmployment(index)}
                        sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: "#e52b2e", color: "#fff", "&:hover": { bgcolor: "#c81e24" }, "&.Mui-disabled": { bgcolor: "#f4a1a2", color: "#fff" } }}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        {documentErrors.employmentRows?.message && (
          <Typography role="alert" sx={{ mt: 0.75, color: "error.main", fontSize: 11 }}>
            {documentErrors.employmentRows.message}
          </Typography>
        )}
      </Paper>
    </>
  );
}

export default DocumentsEmploymentStep;
