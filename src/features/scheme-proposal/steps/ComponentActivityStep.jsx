import { forwardRef, Fragment, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import RemoveIcon from "@mui/icons-material/Remove";
import { apiUrls } from "../../../api/urls";
import { useMajorObjectives } from "../useMajorObjectives";

const green = "#0b503b";
const unitTypes = ["Hectare", "Kilometer", "Square Meter", "Cubic Meter", "Number", "Kg/MTs", "RMT"];
const menuItemSx = { fontSize: 11 };
const textInputSx = {
  minWidth: 72,
  "& .MuiInputBase-root": { height: 32, bgcolor: "#fff", fontSize: 11 },
  "& .MuiInputBase-input": { px: 1, py: 0.75 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#d8e0dc" }
};
const targetInputSx = {
  minWidth: 0,
  width: "100%",
  "& .MuiInputBase-root": { height: 30, bgcolor: "#fff", fontSize: 11 },
  "& .MuiInputBase-input": { px: 0.75, py: 0.5, textAlign: "center" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#d8e0dc" }
};
const tableHeaderSx = {
  px: 1,
  py: 1.25,
  bgcolor: green,
  color: "#fff",
  borderRight: "1px solid rgba(255,255,255,0.5)",
  borderBottom: "1px solid rgba(255,255,255,0.5)",
  textAlign: "center",
  fontSize: 10,
  fontWeight: 700,
  lineHeight: 1.25,
  whiteSpace: "nowrap"
};
const createTarget = () => ({ physical: "0" });
const createSubActivity = (id, yearCount) => ({
  id, name: "", unit: "", unitType: "", justification: "",
  targets: Array.from({ length: yearCount }, createTarget)
});
const createActivity = (id) => ({ id, name: "", subActivities: [] });
const createComponent = (id, yearCount) => ({
  id, name: "", majorObjective: "", unit: "", unitType: "", justification: "",
  targets: Array.from({ length: yearCount }, createTarget),
  activities: []
});

function numericValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function financialTargetFor(unit, physical) {
  return String(Number((numericValue(unit) * numericValue(physical)).toFixed(2)));
}

function buildAnnualPlanPayload(years, components) {
  const targetsFor = (row) => years.map((yearNumber, index) => ({
    yearNumber,
    physicalTarget: numericValue(row.targets[index].physical),
    financialTarget: Number(financialTargetFor(row.unit, row.targets[index].physical))
  }));
  return {
    years: years.map((yearNumber) => ({ yearNumber, yearLabel: `Year ${yearNumber}` })),
    components: components.map((component, componentIndex) => ({
      componentName: component.name.trim(),
      majorObjective: component.majorObjective,
      unit: component.unit.trim(),
      unitType: String(component.unitType ?? ""),
      justification: component.justification.trim(),
      displayOrder: componentIndex + 1,
      targets: targetsFor(component),
      activities: component.activities.map((activity, activityIndex) => ({
        activityName: activity.name.trim(),
        displayOrder: activityIndex + 1,
        subActivities: activity.subActivities.map((sub, subIndex) => ({
          subActivityName: sub.name.trim(),
          unit: sub.unit.trim(),
          unitType: String(sub.unitType ?? ""),
          justification: sub.justification.trim(),
          displayOrder: subIndex + 1,
          targets: targetsFor(sub)
        }))
      }))
    }))
  };
}

function mapApoResponse(data, activityLabel) {
  const apiName = `${activityLabel} Activities API`;
  if (!data || !Array.isArray(data.years) || !Array.isArray(data.components)) {
    throw new Error(`The ${apiName} returned unexpected data.`);
  }
  const years = data.years.map((year) => Number(year.yearNumber)).sort((a, b) => a - b);
  if (years.some((year, index) => !Number.isSafeInteger(year) || year !== index + 1)) {
    throw new Error(`The ${apiName} returned invalid years.`);
  }
  if (!years.length && data.components.length) {
    throw new Error(`The ${apiName} returned components without years.`);
  }

  const ordered = (items) => [...items].sort((a, b) => Number(a.displayOrder) - Number(b.displayOrder));
  const mapRow = (row) => {
    if (!Array.isArray(row.targets)) {
      throw new Error(`The ${apiName} returned missing targets.`);
    }
    const unitType = String(row.unitType ?? "").trim();
    const rawUnit = String(row.unit ?? "").trim();
    const prefix = unitType && rawUnit.endsWith(unitType) ? rawUnit.slice(0, -unitType.length) : "";
    const unit = prefix && /\s$/.test(prefix) ? prefix.trim() : rawUnit;
    if (unit.trim() && (!Number.isFinite(Number(unit)) || Number(unit) < 0)) {
      throw new Error(`The ${apiName} returned an invalid rate.`);
    }
    return {
      unit,
      unitType,
      justification: String(row.justification ?? ""),
      targets: years.map((year) => {
        const target = row.targets.find((item) => Number(item.yearNumber) === year);
        if (!target || target.physicalTarget == null || !Number.isFinite(Number(target.physicalTarget)) || Number(target.physicalTarget) < 0) {
          throw new Error(`The ${apiName} returned invalid physical targets.`);
        }
        if (target.financialTarget == null || !Number.isFinite(Number(target.financialTarget))
          || Math.abs(Number(target.financialTarget) - Number(financialTargetFor(unit, target.physicalTarget))) > 0.005) {
          throw new Error("A saved financial target does not match the calculated value.");
        }
        return { physical: String(target.physicalTarget) };
      })
    };
  };
  return {
    years: years.length ? years : [1],
    components: ordered(data.components).map((component, componentIndex) => {
      if (!Array.isArray(component.activities)) {
        throw new Error(`The ${apiName} returned invalid activities.`);
      }
      if (component.majorObjective != null && typeof component.majorObjective !== "string") {
        throw new Error(`The ${apiName} returned an invalid major objective.`);
      }
      return {
        ...mapRow(component),
        id: `state-loaded-component-${componentIndex}`,
        name: String(component.componentName ?? ""),
        majorObjective: component.majorObjective ?? "",
        activities: ordered(component.activities).map((activity, activityIndex) => {
          if (!Array.isArray(activity.subActivities)) {
            throw new Error(`The ${apiName} returned invalid sub-activities.`);
          }
          return {
            id: `state-loaded-activity-${componentIndex}-${activityIndex}`,
            name: String(activity.activityName ?? ""),
            subActivities: ordered(activity.subActivities).map((sub, subIndex) => ({
              ...mapRow(sub),
              id: `state-loaded-sub-${componentIndex}-${activityIndex}-${subIndex}`,
              name: String(sub.subActivityName ?? "")
            }))
          };
        })
      };
    })
  };
}

function UnitTypeField({ value, onChange, label }) {
  return (
    <TextField
      select
      size="small"
      fullWidth
      value={value}
      onChange={onChange}
      slotProps={{ select: { displayEmpty: true, inputProps: { "aria-label": label } } }}
      sx={{ ...textInputSx, minWidth: 130 }}
    >
      <MenuItem value="" sx={menuItemSx}>Select unit</MenuItem>
      {value && !unitTypes.includes(value) && <MenuItem value={value} sx={menuItemSx}>{value}</MenuItem>}
      {unitTypes.map((unitType) => <MenuItem key={unitType} value={unitType} sx={menuItemSx}>{unitType}</MenuItem>)}
    </TextField>
  );
}

function TargetCells({ targets, years, unit, onChange }) {
  const safeTargets = years.map((_, index) => targets[index] || createTarget());
  return safeTargets.flatMap((target, index) => [
    <TableCell key={`${index}-physical`} sx={{ width: 64, minWidth: 64, p: 0.5, borderColor: "#dce5e0" }}>
      <TextField
        size="small"
        value={target.physical}
        onChange={(event) => onChange(index, event.target.value)}
        slotProps={{ htmlInput: { min: 0, step: "any", "aria-label": `${years[index]} physical target` } }}
        sx={targetInputSx}
      />
    </TableCell>,
    <TableCell key={`${index}-financial`} sx={{ width: 64, minWidth: 64, p: 0.5, borderColor: "#dce5e0" }}>
      <TextField
        type="number"
        size="small"
        value={financialTargetFor(unit, target.physical)}
        slotProps={{ input: { readOnly: true }, htmlInput: { "aria-label": `${years[index]} calculated financial target` } }}
        sx={{ ...targetInputSx, "& .MuiInputBase-root": { ...targetInputSx["& .MuiInputBase-root"], bgcolor: "#f1f4f2" } }}
      />
    </TableCell>
  ]);
}

const AnnualPlanForm = forwardRef(function AnnualPlanForm({ type, schemeId, isSaving, onSavingChange, objectives, objectivesLoading, objectivesError }, ref) {
  const activityLabel = type === "central" ? "Central" : "State";
  const [years, setYears] = useState([1]);
  const [components, setComponents] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [loadState, setLoadState] = useState({ schemeId, status: "loading", error: "" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const nextId = useRef(1);
  const submitting = useRef(false);
  const isLoading = loadState.schemeId !== schemeId || loadState.status === "loading";
  const loadError = loadState.schemeId === schemeId ? loadState.error : "";

  useEffect(() => {
    const controller = new AbortController();
    const loadApo = async () => {
      try {
        const selectedSchemeId = Number(schemeId);
        if (!Number.isSafeInteger(selectedSchemeId) || selectedSchemeId <= 0) {
          throw new Error("A valid scheme ID is required.");
        }
        const token = sessionStorage.getItem("campaJwt")?.trim();
        if (!token || token.toLowerCase() === "authenticated") {
          throw new Error("Your session is missing an access token. Please sign in again.");
        }
        const fetchUrl = type === "central"
          ? apiUrls.fetchProposedCentralApo(selectedSchemeId)
          : apiUrls.fetchProposedStateApo(selectedSchemeId);
        const response = await fetch(fetchUrl, {
          headers: { Authorization: /^Bearer\s/i.test(token) ? token : `Bearer ${token}` },
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }
        const data = response.status === 204 ? { years: [], components: [] } : await response.json();
        if (data?.schemeId != null && Number(data.schemeId) !== selectedSchemeId) {
          throw new Error(`The ${activityLabel} Activities API returned data for a different scheme.`);
        }
        const mapped = mapApoResponse(data, activityLabel);
        if (controller.signal.aborted) return;
        setYears(mapped.years);
        setComponents(mapped.components);
        setLoadState({ schemeId, status: "ready", error: "" });
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadState({
          schemeId,
          status: "error",
          error: error instanceof Error ? error.message : `Unable to load ${activityLabel} Activities.`
        });
      }
    };
    loadApo();
    return () => controller.abort();
  }, [type, schemeId, loadAttempt, activityLabel]);

  const updateComponent = (componentId, update) => {
    setComponents((current) => current.map((component) => component.id === componentId ? update(component) : component));
  };
  const updateField = (componentId, field, value, subActivityId = null) => {
    updateComponent(componentId, (component) => {
      if (!subActivityId) return { ...component, [field]: value };
      return {
        ...component,
        activities: component.activities.map((activity) => ({
          ...activity,
          subActivities: activity.subActivities.map((sub) => sub.id === subActivityId ? { ...sub, [field]: value } : sub)
        }))
      };
    });
  };
  const updateTarget = (componentId, subActivityId, yearIndex, value) => {
    updateComponent(componentId, (component) => {
      const updateTargets = (targets) => targets.map((target, index) => index === yearIndex ? { ...target, physical: value } : target);
      if (!subActivityId) return { ...component, targets: updateTargets(component.targets) };
      return {
        ...component,
        activities: component.activities.map((activity) => ({
          ...activity,
          subActivities: activity.subActivities.map((sub) => (
            sub.id === subActivityId ? { ...sub, targets: updateTargets(sub.targets) } : sub
          ))
        }))
      };
    });
  };
  const addYear = () => {
    setYears((current) => [...current, current.length + 1]);
    setComponents((current) => current.map((component) => ({
      ...component,
      targets: [...component.targets, createTarget()],
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((sub) => ({ ...sub, targets: [...sub.targets, createTarget()] }))
      }))
    })));
  };
  const removeYear = () => {
    if (years.length <= 1) return;
    setYears((current) => current.slice(0, -1));
    setComponents((current) => current.map((component) => ({
      ...component,
      targets: component.targets.slice(0, -1),
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((sub) => ({ ...sub, targets: sub.targets.slice(0, -1) }))
      }))
    })));
  };
  const addComponent = () => setComponents((current) => [
    ...current, createComponent(`${type}-component-${nextId.current++}`, years.length)
  ]);
  const addActivity = (componentId) => updateComponent(componentId, (component) => ({
    ...component,
    activities: [...component.activities, createActivity(`${type}-activity-${nextId.current++}`)]
  }));
  const addSubActivity = (componentId, activityId) => updateComponent(componentId, (component) => ({
    ...component,
    activities: component.activities.map((activity) => activity.id === activityId
      ? { ...activity, subActivities: [...activity.subActivities, createSubActivity(`${type}-sub-${nextId.current++}`, years.length)] }
      : activity)
  }));
  const removeActivity = (componentId, activityId) => updateComponent(componentId, (component) => ({
    ...component, activities: component.activities.filter((activity) => activity.id !== activityId)
  }));
  const removeSubActivity = (componentId, subId) => updateComponent(componentId, (component) => ({
    ...component,
    activities: component.activities.map((activity) => ({
      ...activity, subActivities: activity.subActivities.filter((sub) => sub.id !== subId)
    }))
  }));

  const handleSubmit = async () => {
    if (submitting.current) return false;
    setSubmitError("");
    setSubmitSuccess("");
    if (isLoading || loadError) {
      setSubmitError(isLoading
        ? `Wait for ${activityLabel} Activities to finish loading.`
        : `Load ${activityLabel} Activities successfully before submitting.`);
      return false;
    }

    try {
      const selectedSchemeId = Number(schemeId);
      if (!Number.isSafeInteger(selectedSchemeId) || selectedSchemeId <= 0) {
        throw new Error("A valid scheme ID is required.");
      }
      const token = sessionStorage.getItem("campaJwt")?.trim();
      if (!token || token.toLowerCase() === "authenticated") {
        throw new Error("Your session is missing an access token. Please sign in again.");
      }
      if (!components.length) {
        throw new Error("Add at least one component before submitting.");
      }
      const rows = components.flatMap((component) => [
        component,
        ...component.activities.flatMap((activity) => activity.subActivities)
      ]);
      for (const row of rows) {
        const values = [row.unit, ...row.targets.map((target) => target.physical)];
        if (values.some((value) => value.trim() !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
          throw new Error("Units and physical targets must be non-negative numbers.");
        }
        if (row.targets.some((target) => !Number.isFinite(Number(financialTargetFor(row.unit, target.physical))))) {
          throw new Error("A calculated financial target is too large.");
        }
      }

      submitting.current = true;
      onSavingChange(true);
      const url = type === "central" ? apiUrls.proposedCentralApo(selectedSchemeId) : apiUrls.proposedStateApo(selectedSchemeId);
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: /^Bearer\s/i.test(token) ? token : `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(buildAnnualPlanPayload(years, components))
      });
      const responseText = await response.text();
      let result;
      if (responseText) {
        try {
          result = JSON.parse(responseText);
        } catch {
          result = { message: responseText };
        }
      }
      if (!response.ok || result?.success === false) {
        throw new Error(result?.message || result?.error || `Request failed with status ${response.status}`);
      }
      setSubmitSuccess(`${activityLabel} Activities submitted successfully.`);
      return true;
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : `Unable to submit ${activityLabel} Activities.`);
      return false;
    } finally {
      if (submitting.current) {
        submitting.current = false;
        onSavingChange(false);
      }
    }
  };

  useImperativeHandle(ref, () => ({ submit: handleSubmit }));

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, md: 2.5 }, border: "1px solid #e1e9e3", borderRadius: 2.5, bgcolor: "#fff", boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)" }}>
      {isLoading && <Alert severity="info" sx={{ mb: 1.5 }}>Loading {activityLabel} Activities...</Alert>}
      {loadError && (
        <Alert severity="error" sx={{ mb: 1.5 }} action={<Button type="button" color="inherit" size="small" onClick={() => {
          setLoadState({ schemeId, status: "loading", error: "" });
          setLoadAttempt((current) => current + 1);
        }}>Retry</Button>}>
          Unable to load {activityLabel} Activities: {loadError}
        </Alert>
      )}
      <Box component="fieldset" disabled={isSaving || isLoading || Boolean(loadError)} onChange={() => setSubmitSuccess("")} onClick={() => setSubmitSuccess("")} sx={{ minWidth: 0, m: 0, p: 0, border: 0 }}>
      <Box sx={{ mb: 1.75, pb: 1.5, borderBottom: "1px solid #e4ebe6" }}>
        <Typography component="h2" sx={{ color: green, fontSize: 22, fontWeight: 800, lineHeight: 1.25 }}>{type === "central" ? "Central" : "State"} Proposed Activities</Typography>
        <Typography sx={{ mt: 0.5, color: "#66736c", fontSize: 13 }}>
          Enter component details, activities, sub activities and year-wise targets for the annual plan operation.
        </Typography>
      </Box>
      <Stack spacing={1.75}>
        {components.map((component, componentIndex) => (
          <Paper key={component.id} variant="outlined" sx={{ overflow: "hidden", borderColor: "#1a6048", borderRadius: 2, bgcolor: "#eff6f2" }}>
            <Box sx={{ px: 2, py: 1, bgcolor: green, color: "#fff", display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Objective{componentIndex + 1} : </Typography>
              <TextField
                select
                size="small"
                value={component.majorObjective}
                onChange={(event) => updateField(component.id, "majorObjective", event.target.value)}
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
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" }, alignItems: { xs: "stretch", md: "center" }, gap: 1 }}>
                <Box>
                  <Typography sx={{ color: green, fontSize: 15, fontWeight: 800 }}>Component, Activities &amp; Sub Activities</Typography>
                  <Typography sx={{ color: "#64736b", fontSize: 11.5 }}>Enter year-wise targets for the component, then add its activities and sub activities with their targets.</Typography>
                </Box>
                <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1}>
                  <Typography sx={{ color: "#68766f", fontSize: 11 }}>Years: {years.length}</Typography>
                  <IconButton type="button" aria-label="Remove last added year" onClick={removeYear} disabled={years.length <= 1} size="small" sx={{ width: 28, height: 28, border: "1px solid #d5e0da", borderRadius: 1, color: "#a33c3c" }}><RemoveIcon fontSize="small" /></IconButton>
                  <Button type="button" onClick={addYear} startIcon={<AddIcon />} variant="contained" size="small" sx={{ height: 28, bgcolor: green, textTransform: "none", fontSize: 11 }}>Add Year</Button>
                  <IconButton type="button" aria-label={`Remove component ${componentIndex + 1}`} onClick={() => setComponents((current) => current.filter((item) => item.id !== component.id))} size="small" sx={{ color: "#d64c51" }}><DeleteOutlinedIcon fontSize="small" /></IconButton>
                </Stack>
              </Box>
              <TableContainer sx={{ mt: 1, width: "100%", borderRadius: 0.75, bgcolor: "#fff", overflowX: "auto" }}>
                <Table size="small" aria-label={`Component ${componentIndex + 1} activities and targets`} sx={{ minWidth: 900 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 42, minWidth: 42 }}>S. No.</TableCell>
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, minWidth: 250 }}>Component / Activity /<br />Sub Activity</TableCell>
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, minWidth: 130 }}>Unit</TableCell>
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 80, minWidth: 80 }}>Rate per Unit</TableCell>
                      {years.map((year) => <TableCell key={year} colSpan={2} sx={tableHeaderSx}>Year {year}</TableCell>)}
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, minWidth: 190 }}>Remarks</TableCell>
                      <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 52, minWidth: 52 }}>Action</TableCell>
                    </TableRow>
                    <TableRow>{years.flatMap((year) => [
                      <TableCell key={`${year}-p`} sx={{ ...tableHeaderSx, width: 64, minWidth: 64 }}>Physical<br />Target</TableCell>,
                      <TableCell key={`${year}-f`} sx={{ ...tableHeaderSx, width: 64, minWidth: 64 }}>Financial Target<br />(INR)</TableCell>
                    ])}</TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow sx={{ bgcolor: "#dcefe5" }}>
                      <TableCell sx={{ textAlign: "center", fontSize: 11, fontWeight: 700 }}>{componentIndex + 1}</TableCell>
                      <TableCell sx={{ p: 0.5 }}><TextField size="small" fullWidth placeholder="Enter Component" value={component.name} onChange={(event) => updateField(component.id, "name", event.target.value)} sx={textInputSx} /></TableCell>
                      <TableCell sx={{ p: 0.5 }}><UnitTypeField value={component.unitType} onChange={(event) => updateField(component.id, "unitType", event.target.value)} label={`Component ${componentIndex + 1} unit`} /></TableCell>
                      <TableCell sx={{ p: 0.5 }}><TextField size="small" fullWidth placeholder="Rate" value={component.unit} onChange={(event) => updateField(component.id, "unit", event.target.value)} sx={{ ...textInputSx, minWidth: 0, width: "100%" }} /></TableCell>
                      <TargetCells targets={component.targets} years={years} unit={component.unit} onChange={(index, value) => updateTarget(component.id, null, index, value)} />
                      <TableCell sx={{ p: 0.5 }}><TextField size="small" fullWidth placeholder="Enter justification" value={component.justification} onChange={(event) => updateField(component.id, "justification", event.target.value)} sx={textInputSx} /></TableCell>
                      <TableCell />
                    </TableRow>
                    {component.activities.map((activity, activityIndex) => (
                      <Fragment key={activity.id}>
                        <TableRow sx={{ bgcolor: "#fff4d8" }}>
                          <TableCell sx={{ borderColor: "#f0e2bd", borderLeft: "5px solid #e5a317", textAlign: "center", color: "#8d6810", fontSize: 11, fontWeight: 700 }}>{componentIndex + 1}.{activityIndex + 1}</TableCell>
                          <TableCell colSpan={years.length * 2 + 4} sx={{ p: 0.5, borderColor: "#f0e2bd" }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
                              <TextField size="small" placeholder="Enter Activity" value={activity.name} onChange={(event) => updateComponent(component.id, (current) => ({ ...current, activities: current.activities.map((item) => item.id === activity.id ? { ...item, name: event.target.value } : item) }))} sx={{ ...textInputSx, width: { xs: "100%", sm: 390 } }} />
                              <Button type="button" onClick={() => addSubActivity(component.id, activity.id)} startIcon={<AddIcon />} variant="outlined" size="small" sx={{ borderColor: "#75ae90", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 10, whiteSpace: "nowrap" }}>Add Sub Activity</Button>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ p: 0.25, borderColor: "#f0e2bd", textAlign: "center" }}><IconButton aria-label={`Remove activity ${activityIndex + 1}`} onClick={() => removeActivity(component.id, activity.id)} size="small" sx={{ color: "#d64c51", bgcolor: "#ffe0e0" }}><DeleteOutlinedIcon fontSize="small" /></IconButton></TableCell>
                        </TableRow>
                        {activity.subActivities.map((sub, subIndex) => (
                          <TableRow key={sub.id} sx={{ bgcolor: "#eaf3fb" }}>
                            <TableCell sx={{ borderColor: "#d6e5f1", borderLeft: "5px solid #397eaf", textAlign: "center", color: "#3479a8", fontSize: 11, fontWeight: 700 }}>{componentIndex + 1}.{activityIndex + 1}.{subIndex + 1}</TableCell>
                            <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}><TextField size="small" fullWidth placeholder="Enter Sub Activity" value={sub.name} onChange={(event) => updateField(component.id, "name", event.target.value, sub.id)} sx={textInputSx} /></TableCell>
                            <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}><UnitTypeField value={sub.unitType} onChange={(event) => updateField(component.id, "unitType", event.target.value, sub.id)} label={`Component ${componentIndex + 1} activity ${activityIndex + 1} sub activity ${subIndex + 1} unit`} /></TableCell>
                            <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}><TextField type="number" size="small" fullWidth placeholder="Rate" value={sub.unit} onChange={(event) => updateField(component.id, "unit", event.target.value, sub.id)} sx={{ ...textInputSx, minWidth: 0, width: "100%" }} /></TableCell>
                            <TargetCells targets={sub.targets} years={years} unit={sub.unit} onChange={(index, value) => updateTarget(component.id, sub.id, index, value)} />
                            <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}><TextField size="small" fullWidth placeholder="Enter justification" value={sub.justification} onChange={(event) => updateField(component.id, "justification", event.target.value, sub.id)} sx={textInputSx} /></TableCell>
                            <TableCell sx={{ p: 0.25, borderColor: "#d6e5f1", textAlign: "center" }}><IconButton aria-label={`Remove sub activity ${subIndex + 1}`} onClick={() => removeSubActivity(component.id, sub.id)} size="small" sx={{ border: "1px solid #ef777b", borderRadius: 1, color: "#e4575c" }}><CloseIcon fontSize="small" /></IconButton></TableCell>
                          </TableRow>
                        ))}
                      </Fragment>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Button type="button" onClick={() => addActivity(component.id)} startIcon={<AddIcon />} variant="outlined" size="small" sx={{ mt: 1, borderColor: "#71ad91", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 11 }}>Add Activity</Button>
            </Box>
          </Paper>
        ))}
      </Stack>
      <Button type="button" onClick={addComponent} fullWidth startIcon={<AddIcon sx={{ fontSize: "22px !important" }} />} sx={{ mt: 1.75, minHeight: 58, border: "1px dashed #28936a", borderRadius: 2, bgcolor: "#f5faf7", color: green, fontSize: 14, fontWeight: 700, textTransform: "none" }}>Add Component</Button>
      {submitError && <Alert severity="error" sx={{ mt: 1.5 }}>{submitError}</Alert>}
      {submitSuccess && <Alert severity="success" sx={{ mt: 1.5 }}>{submitSuccess}</Alert>}
      <Stack direction="row" sx={{ mt: 2.25, width: "100%", justifyContent: "flex-end" }}>
        <Button type="button" onClick={handleSubmit} disabled={isSaving} variant="contained" sx={{ bgcolor: green, textTransform: "none", fontSize: 12, fontWeight: 700 }}>{isSaving ? "Submitting..." : "Submit"}</Button>
      </Stack>
      </Box>
    </Paper>
  );
});

const ComponentActivityStep = forwardRef(function ComponentActivityStep({ schemeId, isSaving, onSavingChange }, ref) {
  const [activeTab, setActiveTab] = useState("central");
  const centralFormRef = useRef(null);
  const stateFormRef = useRef(null);
  const { objectives, objectivesLoading, objectivesError, retryObjectives } = useMajorObjectives(schemeId);

  useImperativeHandle(ref, () => ({
    save: async () => (activeTab === "state" ? stateFormRef : centralFormRef).current.submit(),
    isStateTab: () => activeTab === "state"
  }), [activeTab]);
  return (
    <Box sx={{ width: "100%" }}>
      <Tabs
        value={activeTab}
        onChange={(_, value) => setActiveTab(value)}
        aria-label="Component and activity tabs"
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{
          mb: 1.5,
          minHeight: 42,
          borderBottom: "1px solid #dfe7e2",
          "& .MuiTab-root": { minHeight: 42, px: 2.5, color: "#66736c", fontSize: 13, fontWeight: 700, textTransform: "none" },
          "& .Mui-selected": { color: green },
          "& .MuiTabs-indicator": { bgcolor: green, height: 3 }
        }}
      >
        <Tab value="central" label="Central Activities" disabled={isSaving} />
        <Tab value="state" label="State Activities" disabled={isSaving} />
      </Tabs>
      {objectivesLoading && <Alert severity="info" sx={{ mb: 1.5 }}>Loading major objectives...</Alert>}
      {objectivesError && (
        <Alert severity="error" sx={{ mb: 1.5 }} action={<Button type="button" color="inherit" size="small" onClick={retryObjectives}>Retry</Button>}>
          Unable to load major objectives: {objectivesError}
        </Alert>
      )}
      {!objectivesLoading && !objectivesError && objectives.length === 0 && <Alert severity="info" sx={{ mb: 1.5 }}>No major objectives are available for this scheme.</Alert>}
      <Box role="tabpanel" hidden={activeTab !== "central"}>
        <AnnualPlanForm ref={centralFormRef} type="central" schemeId={schemeId} isSaving={isSaving} onSavingChange={onSavingChange} objectives={objectives} objectivesLoading={objectivesLoading} objectivesError={objectivesError} />
      </Box>
      <Box role="tabpanel" hidden={activeTab !== "state"}>
        <AnnualPlanForm ref={stateFormRef} type="state" schemeId={schemeId} isSaving={isSaving} onSavingChange={onSavingChange} objectives={objectives} objectivesLoading={objectivesLoading} objectivesError={objectivesError} />
      </Box>
    </Box>
  );
});

export default ComponentActivityStep;
