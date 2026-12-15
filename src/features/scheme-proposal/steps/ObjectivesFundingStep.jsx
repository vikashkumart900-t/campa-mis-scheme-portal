import { useEffect, useState } from "react";
import {
  Box,
  Button,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  IconButton,
  Paper,
  Radio,
  RadioGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { Plus, Trash2, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useFieldArray, useFormContext, Controller } from "react-hook-form";
import { apiUrls } from "../../../api/urls";

const sectionSx = {
  mb: 1.5,
  p: { xs: 2, md: 2.5 },
  border: "1px solid #e0e4ea",
  borderRadius: 2,
  bgcolor: "#f9fafb"
};

const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#fff", fontSize: 12 },
  "& .MuiInputBase-input": { py: 1 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#dce2e8" }
};

const sectionTitleSx = {
  mb: 2,
  color: "#132e4c",
  fontSize: 14,
  fontWeight: 700
};

function base64ToFile(fileName, fileData) {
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
  const mimeType = dataUrlMatch?.[1] || ({
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg"
  })[extension] || "application/octet-stream";

  return new File([bytes], fileName, { type: mimeType });
}

function parseObjectivesWorksheet(rows) {
  const headers = rows[0]?.map((value) => String(value ?? "").trim().toLowerCase()) ?? [];
  const majorColumn = headers.indexOf("major objective");
  const minorColumn = headers.indexOf("minor objective");

  if (majorColumn < 0 || minorColumn < 0) {
    throw new Error("Excel must have columns: Major Objective, Minor Objective.");
  }

  const objectives = [];
  const objectivesByName = new Map();
  let currentObjective = null;

  rows.slice(1).forEach((row, index) => {
    const majorObjective = String(row[majorColumn] ?? "").trim();
    const minorObjective = String(row[minorColumn] ?? "").trim();

    if (!majorObjective && !minorObjective) return;

    if (majorObjective) {
      const key = majorObjective.toLowerCase();
      currentObjective = objectivesByName.get(key);
      if (!currentObjective) {
        currentObjective = { majorObjective, minorObjectives: [] };
        objectivesByName.set(key, currentObjective);
        objectives.push(currentObjective);
      }
    } else if (!currentObjective) {
      throw new Error(`Excel row ${index + 2} has a minor objective without a major objective.`);
    }

    if (minorObjective) {
      currentObjective.minorObjectives.push({ minorObjective });
    }
  });

  if (objectives.length === 0) {
    throw new Error("The Excel file does not contain any objectives.");
  }

  return objectives.map((objective) => ({
    ...objective,
    minorObjectives: objective.minorObjectives.length
      ? objective.minorObjectives
      : [{ minorObjective: "" }]
  }));
}

function ObjectiveRow({ index, field, control, register, errors, onRemove }) {
  const minorObjectivesPath = `objectivesFunding.objectives.${index}.minorObjectives`;
  const { fields: minorFields, append, remove } = useFieldArray({
    control,
    name: minorObjectivesPath
  });
  const objectiveErrors = errors?.objectivesFunding?.objectives?.[index];

  return (
    <TableRow sx={{ "&:nth-of-type(even)": { bgcolor: "#f7f8fa" } }}>
      <TableCell sx={{ width: "5%", color: "#344457", fontSize: 11, verticalAlign: "middle" }}>
        {index + 1}
      </TableCell>
      <TableCell sx={{ width: "35%", verticalAlign: "middle" }}>
        <TextField
          id={`major-objective-${field.id}`}
          placeholder="Enter Major Objective"
          fullWidth
          size="small"
          sx={inputSx}
          error={Boolean(objectiveErrors?.majorObjective)}
          helperText={objectiveErrors?.majorObjective?.message}
          {...register(`objectivesFunding.objectives.${index}.majorObjective`)}
        />
      </TableCell>
      <TableCell sx={{ width: "52%", verticalAlign: "top" }}>
        <Box sx={{ display: "grid", gap: 0.75 }}>
          {minorFields.map((minorField, minorIndex) => {
            const minorError = objectiveErrors?.minorObjectives?.[minorIndex]?.minorObjective;
            return (
              <Box key={minorField.id} sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
                <TextField
                  id={`minor-objective-${field.id}-${minorField.id}`}
                  placeholder="Enter Minor Objective"
                  fullWidth
                  size="small"
                  sx={inputSx}
                  error={Boolean(minorError)}
                  helperText={minorError?.message}
                  {...register(
                    `objectivesFunding.objectives.${index}.minorObjectives.${minorIndex}.minorObjective`
                  )}
                />
                <IconButton
                  aria-label={`Remove minor objective ${minorIndex + 1} from major objective ${index + 1}`}
                  onClick={() => remove(minorIndex)}
                  size="small"
                  sx={{
                    flex: "0 0 auto",
                    mt: 0.5,
                    border: "1px solid #ef5350",
                    borderRadius: 1,
                    color: "#d32f2f",
                    "&:hover": { bgcolor: "#fff0f0" }
                  }}
                >
                  <X size={14} />
                </IconButton>
              </Box>
            );
          })}
          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<Plus size={14} />}
            onClick={() => append({ minorObjective: "" })}
            sx={{
              justifySelf: "start",
              borderColor: "#087638",
              color: "#075b2d",
              bgcolor: "#eaf5ee",
              fontSize: 10,
              fontWeight: 700,
              textTransform: "none",
              "&:hover": { borderColor: "#075b2d", bgcolor: "#dff0e5" }
            }}
          >
            Add Minor Objective
          </Button>
        </Box>
      </TableCell>
      <TableCell sx={{ width: "8%", textAlign: "center", verticalAlign: "middle" }}>
        <IconButton
          aria-label={`Remove major objective ${index + 1}`}
          onClick={onRemove}
          size="small"
          sx={{
            color: "#fff",
            bgcolor: "#e52323",
            borderRadius: 1.5,
            boxShadow: "0 2px 5px #0002",
            "&:hover": { bgcolor: "#c81919" },
            "&.Mui-disabled": { bgcolor: "#e9a1a1", color: "#fff" }
          }}
        >
          <Trash2 size={15} />
        </IconButton>
      </TableCell>
    </TableRow>
  );
}

function SupportingDocumentUpload({ id, name, register, fileName, error }) {
  return (
    <Box>
      <Typography
        component="label"
        htmlFor={id}
        sx={{ display: "block", mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700 }}
      >
        UPLOAD SUPPORTING DOCUMENT
      </Typography>
      <Box
        sx={{
          display: "flex",
          minHeight: 34,
          alignItems: "center",
          overflow: "hidden",
          border: "1px solid #cfd7e2",
          borderRadius: 1,
          bgcolor: "#fff"
        }}
      >
        <Button
          component="label"
          htmlFor={id}
          sx={{
            height: 34,
            px: 1.5,
            borderRight: "1px solid #cfd7e2",
            borderRadius: 0,
            color: "#132e4c",
            bgcolor: "#f1f4f8",
            fontSize: 11,
            textTransform: "none",
            whiteSpace: "nowrap"
          }}
        >
          Choose File
          <input
            id={id}
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            hidden
            {...register(name, {
              validate: (files) => (typeof File !== "undefined" && files?.[0] instanceof File)
                || "Choose a supporting document."
            })}
          />
        </Button>
        <Typography
          aria-live="polite"
          sx={{ overflow: "hidden", px: 1.25, color: "#344457", fontSize: 11, textOverflow: "ellipsis", whiteSpace: "nowrap" }}
        >
          {fileName || "No file chosen"}
        </Typography>
      </Box>
      {error?.message && <FormHelperText error>{error.message}</FormHelperText>}
    </Box>
  );
}

function ObjectivesFundingStep() {
  const [searchParams] = useSearchParams();
  const {
    control,
    register,
    watch,
    setValue,
    formState: { errors }
  } = useFormContext();
  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "objectivesFunding.objectives"
  });
  const [uploadError, setUploadError] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [objectivesLoading, setObjectivesLoading] = useState(true);
  const [objectivesError, setObjectivesError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const schemeId = searchParams.get("schemeId");
    const accessToken = sessionStorage.getItem("campaJwt")?.trim();

    if (!schemeId) {
      setObjectivesLoading(false);
      return;
    }

    if (!accessToken || accessToken.toLowerCase() === "authenticated") {
      setObjectivesLoading(false);
      return;
    }

    const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;

    fetch(apiUrls.objectives(schemeId), {
      signal: controller.signal,
      headers: { Authorization: authorization }
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((apiResponse) => {
        // Handle both old (array) and new (object with stateFunding and objectives) formats
        let objectivesArray = [];
        let stateFunding = null;
        let documentRestoreError = "";

        if (Array.isArray(apiResponse)) {
          // Old format - array of objectives
          objectivesArray = apiResponse;
        } else if (apiResponse && typeof apiResponse === "object") {
          // New format - object with stateFunding and objectives
          if (apiResponse.objectives && Array.isArray(apiResponse.objectives)) {
            objectivesArray = apiResponse.objectives;
          }
          if (apiResponse.stateFunding) {
            stateFunding = apiResponse.stateFunding;
          }
        }

        if (objectivesArray.length === 0) {
          throw new Error("No objectives data returned.");
        }

        // Process and set objectives data
        const objectivesData = objectivesArray.map((obj) => ({
          majorObjective: obj.majorObjective || "",
          minorObjectives: (obj.minorObjectives || []).map((minor) => ({
            minorObjective: minor.minorObjective || ""
          }))
        }));

        console.log("Processed Objectives:", objectivesData);
        replace(objectivesData);

        // Process and set state funding data if available
        if (stateFunding) {
          // Set hasStateComponents
          if (stateFunding.hasStateComponents !== undefined) {
            setValue("objectivesFunding.hasStateComponents", stateFunding.hasStateComponents ? "yes" : "no", {
              shouldDirty: false
            });
          }

          if (stateFunding.stateAgreementFileName) {
            const stateAgreementFile = base64ToFile(
              stateFunding.stateAgreementFileName,
              stateFunding.stateAgreementFileData
            );
            if (stateAgreementFile) {
              setValue("objectivesFunding.stateAgreementDocument", [stateAgreementFile], { shouldDirty: false });
            } else {
              setValue("objectivesFunding.stateAgreementDocument", null, { shouldDirty: false });
              documentRestoreError = `Unable to restore ${stateFunding.stateAgreementFileName}. Choose the state agreement document again before saving.`;
            }
          }

          // Set hasOtherFundingAgency
          if (stateFunding.hasOtherFundingAgency !== undefined) {
            setValue("objectivesFunding.hasOtherFundingAgency", stateFunding.hasOtherFundingAgency ? "yes" : "no", {
              shouldDirty: false
            });
          }

          // Set otherFundingSources text
          if (stateFunding.otherFundingSources) {
            setValue("objectivesFunding.otherFundingSources", stateFunding.otherFundingSources, {
              shouldDirty: false
            });
          }

          if (stateFunding.fundingDocumentFileName) {
            const fundingDocumentFile = base64ToFile(
              stateFunding.fundingDocumentFileName,
              stateFunding.fundingAgreementFileData
            );
            if (fundingDocumentFile) {
              setValue("objectivesFunding.otherFundingAgencyDocument", [fundingDocumentFile], { shouldDirty: false });
            } else {
              setValue("objectivesFunding.otherFundingAgencyDocument", null, { shouldDirty: false });
              documentRestoreError = `Unable to restore ${stateFunding.fundingDocumentFileName}. Choose the funding agency document again before saving.`;
            }
          }
        }

        setObjectivesError(documentRestoreError);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.error("Error fetching objectives:", error);
          setObjectivesError(`Unable to load objectives: ${error.message}`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setObjectivesLoading(false);
        }
      });

    return () => controller.abort();
  }, [searchParams, replace, setValue]);

  const handleExcelUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setIsReadingFile(true);
    try {
      if (!file.name.toLowerCase().endsWith(".xlsx")) {
        throw new Error("Choose an .xlsx Excel file.");
      }

      const { readSheet } = await import("read-excel-file/browser");
      const worksheetRows = await readSheet(file);
      replace(parseObjectivesWorksheet(worksheetRows));
      setUploadedFileName(file.name);
    } catch (error) {
      setUploadedFileName("");
      const message = error instanceof Error ? error.message : "The workbook could not be read.";
      setUploadError(`Unable to upload objectives: ${message}`);
    } finally {
      setIsReadingFile(false);
      event.target.value = "";
    }
  };

  const downloadTemplate = async () => {
    setUploadError("");
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const template = writeXlsxFile(
        [
          ["Major Objective", "Minor Objective"],
          ["Example major objective", "Example minor objective"]
        ],
        { sheet: "Objectives" }
      );
      await template.toFile("objectives-template.xlsx");
    } catch (error) {
      const message = error instanceof Error ? error.message : "The template could not be created.";
      setUploadError(`Unable to download the Excel template: ${message}`);
    }
  };

  const stateComponentsError = errors?.objectivesFunding?.hasStateComponents;
  const stateBoardAgreementError = errors?.objectivesFunding?.stateBoardAgreement;
  const fundingAgencyError = errors?.objectivesFunding?.hasOtherFundingAgency;
  const hasStateComponents = watch("objectivesFunding.hasStateComponents");
  const hasOtherFundingAgency = watch("objectivesFunding.hasOtherFundingAgency");
  const stateAgreementDocument = watch("objectivesFunding.stateAgreementDocument");
  const otherFundingAgencyDocument = watch("objectivesFunding.otherFundingAgencyDocument");
  const validateStateBoardAgreement = (value) =>
    hasStateComponents !== "yes" || Boolean(value) || "Select Yes or No.";
  
  const shouldShowSupportingDocuments = hasStateComponents === "yes" || hasOtherFundingAgency === "yes";

  return (
    <>
      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h1" sx={sectionTitleSx}>
          4. Objectives
        </Typography>
        {objectivesLoading && <Typography role="status" sx={{ mb: 1, color: "text.secondary", fontSize: 12 }}>Loading objectives...</Typography>}
        {objectivesError && <Typography role="alert" sx={{ mb: 1, color: "error.main", fontSize: 12 }}>{objectivesError}</Typography>}

        <Box
          sx={{
            mb: 1.5,
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) auto" },
            alignItems: "end",
            gap: 1.5
          }}
        >
          <Box>
            <Typography
              component="label"
              htmlFor="objectives-excel-upload"
              sx={{ display: "block", mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700 }}
            >
              UPLOAD OBJECTIVES EXCEL
            </Typography>
            <Box
              sx={{
                display: "flex",
                minHeight: 34,
                alignItems: "center",
                overflow: "hidden",
                border: "1px solid #cfd7e2",
                borderRadius: 1,
                bgcolor: "#fff"
              }}
            >
              <Button
                component="label"
                htmlFor="objectives-excel-upload"
                disabled={isReadingFile}
                sx={{
                  height: 34,
                  px: 1.5,
                  borderRight: "1px solid #cfd7e2",
                  borderRadius: 0,
                  color: "#132e4c",
                  bgcolor: "#f1f4f8",
                  fontSize: 11,
                  textTransform: "none",
                  whiteSpace: "nowrap"
                }}
              >
                {isReadingFile ? "Reading..." : "Choose File"}
                <input
                  id="objectives-excel-upload"
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  hidden
                  onChange={handleExcelUpload}
                />
              </Button>
              <Typography
                aria-live="polite"
                sx={{ overflow: "hidden", px: 1.25, color: "#344457", fontSize: 11, textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {uploadedFileName || "No file chosen"}
              </Typography>
            </Box>
            <FormHelperText sx={{ ml: 0, color: "#667085", fontSize: 10 }}>
              Excel must have columns: <strong>Major Objective</strong>, <strong>Minor Objective</strong>
            </FormHelperText>
          </Box>
          <Button
            type="button"
            variant="outlined"
            onClick={downloadTemplate}
            sx={{
              alignSelf: "start",
              mt: { xs: 0, md: "1.3rem" },
              minHeight: 34,
              borderColor: "#cfd7e2",
              color: "#132e4c",
              bgcolor: "#fff",
              fontSize: 11,
              fontWeight: 700,
              textTransform: "none"
            }}
          >
            Download Template
          </Button>
        </Box>

        {uploadError && (
          <Typography role="alert" sx={{ mb: 1, color: "error.main", fontSize: 12 }}>
            {uploadError}
          </Typography>
        )}

        {fields.length > 0 && (
          <TableContainer
            sx={{
              overflowX: "auto",
              border: "1px solid #e0e4ea",
              borderRadius: 1.5,
              bgcolor: "#fff"
            }}
          >
            <Table size="small" sx={{ minWidth: 760, tableLayout: "fixed" }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "#073b27" }}>
                  {[
                    ["S. NO", "5%"],
                    ["MAJOR OBJECTIVE", "35%"],
                    ["MINOR OBJECTIVE", "52%"],
                    ["ACTION", "8%"]
                  ].map(([heading, width]) => (
                    <TableCell
                      key={heading}
                      sx={{
                        width,
                        py: 1.25,
                        borderColor: "#d9e2dd",
                        color: "#fff",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: 0.2
                      }}
                    >
                      {heading}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {fields.map((field, index) => (
                  <ObjectiveRow
                    key={field.id}
                    index={index}
                    field={field}
                    control={control}
                    register={register}
                    errors={errors}
                    onRemove={() => remove(index)}
                  />
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Button
          type="button"
          variant="outlined"
          startIcon={<Plus size={15} />}
          onClick={() => append({ majorObjective: "", minorObjectives: [{ minorObjective: "" }] })}
          sx={{
            mt: 1.75,
            borderColor: "#087638",
            color: "#075b2d",
            bgcolor: "#eaf5ee",
            fontSize: 11,
            fontWeight: 700,
            textTransform: "none",
            "&:hover": { borderColor: "#075b2d", bgcolor: "#dff0e5" }
          }}
        >
          Add Major Objective
        </Button>
      </Paper>

      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h2" sx={sectionTitleSx}>
          5. State Components and Funding Agency
        </Typography>

        <Box sx={{ display: "grid", gap: 1.5 }}>
          <FormControl component="fieldset" error={Boolean(stateComponentsError)}>
            <FormLabel
              component="legend"
              sx={{ color: "#344457", fontSize: 10, fontWeight: 700, "&.Mui-focused": { color: "#344457" } }}
            >
              5.1 WHETHER THE SCHEME HAS STATE COMPONENTS? <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
            </FormLabel>
            <Controller
              name="objectivesFunding.hasStateComponents"
              control={control}
              rules={{ required: "Select Yes or No." }}
              render={({ field, fieldState: { error } }) => (
                <>
                  <RadioGroup row {...field}>
                    <FormControlLabel
                      value="yes"
                      control={<Radio size="small" />}
                      label="Yes"
                      sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                    />
                    <FormControlLabel
                      value="no"
                      control={<Radio size="small" />}
                      label="No"
                      sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                    />
                  </RadioGroup>
                  {error?.message && <FormHelperText>{error.message}</FormHelperText>}
                </>
              )}
            />
          </FormControl>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 1.5
            }}
          >
            {hasStateComponents === "yes" && (
              <FormControl component="fieldset" error={Boolean(stateBoardAgreementError)}>
                <FormLabel
                  component="legend"
                  sx={{ mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700 }}
                >
                  WHETHER THE STATE IS ON BOARD BASED ON ANY SIGNED AGREEMENT
                  <Box component="span" sx={{ color: "#d32f2f" }}> *</Box>
                </FormLabel>
                <Controller
                  name="objectivesFunding.stateBoardAgreement"
                  control={control}
                  rules={{ validate: validateStateBoardAgreement }}
                  render={({ field, fieldState: { error } }) => (
                    <>
                      <RadioGroup row {...field}>
                        <FormControlLabel
                          value="yes"
                          control={<Radio size="small" />}
                          label="Yes"
                          sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                        />
                        <FormControlLabel
                          value="no"
                          control={<Radio size="small" />}
                          label="No"
                          sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                        />
                      </RadioGroup>
                      {error?.message && (
                        <FormHelperText>{error.message}</FormHelperText>
                      )}
                    </>
                  )}
                />
              </FormControl>
            )}
            {shouldShowSupportingDocuments && (
              <SupportingDocumentUpload
                id="state-agreement-document"
                name="objectivesFunding.stateAgreementDocument"
                register={register}
                fileName={stateAgreementDocument?.[0]?.name}
                error={errors?.objectivesFunding?.stateAgreementDocument}
              />
            )}
          </Box>

          <FormControl component="fieldset" error={Boolean(fundingAgencyError)}>
            <FormLabel
              component="legend"
              sx={{ color: "#344457", fontSize: 10, fontWeight: 700, "&.Mui-focused": { color: "#344457" } }}
            >
              5.2 WHETHER THE SCHEME HAS OTHER FUNDING AGENCY? <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
            </FormLabel>
            <Controller
              name="objectivesFunding.hasOtherFundingAgency"
              control={control}
              rules={{ required: "Select Yes or No." }}
              render={({ field, fieldState: { error } }) => (
                <>
                  <RadioGroup row {...field}>
                    <FormControlLabel
                      value="yes"
                      control={<Radio size="small" />}
                      label="Yes"
                      sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                    />
                    <FormControlLabel
                      value="no"
                      control={<Radio size="small" />}
                      label="No"
                      sx={{ ml: 0, mr: 1, "& .MuiFormControlLabel-label": { fontSize: 11 } }}
                    />
                  </RadioGroup>
                  {error?.message && <FormHelperText>{error.message}</FormHelperText>}
                </>
              )}
            />
          </FormControl>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              alignItems: "end",
              gap: 1.5
            }}
          >
            {hasOtherFundingAgency === "yes" && (
              <Box>
                <FormLabel
                  component="label"
                  htmlFor="other-funding-sources"
                  sx={{ display: "block", mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700 }}
                >
                  OTHER FUNDING SOURCES, PLEASE SPECIFY
                </FormLabel>
                <TextField
                  id="other-funding-sources"
                  placeholder="Specify other funding sources"
                  fullWidth
                  size="small"
                  sx={inputSx}
                  {...register("objectivesFunding.otherFundingSources")}
                />
              </Box>
            )}
            {shouldShowSupportingDocuments && (
              <SupportingDocumentUpload
                id="other-funding-agency-document"
                name="objectivesFunding.otherFundingAgencyDocument"
                register={register}
                fileName={otherFundingAgencyDocument?.[0]?.name}
                error={errors?.objectivesFunding?.otherFundingAgencyDocument}
              />
            )}
          </Box>
        </Box>
      </Paper>
    </>
  );
}

export default ObjectivesFundingStep;
