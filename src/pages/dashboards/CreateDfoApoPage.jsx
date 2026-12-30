import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import RemoveIcon from "@mui/icons-material/Remove";
import { apiUrls } from "../../api/urls";
import { useMajorObjectives } from "../../features/scheme-proposal/useMajorObjectives";

const green = "#0b503b";
const unitOptions = ["Hectare", "Kilometer", "Cubic Meter", "Square Meter", "Number", "Kg/MTs", "RMT"];
const targetInputSx = {
  minWidth: 52,
  "& .MuiInputBase-root": { height: 30, bgcolor: "#fff", fontSize: 11 },
  "& .MuiInputBase-input": { px: 0.75, py: 0.5, textAlign: "center" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#d8e0dc" }
};
const textInputSx = {
  minWidth: 72,
  "& .MuiInputBase-root": { height: 32, bgcolor: "#fff", fontSize: 11 },
  "& .MuiInputBase-input": { px: 1, py: 0.75 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#d8e0dc" }
};
const menuItemSx = { fontSize: 11, minHeight: 32 };

const createTarget = () => ({ physical: "0" });

function numericValue(value) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function financialTargetFor(unit, physicalTarget) {
  return String(Number((numericValue(unit) * numericValue(physicalTarget)).toFixed(2)));
}

function mapOptions(items, nameKey, childrenKey, mapChildren) {
  if (!Array.isArray(items)) throw new Error("The proposed state APO API returned unexpected data.");
  const ids = new Set();
  return items.map((item) => {
    if (item?.id == null || !String(item.id).trim() || typeof item[nameKey] !== "string" || !item[nameKey].trim()) {
      throw new Error("The proposed state APO API returned an invalid option.");
    }
    const id = String(item.id);
    if (ids.has(id)) throw new Error("The proposed state APO API returned duplicate option IDs.");
    ids.add(id);
    return {
      id,
      name: item[nameKey],
      ...(childrenKey ? { [childrenKey]: mapChildren(item[childrenKey] ?? []) } : {})
    };
  });
}

function findSelection(options, name, selectedId) {
  const selected = options.find((option) => option.id === selectedId && option.name === name);
  if (selected) return selected;
  const matching = options.filter((option) => option.name === name);
  return matching.length === 1 ? matching[0] : undefined;
}

function ProposalField({ selected, name, options, placeholder, label, onChange, disabled, sx }) {
  return (
    <TextField
      select
      size="small"
      fullWidth
      value={selected?.id ?? ""}
      onChange={onChange}
      disabled={disabled}
      slotProps={{
        select: {
          displayEmpty: true,
          inputProps: { "aria-label": label },
          renderValue: () => selected?.name || (name ? `${name} (select from proposal)` : placeholder)
        }
      }}
      sx={{ ...textInputSx, ...sx }}
    >
      <MenuItem value="" sx={menuItemSx}>{placeholder}</MenuItem>
      {options.map((option) => <MenuItem key={option.id} value={option.id} sx={menuItemSx}>{option.name}</MenuItem>)}
    </TextField>
  );
}

function UnitTypeField({ value, onChange, label }) {
  return (
    <TextField
      select
      size="small"
      fullWidth
      value={value || ""}
      onChange={onChange}
      slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": label } } }}
      sx={{ ...textInputSx, minWidth: 130 }}
    >
      <MenuItem value="" sx={menuItemSx}>Select unit</MenuItem>
      {value && !unitOptions.includes(value) && <MenuItem value={value} sx={menuItemSx}>{value}</MenuItem>}
      {unitOptions.map((option) => <MenuItem key={option} value={option} sx={menuItemSx}>{option}</MenuItem>)}
    </TextField>
  );
}

function TargetCells({ targets, years, unit, onChange }) {
  const safeTargets = years.map((_, index) => targets[index] || createTarget());
  const calculatedTargets = safeTargets.map((target) => ({
    ...target,
    financial: target.financial ?? financialTargetFor(unit, target.physical)
  }));
  return (
    <>
      {safeTargets.flatMap((target, index) => [
        <TableCell key={`${index}-physical`} sx={{ width: 64, minWidth: 64, p: 0.5, borderColor: "#dce5e0" }}>
          <TextField
            type="number"
            size="small"
            value={target.physical}
            onChange={(event) => onChange(index, "physical", event.target.value)}
            slotProps={{ htmlInput: { min: 0, step: "any", "aria-label": `${years[index]} physical target` } }}
            sx={targetInputSx}
          />
        </TableCell>,
        <TableCell key={`${index}-financial`} sx={{ width: 64, minWidth: 64, p: 0.5, borderColor: "#dce5e0" }}>
          <TextField
            type="number"
            size="small"
            value={calculatedTargets[index].financial}
            slotProps={{
              input: { readOnly: true },
              htmlInput: { "aria-label": `${years[index]} calculated financial target` }
            }}
            sx={{
              ...targetInputSx,
              "& .MuiInputBase-root": { ...targetInputSx["& .MuiInputBase-root"], bgcolor: "#f1f4f2" }
            }}
          />
        </TableCell>
      ])}
    </>
  );
}

function ActivityRows({
  component,
  activity,
  selectedComponent,
  selectedIds,
  componentIndex,
  activityIndex,
  years,
  onActivityNameChange,
  onSelectionChange,
  onAddSubActivity,
  onRemoveActivity,
  onSubActivityFieldChange,
  onSubActivityTargetChange,
  onRemoveSubActivity
}) {
  const activityOptions = selectedComponent?.activities ?? [];
  const selectedActivity = findSelection(activityOptions, activity.name, selectedIds[`activity:${activity.id}`]);
  return (
    <>
      <TableRow sx={{ bgcolor: "#fff4d8" }}>
        <TableCell sx={{ borderColor: "#f0e2bd", borderLeft: "5px solid #e5a317", textAlign: "center", color: "#8d6810", fontSize: 11, fontWeight: 700 }}>
          {componentIndex + 1}.{activityIndex + 1}
        </TableCell>
        <TableCell colSpan={years.length * 2 + 4} sx={{ p: 0.5, borderColor: "#f0e2bd" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
            <ProposalField
              selected={selectedActivity}
              name={activity.name}
              options={activityOptions}
              placeholder="Select Activity"
              label={`Component ${componentIndex + 1} activity ${activityIndex + 1}`}
              disabled={!selectedComponent}
              onChange={(event) => {
                const selected = activityOptions.find((option) => option.id === event.target.value);
                if (selected?.id === selectedActivity?.id) return;
                onSelectionChange({
                  [`activity:${activity.id}`]: selected?.id,
                  ...Object.fromEntries(activity.subActivities.map((subActivity) => [`sub:${subActivity.id}`, undefined]))
                });
                onActivityNameChange(selected?.name ?? "");
                activity.subActivities.forEach((subActivity) => onSubActivityFieldChange(component.id, subActivity.id, "name", ""));
              }}
              sx={{ width: { xs: "100%", sm: 390 } }}
            />
            <Button
              type="button"
              onClick={onAddSubActivity}
              startIcon={<AddIcon />}
              variant="outlined"
              size="small"
              sx={{ alignSelf: { xs: "flex-start", sm: "center" }, borderColor: "#75ae90", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 10, whiteSpace: "nowrap" }}
            >
              Add Sub Activity
            </Button>
          </Stack>
        </TableCell>
        <TableCell sx={{ p: 0.25, borderColor: "#f0e2bd", textAlign: "center" }}>
          <IconButton aria-label={`Remove activity ${activityIndex + 1}`} onClick={onRemoveActivity} size="small" sx={{ color: "#d64c51", bgcolor: "#ffe0e0", "&:hover": { bgcolor: "#ffd1d1" } }}>
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
        </TableCell>
      </TableRow>
      {activity.subActivities.map((subActivity, subActivityIndex) => (
        <TableRow key={subActivity.id} sx={{ bgcolor: "#eaf3fb" }}>
          <TableCell sx={{ borderColor: "#d6e5f1", borderLeft: "5px solid #397eaf", textAlign: "center", color: "#3479a8", fontSize: 11, fontWeight: 700 }}>
            {componentIndex + 1}.{activityIndex + 1}.{subActivityIndex + 1}
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <ProposalField
              selected={findSelection(selectedActivity?.subActivities ?? [], subActivity.name, selectedIds[`sub:${subActivity.id}`])}
              name={subActivity.name}
              options={selectedActivity?.subActivities ?? []}
              placeholder="Select Sub Activity"
              label={`Component ${componentIndex + 1} activity ${activityIndex + 1} sub activity ${subActivityIndex + 1}`}
              disabled={!selectedActivity}
              onChange={(event) => {
                const selected = selectedActivity?.subActivities.find((option) => option.id === event.target.value);
                onSelectionChange({ [`sub:${subActivity.id}`]: selected?.id });
                onSubActivityFieldChange(component.id, subActivity.id, "name", selected?.name ?? "");
              }}
            />
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <UnitTypeField
              value={subActivity.unitType}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "unitType", event.target.value)}
              label={`Component ${componentIndex + 1} activity ${activityIndex + 1} sub activity ${subActivityIndex + 1} unit`}
            />
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <TextField
              type="number"
              size="small"
              fullWidth
              placeholder="Rate"
              value={subActivity.unit}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "unit", event.target.value)}
              slotProps={{ htmlInput: { min: 0, step: "any" } }}
              sx={textInputSx}
            />
          </TableCell>
          <TargetCells
            targets={subActivity.targets}
            years={years}
            unit={subActivity.unit}
            onChange={(yearIndex, field, value) => onSubActivityTargetChange(component.id, subActivity.id, yearIndex, field, value)}
          />
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <TextField
              size="small"
              fullWidth
              placeholder="Enter justification"
              value={subActivity.justification}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "justification", event.target.value)}
              sx={textInputSx}
            />
          </TableCell>
          <TableCell sx={{ p: 0.25, borderColor: "#d6e5f1", textAlign: "center" }}>
            <IconButton aria-label={`Remove sub activity ${subActivityIndex + 1}`} onClick={() => onRemoveSubActivity(component.id, subActivity.id)} size="small" sx={{ border: "1px solid #ef777b", borderRadius: 1, color: "#e4575c", "&:hover": { bgcolor: "#fff0f0" } }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function CreateDfoApoPage({
  years,
  components,
  isLoadingApo,
  loadError,
  isSubmitting,
  submitError,
  addYear,
  removeYear,
  updateComponentField,
  updateTarget,
  updateActivityName,
  addSubActivity,
  removeActivity,
  updateSubActivityField,
  removeSubActivity,
  addActivity,
  addComponent,
  removeComponent,
  handleSubmitApo
}) {
  const [searchParams] = useSearchParams();
  const schemeId = searchParams.get("schemeId");
  const { objectives, objectivesLoading, objectivesError, retryObjectives } = useMajorObjectives(schemeId);
  const [proposal, setProposal] = useState({ schemeId: null, options: [], error: "" });
  const [selectionState, setSelectionState] = useState({ schemeId: null, ids: {} });
  const [selectionError, setSelectionError] = useState("");
  const selectedIds = selectionState.schemeId === schemeId ? selectionState.ids : {};
  const isLoadingProposal = proposal.schemeId !== schemeId;
  const proposedComponents = isLoadingProposal ? [] : proposal.options;

  useEffect(() => {
    const controller = new AbortController();
    const loadProposal = async () => {
      try {
        const token = sessionStorage.getItem("campaJwt")?.trim();
        if (!schemeId || !token || token.toLowerCase() === "authenticated") {
          throw new Error("A scheme ID and valid session are required to load proposed components.");
        }
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.fetchProposedStateApo(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });
        if (!response.ok) {
          const message = await response.text();
          throw new Error(message || `Failed to load proposed components (status ${response.status}).`);
        }
        const data = await response.json();
        const options = mapOptions(data?.components, "componentName", "activities", (activities) =>
          mapOptions(activities, "activityName", "subActivities", (subActivities) =>
            mapOptions(subActivities, "subActivityName")
          )
        );
        if (!controller.signal.aborted) setProposal({ schemeId, options, error: "" });
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Error loading proposed state APO:", error);
          setProposal({
            schemeId,
            options: [],
            error: error instanceof Error ? error.message : "Failed to load proposed components."
          });
        }
      }
    };
    loadProposal();
    return () => controller.abort();
  }, [schemeId]);

  const updateSelections = (changes) => {
    setSelectionState((current) => ({
      schemeId,
      ids: { ...(current.schemeId === schemeId ? current.ids : {}), ...changes }
    }));
    setSelectionError("");
  };

  const submitWithSelections = () => {
    const missingSelection = components.some((component) => {
      const selectedComponent = findSelection(proposedComponents, component.name, selectedIds[`component:${component.id}`]);
      return !selectedComponent || component.activities.some((activity) => {
        const selectedActivity = findSelection(selectedComponent.activities, activity.name, selectedIds[`activity:${activity.id}`]);
        return !selectedActivity || activity.subActivities.some((subActivity) => (
          !findSelection(selectedActivity.subActivities, subActivity.name, selectedIds[`sub:${subActivity.id}`])
        ));
      });
    });
    if (missingSelection) {
      setSelectionError("Select a proposed component, activity and sub activity for each corresponding row.");
      return;
    }
    setSelectionError("");
    handleSubmitApo();
  };

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.5, md: 2.5 },
        border: "1px solid #e1e9e3",
        borderRadius: 2.5,
        bgcolor: "#fff",
        boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
      }}
    >
      <Box sx={{ mb: 1.75, pb: 1.5, borderBottom: "1px solid #e4ebe6" }}>
        <Typography component="h2" sx={{ color: green, fontSize: 22, fontWeight: 800, lineHeight: 1.25 }}>
          Annual Plan Operation
        </Typography>
        <Typography sx={{ mt: 0.5, color: "#66736c", fontSize: 13 }}>
          Select components, activities and sub activities, then enter their year-wise targets for the annual plan operation.
        </Typography>
      </Box>

      <Stack spacing={1.75}>
        {isLoadingApo && <Alert severity="info">Loading annual plan operation...</Alert>}
        {loadError && <Alert severity="error">{loadError}</Alert>}
        {isLoadingProposal && <Alert severity="info">Loading proposed components...</Alert>}
        {!isLoadingProposal && proposal.error && <Alert severity="error">{proposal.error}</Alert>}
        {!isLoadingProposal && !proposal.error && proposedComponents.length === 0 && (
          <Alert severity="warning">No proposed components are available for this scheme.</Alert>
        )}
        {objectivesLoading && <Alert severity="info">Loading major objectives...</Alert>}
        {objectivesError && (
          <Alert severity="error" action={<Button type="button" color="inherit" size="small" onClick={retryObjectives}>Retry</Button>}>
            Unable to load major objectives: {objectivesError}
          </Alert>
        )}
        {!objectivesLoading && !objectivesError && objectives.length === 0 && <Alert severity="info">No major objectives are available for this scheme.</Alert>}
        {components.map((component, componentIndex) => {
          const selectedComponent = findSelection(proposedComponents, component.name, selectedIds[`component:${component.id}`]);
          return (
            <Paper
              key={component.id}
              variant="outlined"
              sx={{ overflow: "hidden", borderColor: "#1a6048", borderRadius: 2, bgcolor: "#eff6f2" }}
            >
              <Box sx={{ px: 2, py: 1, bgcolor: green, color: "#fff", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Objective{componentIndex + 1} : </Typography>
                <TextField
                  select
                  size="small"
                  value={component.majorObjective}
                  onChange={(event) => updateComponentField(component.id, "majorObjective", event.target.value)}
                  disabled={objectivesLoading || Boolean(objectivesError)}
                  slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": `Objective ${componentIndex + 1}` } } }}
                  sx={{ ...textInputSx, width: { xs: "100%", sm: 300 } }}
                >
                  <MenuItem value="" sx={menuItemSx}>Select major objective</MenuItem>
                  {component.majorObjective && !objectives.some((objective) => objective.majorObjective === component.majorObjective) && (
                    <MenuItem value={component.majorObjective} sx={menuItemSx}>{component.majorObjective} (unavailable)</MenuItem>
                  )}
                  {objectives.map((objective) => (
                    <MenuItem key={objective.objectiveId} value={objective.majorObjective} sx={menuItemSx}>{objective.majorObjective}</MenuItem>
                  ))}
                </TextField>
              </Box>

              <Box sx={{ p: { xs: 1.25, md: 1.75 } }}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" },
                    alignItems: { xs: "stretch", md: "center" },
                    columnGap: 1,
                    rowGap: 1,
                    mb: 0,
                    width: "100%"
                  }}
                >
                  <Box>
                    <Typography sx={{ color: green, fontSize: 15, fontWeight: 800 }}>
                      Component, Activities &amp; Sub Activities
                    </Typography>
                    <Typography sx={{ color: "#64736b", fontSize: 11.5 }}>
                      Enter year-wise targets for the component, then add its activities and sub activities with their targets.
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="flex-end"
                    spacing={1}
                    sx={{ justifySelf: "end" }}
                  >
                    <Typography sx={{ color: "#68766f", fontSize: 11 }}>Years: {years.length}</Typography>
                    <IconButton
                      type="button"
                      aria-label="Remove last added year"
                      title="Remove last added year"
                      onClick={removeYear}
                      disabled={years.length <= 1}
                      size="small"
                      sx={{
                        width: 28,
                        height: 28,
                        border: "1px solid #d5e0da",
                        borderRadius: 1,
                        color: "#a33c3c",
                        "&:hover": { bgcolor: "#fff1f1" },
                        "&.Mui-disabled": { color: "#b8c2bd" }
                      }}
                    >
                      <RemoveIcon fontSize="small" />
                    </IconButton>
                    <Button
                      type="button"
                      onClick={addYear}
                      startIcon={<AddIcon />}
                      variant="contained"
                      size="small"
                      sx={{ minHeight: 28, height: 28, px: 1.25, py: 0.25, bgcolor: green, textTransform: "none", fontSize: 11, "&:hover": { bgcolor: "#073c2c" } }}
                    >
                      Add Year
                    </Button>
                    <IconButton
                      type="button"
                      aria-label={`Remove component ${componentIndex + 1}`}
                      title={`Remove component ${componentIndex + 1}`}
                      onClick={() => removeComponent(component.id)}
                      size="small"
                      sx={{ color: "#d64c51", "&:hover": { bgcolor: "#fff1f1" } }}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Box>

                <TableContainer sx={{ width: "100%", maxWidth: "100%", minWidth: 0, borderRadius: 0.75, bgcolor: "#fff", overflowX: "auto" }}>
                  <Table
                    size="small"
                    sx={{
                      minWidth: 900,
                      "& .MuiTableHead-root .MuiTableCell-root": {
                        borderRight: "1px solid rgba(255,255,255,0.5)",
                        borderBottom: "1px solid rgba(255,255,255,0.5)"
                      }
                    }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell rowSpan={2} sx={{ width: 42, minWidth: 42, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          S. No.
                        </TableCell>
                        <TableCell rowSpan={2} sx={{ minWidth: 250, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          Component / Activity /<br /> Sub Activity
                        </TableCell>
                        <TableCell rowSpan={2} sx={{ width: 130, minWidth: 130, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          Unit
                        </TableCell>
                        <TableCell rowSpan={2} sx={{ width: 80, minWidth: 80, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          Rate per Unit
                        </TableCell>
                        {years.map((year) => (
                          <TableCell key={year} colSpan={2} sx={{ textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                            Year {year}
                          </TableCell>
                        ))}
                        <TableCell rowSpan={2} sx={{ minWidth: 190, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          Remarks
                        </TableCell>
                        <TableCell rowSpan={2} sx={{ width: 52, minWidth: 52, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                          Action
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        {years.flatMap((year) => [
                          <TableCell key={`${year}-physical`} sx={{ width: 64, minWidth: 64, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 9, fontWeight: 700, lineHeight: 1.2 }}>
                            Physical<br />Target
                          </TableCell>,
                          <TableCell key={`${year}-financial`} sx={{ width: 64, minWidth: 64, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 9, fontWeight: 700, lineHeight: 1.2 }}>
                            Financial Target<br />(INR)
                          </TableCell>
                        ])}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      <TableRow sx={{ bgcolor: "#dcefe5" }}>
                        <TableCell sx={{ borderColor: "#d1e4d9", textAlign: "center", fontSize: 11, fontWeight: 700 }}>
                          {componentIndex + 1}
                        </TableCell>
                        <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                          <ProposalField
                            selected={selectedComponent}
                            name={component.name}
                            options={proposedComponents}
                            placeholder="Select Component"
                            label={`Component ${componentIndex + 1}`}
                            disabled={isLoadingProposal || Boolean(proposal.error)}
                            onChange={(event) => {
                              const selected = proposedComponents.find((option) => option.id === event.target.value);
                              if (selected?.id === selectedComponent?.id) return;
                              updateSelections({
                                [`component:${component.id}`]: selected?.id,
                                ...Object.fromEntries(component.activities.flatMap((activity) => [
                                  [`activity:${activity.id}`, undefined],
                                  ...activity.subActivities.map((subActivity) => [`sub:${subActivity.id}`, undefined])
                                ]))
                              });
                              updateComponentField(component.id, "name", selected?.name ?? "");
                              component.activities.forEach((activity) => {
                                updateActivityName(component.id, activity.id, "");
                                activity.subActivities.forEach((subActivity) => updateSubActivityField(component.id, subActivity.id, "name", ""));
                              });
                            }}
                          />
                        </TableCell>
                        <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                          <UnitTypeField
                            value={component.unitType}
                            onChange={(event) => updateComponentField(component.id, "unitType", event.target.value)}
                            label={`Component ${componentIndex + 1} unit`}
                          />
                        </TableCell>
                        <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                          <TextField
                            type="number"
                            size="small"
                            fullWidth
                            placeholder="Rate"
                            value={component.unit}
                            onChange={(event) => updateComponentField(component.id, "unit", event.target.value)}
                            slotProps={{ htmlInput: { min: 0, step: "any" } }}
                            sx={textInputSx}
                          />
                        </TableCell>
                        <TargetCells
                          targets={component.targets}
                          years={years}
                          unit={component.unit}
                          onChange={(yearIndex, field, value) => updateTarget(component.id, null, yearIndex, field, value)}
                        />
                        <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                          <TextField
                            size="small"
                            fullWidth
                            placeholder="Enter justification"
                            value={component.justification}
                            onChange={(event) => updateComponentField(component.id, "justification", event.target.value)}
                            sx={textInputSx}
                          />
                        </TableCell>
                        <TableCell sx={{ borderColor: "#d1e4d9" }} />
                      </TableRow>

                      {component.activities.map((activity, activityIndex) => (
                        <ActivityRows
                          key={activity.id}
                          component={component}
                          activity={activity}
                          selectedComponent={selectedComponent}
                          selectedIds={selectedIds}
                          componentIndex={componentIndex}
                          activityIndex={activityIndex}
                          years={years}
                          onActivityNameChange={(value) => updateActivityName(component.id, activity.id, value)}
                          onSelectionChange={updateSelections}
                          onAddSubActivity={() => addSubActivity(component.id, activity.id)}
                          onRemoveActivity={() => removeActivity(component.id, activity.id)}
                          onSubActivityFieldChange={updateSubActivityField}
                          onSubActivityTargetChange={updateTarget}
                          onRemoveSubActivity={removeSubActivity}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                <Button
                  type="button"
                  onClick={() => addActivity(component.id)}
                  startIcon={<AddIcon />}
                  variant="outlined"
                  size="small"
                  sx={{ mt: 1, borderColor: "#71ad91", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 11, "&:hover": { borderColor: green, bgcolor: "#f4faf6" } }}
                >
                  Add Activity
                </Button>
              </Box>
            </Paper>
          );
        })}
      </Stack>

      <Button
        type="button"
        onClick={addComponent}
        fullWidth
        startIcon={<AddIcon sx={{ fontSize: "22px !important" }} />}
        sx={{
          mt: 1.75,
          minHeight: 58,
          border: "1px dashed #28936a",
          borderRadius: 2,
          bgcolor: "#f5faf7",
          color: green,
          fontSize: 14,
          fontWeight: 700,
          textTransform: "none",
          "&:hover": { border: "1px dashed #16764e", bgcolor: "#edf7f1" }
        }}
      >
        Add Another Component
      </Button>

      {submitError && <Alert severity="error" sx={{ mt: 1.5 }}>{submitError}</Alert>}
      {selectionError && <Alert severity="error" sx={{ mt: 1.5 }}>{selectionError}</Alert>}

      <Stack direction="row" sx={{ mt: 2.25, width: "100%", justifyContent: "flex-end" }}>
        <Button
          type="button"
          onClick={submitWithSelections}
          disabled={isSubmitting || isLoadingApo || isLoadingProposal || Boolean(proposal.error) || proposedComponents.length === 0}
          variant="contained"
          sx={{ bgcolor: green, textTransform: "none", fontSize: 12, fontWeight: 700, "&:hover": { bgcolor: "#073c2c" } }}
        >
          {isSubmitting ? "Submitting..." : "Submit"}
        </Button>
      </Stack>
    </Paper>
  );
}

export default CreateDfoApoPage;
