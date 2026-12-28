import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  FormControlLabel,
  FormHelperText,
  IconButton,
  Paper,
  Radio,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { CalendarDays, Info, Plus, Trash2, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { apiUrls } from "../../../api/urls";
import { getFinancialYears } from "../utils/financialYears";

function byDisplayOrder(items) {
  return [...items].sort((a, b) => (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity));
}

function mapObjectivesResponse(response) {
  const objectives = Array.isArray(response)
    ? response
    : Array.isArray(response?.objectives)
      ? response.objectives
      : response?.objectives?.majorObjectives;

  if (!Array.isArray(objectives)) {
    throw new Error("No objectives data returned.");
  }

  return {
    objectives: byDisplayOrder(objectives).map((objective) => ({
      majorObjective: objective.majorObjective || "",
      deliverables: objective.schemeDeliverables ?? (objective.deliverables
        || objective.deliverablesOfScheme
        || objective.deliverablesOfSchemes
        || objective.deliverable
        || ""),
      minorObjectives: byDisplayOrder(objective.minorObjectives || []).map((minor) => ({
        minorObjective: typeof minor === "string" ? minor : minor.minorObjective || ""
      }))
    })),
    yearlyExpenditures: response?.yearlyExpenditures,
    nationalImportance: Array.isArray(response?.nationalImportance)
      ? response.nationalImportance.map((description) => ({ description }))
      : undefined,
    internationalFootprints: Array.isArray(response?.internationalFootprints)
      ? response.internationalFootprints.map((description) => ({ description }))
      : undefined
  };
}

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

const textFieldSlotProps = {
  htmlInput: {
    "data-gramm": "false",
    "data-gramm_editor": "false",
    "data-enable-grammarly": "false"
  }
};

const sectionTitleSx = {
  mb: 2,
  color: "#132e4c",
  fontSize: 14,
  fontWeight: 700
};

export function DescriptionList({ label, name, baseName, fields, append, remove, register, errors, placeholder, slotProps }) {
  const listErrors = errors?.[baseName]?.[name];
  return (
    <Box>
      <Typography sx={{ mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700, textTransform: "uppercase" }}>
        {label} <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
      </Typography>
      <Box sx={{ display: "grid", gap: 0.75 }}>
        {fields.map((field, index) => (
          <Box key={field.id} sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
            <TextField
              placeholder={placeholder}
              fullWidth
              size="small"
              sx={inputSx}
              slotProps={slotProps}
              error={Boolean(listErrors?.[index]?.description)}
              helperText={listErrors?.[index]?.description?.message}
              {...register(`${baseName}.${name}.${index}.description`, { required: `${label} is required.` })}
            />
            {fields.length > 1 && (
              <IconButton
                type="button"
                aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
                onClick={() => remove(index)}
                size="small"
                sx={{ mt: 0.25, color: "#d32f2f" }}
              >
                <Trash2 size={15} />
              </IconButton>
            )}
          </Box>
        ))}
        <Button
          type="button"
          aria-label={`Add ${label.toLowerCase()}`}
          onClick={() => append({ description: "" })}
          sx={{ minWidth: 34, width: 34, height: 32, justifySelf: "end", borderRadius: 1.5, bgcolor: "#0b6037", color: "#fff", "&:hover": { bgcolor: "#07522f" } }}
        >
          <Plus size={18} />
        </Button>
      </Box>
    </Box>
  );
}

function parseObjectivesWorksheet(rows) {
  const headers = rows[0]?.map((value) => String(value ?? "").trim().toLowerCase()) ?? [];
  const majorColumn = headers.indexOf("major objective");
  const minorColumn = headers.indexOf("minor objective");
  const deliverablesColumn = headers.findIndex((header) =>
    ["deliverables", "deliverable", "deliverables of the schemes", "deliverables of scheme"].includes(header)
  );

  if (majorColumn < 0 || minorColumn < 0) {
    throw new Error("Excel must have columns: Major Objective, Minor Objective.");
  }

  const objectives = [];
  const objectivesByName = new Map();
  let currentObjective = null;

  rows.slice(1).forEach((row, index) => {
    const majorObjective = String(row[majorColumn] ?? "").trim();
    const minorObjective = String(row[minorColumn] ?? "").trim();
    const deliverables = deliverablesColumn >= 0
      ? String(row[deliverablesColumn] ?? "").trim()
      : "";

    if (!majorObjective && !minorObjective) return;

    if (majorObjective) {
      const key = majorObjective.toLowerCase();
      currentObjective = objectivesByName.get(key);
      if (!currentObjective) {
        currentObjective = { majorObjective, deliverables, minorObjectives: [] };
        objectivesByName.set(key, currentObjective);
        objectives.push(currentObjective);
      } else if (deliverables && !currentObjective.deliverables) {
        currentObjective.deliverables = deliverables;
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
      <TableCell data-label="S. No" sx={{ color: "#344457", fontSize: 11, verticalAlign: "middle" }}>
        {index + 1}
      </TableCell>
      <TableCell data-label="Major Objective" sx={{ verticalAlign: "middle" }}>
        <TextField
          id={`major-objective-${field.id}`}
          placeholder="Enter Major Objective"
          fullWidth
          size="small"
          multiline
          minRows={2}
          sx={inputSx}
          slotProps={textFieldSlotProps}
          error={Boolean(objectiveErrors?.majorObjective)}
          helperText={objectiveErrors?.majorObjective?.message}
          {...register(`objectivesFunding.objectives.${index}.majorObjective`)}
        />
      </TableCell>
      <TableCell data-label="Minor Objective" sx={{ verticalAlign: "top" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.75 }}>
          {minorFields.map((minorField, minorIndex) => {
            const minorError = objectiveErrors?.minorObjectives?.[minorIndex]?.minorObjective;
            return (
              <Box key={minorField.id} sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
                <TextField
                  id={`minor-objective-${field.id}-${minorField.id}`}
                  placeholder="Enter Minor Objective"
                  fullWidth
                  size="small"
                  sx={{ ...inputSx, minWidth: 0 }}
                  slotProps={textFieldSlotProps}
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
      <TableCell data-label="Deliverables of the Schemes" sx={{ verticalAlign: "middle" }}>
        <TextField
          id={`deliverables-${field.id}`}
          placeholder="Enter Schemes Deliverables"
          fullWidth
          size="small"
          multiline
          minRows={2}
          sx={inputSx}
          slotProps={textFieldSlotProps}
          {...register(`objectivesFunding.objectives.${index}.deliverables`)}
        />
      </TableCell>
      <TableCell data-label="Action" sx={{ textAlign: { xs: "left", sm: "center" }, verticalAlign: "middle" }}>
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

function ObjectivesFundingStep() {
  const [searchParams] = useSearchParams();
  const {
    control,
    register,
    getValues,
    watch,
    formState: { errors, dirtyFields }
  } = useFormContext();
  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "objectivesFunding.objectives"
  });
  const { fields: yearFields, replace: replaceYears } = useFieldArray({
    control,
    name: "objectivesFunding.yearWiseExpenditures"
  });
  const { fields: nationalFields, append: appendNational, remove: removeNational, replace: replaceNational } = useFieldArray({
    control,
    name: "objectivesFunding.nationalImportance"
  });
  const { fields: internationalFields, append: appendInternational, remove: removeInternational, replace: replaceInternational } = useFieldArray({
    control,
    name: "objectivesFunding.internationalFootprints"
  });
  const dateOfProposal = watch("dateOfProposal");
  const expectedCompletionDate = watch("expectedCompletionDate");
  const loadedYearsRef = useRef([]);
  const yearlyEditedFieldsRef = useRef(new Set());
  const dirtyFieldsRef = useRef(dirtyFields);
  const [uploadError, setUploadError] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [objectivesLoading, setObjectivesLoading] = useState(true);
  const [objectivesError, setObjectivesError] = useState("");

  useEffect(() => {
    dirtyFieldsRef.current = dirtyFields;
  }, [dirtyFields]);

  useEffect(() => {
    const currentRows = getValues("objectivesFunding.yearWiseExpenditures") || [];
    const nextRows = getFinancialYears(dateOfProposal, expectedCompletionDate).map((financialYear) => {
      const current = currentRows.find((row) => row.financialYear === financialYear);
      const loaded = loadedYearsRef.current.find((row) => row.financialYear === financialYear);
      return current || {
        financialYear,
        yearlyDeliverables: loaded?.yearlyDeliverables ?? "",
        expenditure: loaded?.expenditure ?? loaded?.yearlyExpenditure ?? ""
      };
    });
    const yearsMatch = currentRows.length === nextRows.length
      && currentRows.every((row, index) => row.financialYear === nextRows[index].financialYear);
    if (!yearsMatch) replaceYears(nextRows);
  }, [dateOfProposal, expectedCompletionDate, getValues, replaceYears]);

  useEffect(() => {
    const controller = new AbortController();

    const schemeId = searchParams.get("schemeId");
    const accessToken = sessionStorage.getItem("campaJwt")?.trim();

    if (!schemeId) {
      setObjectivesLoading(false);
      setObjectivesError("");
      return;
    }

    if (!accessToken || accessToken.toLowerCase() === "authenticated") {
      setObjectivesLoading(false);
      setObjectivesError("Unable to load objectives: Your session is missing an access token. Please sign in again.");
      return;
    }

    const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;
    setObjectivesLoading(true);
    setObjectivesError("");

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
        if (controller.signal.aborted) return;
        const objectivesData = mapObjectivesResponse(apiResponse);
        if (!dirtyFieldsRef.current?.objectivesFunding?.objectives) {
          replace(objectivesData.objectives);
        }
        if (!Array.isArray(apiResponse) && apiResponse && typeof apiResponse === "object") {
          if (Array.isArray(objectivesData.yearlyExpenditures)) {
            const years = getFinancialYears(getValues("dateOfProposal"), getValues("expectedCompletionDate"));
            const rows = objectivesData.yearlyExpenditures;
            const currentRows = getValues("objectivesFunding.yearWiseExpenditures") || [];
            loadedYearsRef.current = rows;
            if (years.length) {
              replaceYears(years.map((financialYear) => {
                const row = rows.find((item) => item.financialYear === financialYear);
                const current = currentRows.find((item) => item.financialYear === financialYear);
                const keepDeliverables = yearlyEditedFieldsRef.current.has(`${financialYear}.yearlyDeliverables`)
                  || Boolean(current?.yearlyDeliverables);
                const keepExpenditure = yearlyEditedFieldsRef.current.has(`${financialYear}.expenditure`)
                  || (current?.expenditure != null && current.expenditure !== "");
                return {
                  financialYear,
                  yearlyDeliverables: keepDeliverables ? current?.yearlyDeliverables ?? "" : row?.yearlyDeliverables ?? "",
                  expenditure: keepExpenditure ? current?.expenditure ?? "" : row?.expenditure ?? row?.yearlyExpenditure ?? ""
                };
              }));
            }
          }
          if (objectivesData.nationalImportance && !dirtyFieldsRef.current?.objectivesFunding?.nationalImportance) {
            replaceNational(objectivesData.nationalImportance.length
              ? objectivesData.nationalImportance
              : [{ description: "" }]);
          }
          if (objectivesData.internationalFootprints && !dirtyFieldsRef.current?.objectivesFunding?.internationalFootprints) {
            replaceInternational(objectivesData.internationalFootprints.length
              ? objectivesData.internationalFootprints
              : [{ description: "" }]);
          }
        }
        setObjectivesError("");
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
  }, [searchParams, replace, replaceYears, replaceNational, replaceInternational, getValues]);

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
          ["Major Objective", "Minor Objective", "Deliverables of the Schemes"],
          ["Example major objective", "Example minor objective", "Example deliverable"]
        ],
        { sheet: "Objectives" }
      );
      await template.toFile("objectives-template.xlsx");
    } catch (error) {
      const message = error instanceof Error ? error.message : "The template could not be created.";
      setUploadError(`Unable to download the Excel template: ${message}`);
    }
  };

  return (
    <>
      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h1" sx={sectionTitleSx}>
          6. Objectives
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
              Excel must have columns: <strong>Major Objective</strong>, <strong>Minor Objective</strong>, and <strong>Deliverables of the Schemes</strong>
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
              overflowX: "visible",
              border: "1px solid #e0e4ea",
              borderRadius: 1.5,
              bgcolor: "#fff"
            }}
          >
            <Table
              size="small"
              sx={{
                tableLayout: "fixed",
                "& .MuiTableCell-root": {
                  px: { xs: 1, sm: 0.75 },
                  overflowWrap: "anywhere"
                },
                "& .MuiTableHead-root": { display: { xs: "none", sm: "table-header-group" } },
                "& .MuiTableBody-root, & .MuiTableBody-root .MuiTableRow-root": {
                  display: { xs: "block", sm: "revert" }
                },
                "& .MuiTableBody-root .MuiTableCell-root": {
                  display: { xs: "block", sm: "table-cell" },
                  "&::before": {
                    content: { xs: "attr(data-label)", sm: "none" },
                    display: "block",
                    mb: 0.5,
                    color: "#344457",
                    fontSize: 10,
                    fontWeight: 700
                  }
                }
              }}
            >
              <TableHead>
                <TableRow sx={{ bgcolor: "#073b27" }}>
                  {[
                    ["S. NO", "6%"],
                    ["MAJOR OBJECTIVE", "28%"],
                    ["MINOR OBJECTIVE", "31%"],
                    ["DELIVERABLES OF THE SCHEMES", "28%"],
                    ["ACTION", "7%"]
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
          onClick={() => append({ majorObjective: "", deliverables: "", minorObjectives: [{ minorObjective: "" }] })}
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
        <Typography sx={{ mb: 0.75, color: "#344457", fontSize: 10, fontWeight: 700, textTransform: "uppercase" }}>
          6.1 Year-wise Estimated Expenditure
        </Typography>
        <FormControlLabel
          control={<Radio defaultChecked size="small" />}
          label="Year-wise (Financial Year)"
          sx={{ mr: 1, "& .MuiFormControlLabel-label": { color: "#344457", fontSize: 11 } }}
        />
        <Box sx={{ mt: 1.5, mb: 1.5, display: "flex", alignItems: "center", gap: 0.75, p: 1.25, border: "1px solid #b8dfc8", borderRadius: 1, bgcolor: "#eaf5ee", color: "#075b35" }}>
          <Info size={13} />
          <Typography sx={{ fontSize: 10 }}>
            Financial years will be calculated based on Date of Proposal and Expected Date of Completion
          </Typography>
        </Box>
        <TableContainer sx={{ border: "1px solid #e0e4ea", borderRadius: 1, bgcolor: "#fff" }}>
          <Table size="small" aria-label="Objectives year-wise estimated expenditure" sx={{ tableLayout: "fixed" }}>
            <TableHead>
              <TableRow sx={{ bgcolor: "#07351f" }}>
                <TableCell sx={{ width: { xs: "25%", sm: "20%" }, px: 1, py: 1.25, borderRight: "1px solid #ffffff30", color: "#fff", fontSize: 9, fontWeight: 700, textTransform: "uppercase" }}>
                  Financial Year
                </TableCell>
                <TableCell sx={{ px: 1, py: 1.25, borderRight: "1px solid #ffffff30", color: "#fff", fontSize: 9, fontWeight: 700, textTransform: "uppercase" }}>
                  Yearly Deliverables
                </TableCell>
                <TableCell sx={{ width: { xs: "30%", sm: "25%" }, px: 1, py: 1.25, color: "#fff", fontSize: 9, fontWeight: 700, textTransform: "uppercase" }}>
                  Estimated Expenditure (Rs)
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {yearFields.length ? yearFields.map((row, index) => (
                <TableRow key={row.id}>
                  <TableCell sx={{ px: 0.75, py: 0.75, borderRight: "1px solid #e0e4ea", borderBottom: "1px solid #e0e4ea", fontSize: 11 }}>
                    <Box
                      component="span"
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.75,
                        px: { xs: 0.5, sm: 1 },
                        py: 0.75,
                        border: "1px solid #cfe7d7",
                        borderRadius: 1,
                        bgcolor: "#f0f8f3",
                        color: "#075b35",
                        fontSize: { xs: 10, sm: 11 },
                        fontWeight: 700,
                        lineHeight: 1,
                        whiteSpace: "nowrap"
                      }}
                    >
                      <Box component="span" sx={{ display: { xs: "none", sm: "inline-flex" } }}>
                        <CalendarDays size={14} aria-hidden="true" />
                      </Box>
                      {row.financialYear}
                    </Box>
                    <input type="hidden" {...register(`objectivesFunding.yearWiseExpenditures.${index}.financialYear`)} />
                  </TableCell>
                  <TableCell sx={{ p: 0.75, borderRight: "1px solid #e0e4ea", borderBottom: "1px solid #e0e4ea" }}>
                    <Controller
                      name={`objectivesFunding.yearWiseExpenditures.${index}.yearlyDeliverables`}
                      control={control}
                      rules={{ validate: (value) => (typeof value === "string" && Boolean(value.trim())) || "Yearly deliverables are required." }}
                      render={({ field, fieldState: { error } }) => (
                        <TextField
                          {...field}
                          placeholder="Enter yearly deliverables"
                          fullWidth
                          size="small"
                          multiline
                          minRows={2}
                          sx={inputSx}
                          error={Boolean(error)}
                          helperText={error?.message}
                          slotProps={{ htmlInput: { ...textFieldSlotProps.htmlInput, "aria-label": `Yearly deliverables for ${row.financialYear}` } }}
                          value={field.value ?? ""}
                          onChange={(event) => {
                            yearlyEditedFieldsRef.current.add(`${row.financialYear}.yearlyDeliverables`);
                            field.onChange(event.target.value);
                          }}
                        />
                      )}
                    />
                  </TableCell>
                  <TableCell sx={{ p: 0.75, borderBottom: "1px solid #e0e4ea" }}>
                    <Controller
                      name={`objectivesFunding.yearWiseExpenditures.${index}.expenditure`}
                      control={control}
                      rules={{
                        required: "Expenditure is required.",
                        min: { value: 0, message: "Expenditure cannot be negative." }
                      }}
                      render={({ field, fieldState: { error } }) => (
                        <TextField
                          {...field}
                          type="number"
                          placeholder="Enter amount"
                          fullWidth
                          size="small"
                          sx={inputSx}
                          error={Boolean(error)}
                          helperText={error?.message}
                          slotProps={{ htmlInput: { min: 0, step: "any", "aria-label": `Expenditure for ${row.financialYear}` } }}
                          value={field.value ?? ""}
                          onChange={(event) => {
                            yearlyEditedFieldsRef.current.add(`${row.financialYear}.expenditure`);
                            field.onChange(event.target.value === "" ? "" : Number(event.target.value));
                          }}
                        />
                      )}
                    />
                  </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={3} sx={{ py: 1.25, color: "#65758b", fontSize: 11 }}>
                    Enter the Date of Proposal and Expected Completion Date in Section 3 to generate financial years.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {errors?.objectivesFunding?.yearWiseExpenditures?.message && (
          <FormHelperText error>{errors.objectivesFunding.yearWiseExpenditures.message}</FormHelperText>
        )}
        <Box sx={{ mt: 2.5, display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
          <DescriptionList
            label="6.2 National Importance"
            name="nationalImportance"
            baseName="objectivesFunding"
            fields={nationalFields}
            append={appendNational}
            remove={removeNational}
            register={register}
            errors={errors}
            placeholder="Describe national importance"
            slotProps={textFieldSlotProps}
          />
          <DescriptionList
            label="6.3 International Importance"
            name="internationalFootprints"
            baseName="objectivesFunding"
            fields={internationalFields}
            append={appendInternational}
            remove={removeInternational}
            register={register}
            errors={errors}
            placeholder="Describe international impact"
            slotProps={textFieldSlotProps}
          />
        </Box>
      </Paper>

    </>
  );
}

export default ObjectivesFundingStep;
