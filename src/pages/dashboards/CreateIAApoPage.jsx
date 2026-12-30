import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  Select,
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
import { SuccessModal } from "../../components/ui";
import { useMajorObjectives } from "../../features/scheme-proposal/useMajorObjectives";

const green = "#0b503b";
const targetInputSx = {
  minWidth: 0,
  width: "100%",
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
const selectInputSx = {
  ...textInputSx,
  bgcolor: "#fff",
  "& .MuiSelect-select": {
    height: "32px",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    px: 1,
    py: 0,
    fontSize: 11,
    lineHeight: "32px"
  },
  "& .MuiSvgIcon-root": { fontSize: 18 }
};
const menuItemSx = { fontSize: 11, minHeight: 32 };
const unitOptions = ["Hectare", "Kilometer", "Cubic Meter", "Square Meter", "Number", "Kg/MTs", "RMT"];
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
  id,
  sourceId: "",
  name: "",
  unit: "",
  unitType: "",
  justification: "",
  targets: Array.from({ length: yearCount }, createTarget)
});
const createActivity = (id) => ({ id, sourceId: "", name: "", subActivities: [] });
const createComponent = (id, yearCount) => ({
  id,
  sourceId: "",
  name: "",
  majorObjective: "",
  unit: "",
  unitType: "",
  justification: "",
  targets: Array.from({ length: yearCount }, createTarget),
  activities: []
});

function numericValue(value) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function splitUnitValue(value, unitType) {
  const rawValue = String(value ?? "").trim();
  const knownType = String(unitType ?? "").trim();
  if (knownType && rawValue.endsWith(knownType)) {
    return {
      unit: rawValue.slice(0, -knownType.length).trim(),
      unitType: knownType
    };
  }

  const matchedType = unitOptions.find((option) => rawValue.endsWith(option));
  if (matchedType) {
    return {
      unit: rawValue.slice(0, -matchedType.length).trim(),
      unitType: matchedType
    };
  }
  return { unit: rawValue, unitType: "" };
}

function financialTargetFor(unit, physicalTarget) {
  return String(Number((numericValue(unit) * numericValue(physicalTarget)).toFixed(2)));
}

function buildCentralApoPayload(years, components) {
  const createTargets = (targets, unit) => years.map((yearNumber, index) => ({
    yearNumber,
    physicalTarget: numericValue(targets[index]?.physical),
    financialTarget: numericValue(financialTargetFor(unit, targets[index]?.physical))
  }));
  return {
    years: years.map((yearNumber) => ({
      yearNumber,
      yearLabel: `Year ${yearNumber}`
    })),
    components: components.map((component, componentIndex) => ({
      componentName: String(component.name || "").trim(),
      majorObjective: component.majorObjective,
      unit: String(component.unit || "").trim(),
      unitType: String(component.unitType || "").trim(),
      justification: String(component.justification || "").trim(),
      displayOrder: componentIndex + 1,
      targets: createTargets(component.targets, component.unit),
      activities: component.activities.map((activity, activityIndex) => ({
        activityName: String(activity.name || "").trim(),
        displayOrder: activityIndex + 1,
        subActivities: activity.subActivities.map((subActivity, subActivityIndex) => ({
          subActivityName: String(subActivity.name || "").trim(),
          unit: String(subActivity.unit || "").trim(),
          unitType: String(subActivity.unitType || "").trim(),
          justification: String(subActivity.justification || "").trim(),
          displayOrder: subActivityIndex + 1,
          targets: createTargets(subActivity.targets, subActivity.unit)
        }))
      }))
    }))
  };
}

function mapCentralApoResponse(responseData) {
  if (
    !responseData
    || typeof responseData !== "object"
    || !Array.isArray(responseData.years)
    || !Array.isArray(responseData.components)
  ) {
    throw new Error("The central APO API returned unexpected data.");
  }

  const years = responseData.years
    .map((year) => Number(year?.yearNumber))
    .sort((firstYear, secondYear) => firstYear - secondYear);

  if (years.some((year) => !Number.isSafeInteger(year) || year <= 0) || new Set(years).size !== years.length) {
    throw new Error("The central APO API returned invalid year data.");
  }

  const mapTargets = (targets) => {
    const targetsByYear = new Map(
      (Array.isArray(targets) ? targets : []).map((target) => [Number(target.yearNumber), target])
    );
    return years.map((yearNumber) => ({
      physical: String(targetsByYear.get(yearNumber)?.physicalTarget ?? 0)
    }));
  };

  return {
    years,
    components: responseData.components.map((component, componentIndex) => {
      const componentUnit = splitUnitValue(component.unit, component.unitType);
      return {
        id: `api-component-${component.id ?? componentIndex}`,
        name: String(component.componentName ?? ""),
        majorObjective: String(component.majorObjective ?? ""),
        unit: componentUnit.unit,
        unitType: componentUnit.unitType,
        justification: String(component.justification ?? ""),
        targets: mapTargets(component.targets),
        activities: (Array.isArray(component.activities) ? component.activities : []).map((activity, activityIndex) => ({
          id: `api-activity-${activity.id ?? `${componentIndex}-${activityIndex}`}`,
          name: String(activity.activityName ?? ""),
          subActivities: (Array.isArray(activity.subActivities) ? activity.subActivities : []).map((subActivity, subActivityIndex) => {
            const subActivityUnit = splitUnitValue(subActivity.unit, subActivity.unitType);
            return {
              id: `api-sub-activity-${subActivity.id ?? `${componentIndex}-${activityIndex}-${subActivityIndex}`}`,
              name: String(subActivity.subActivityName ?? ""),
              unit: subActivityUnit.unit,
              unitType: subActivityUnit.unitType,
              justification: String(subActivity.justification ?? ""),
              targets: mapTargets(subActivity.targets)
            };
          })
        }))
      };
    })
  };
}

function mapProposedComponents(responseData) {
  if (!responseData || !Array.isArray(responseData.components)) return [];

  return responseData.components.map((component, componentIndex) => ({
    id: String(component.id ?? `component-${componentIndex}`),
    name: String(component.componentName ?? ""),
    activities: (Array.isArray(component.activities) ? component.activities : []).map((activity, activityIndex) => ({
      id: String(activity.id ?? `activity-${componentIndex}-${activityIndex}`),
      name: String(activity.activityName ?? ""),
      subActivities: (Array.isArray(activity.subActivities) ? activity.subActivities : []).map((subActivity, subActivityIndex) => ({
        id: String(subActivity.id ?? `sub-activity-${componentIndex}-${activityIndex}-${subActivityIndex}`),
        name: String(subActivity.subActivityName ?? "")
      }))
    }))
  }));
}

async function getApiErrorMessage(response) {
  const responseText = await response.text();
  if (!responseText) return `Request failed with status ${response.status}`;

  try {
    const responseBody = JSON.parse(responseText);
    return responseBody?.message || responseBody?.error || responseText;
  } catch {
    return responseText;
  }
}

function TargetCells({ targets, years, unit, onChange }) {
  const safeTargets = years.map((_, index) => targets[index] || createTarget());
  const calculatedTargets = safeTargets.map((target) => ({
    ...target,
    financial: financialTargetFor(unit, target.physical)
  }));

  return (
    <>
      {safeTargets.flatMap((target, index) => [
        <TableCell key={`${index}-physical`} sx={{ width: 64, minWidth: 64, p: 0.5, borderColor: "#dce5e0" }}>
          <TextField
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
  proposedComponents,
  componentIndex,
  activityIndex,
  years,
  onActivitySelect,
  onAddSubActivity,
  onRemoveActivity,
  onSubActivitySelect,
  onSubActivityFieldChange,
  onSubActivityTargetChange,
  onRemoveSubActivity
}) {
  const selectedComponent = proposedComponents.find((option) => option.id === component.sourceId);
  const activityOptions = selectedComponent?.activities || [];
  const selectedActivity = activityOptions.find((option) => option.id === activity.sourceId);
  const subActivityOptions = selectedActivity?.subActivities || [];

  return (
    <>
      <TableRow sx={{ bgcolor: "#fff4d8" }}>
        <TableCell sx={{ borderColor: "#f0e2bd", borderLeft: "5px solid #e5a317", textAlign: "center", color: "#8d6810", fontSize: 11, fontWeight: 700 }}>
          {componentIndex + 1}.{activityIndex + 1}
        </TableCell>
        <TableCell colSpan={years.length * 2 + 5} sx={{ p: 0.5, borderColor: "#f0e2bd" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
            <Select
              size="small"
              displayEmpty
              value={activity.sourceId}
              onChange={(event) => onActivitySelect(event.target.value)}
              sx={{ ...selectInputSx, width: { xs: "100%", sm: 390 } }}
            >
              <MenuItem value="" sx={menuItemSx}>Select Activity</MenuItem>
              {activityOptions.map((option) => (
                <MenuItem key={option.id} value={option.id} sx={menuItemSx}>{option.name}</MenuItem>
              ))}
            </Select>
            <Button
              type="button"
              onClick={onAddSubActivity}
              startIcon={<AddIcon />}
              variant="outlined"
              size="small"
              sx={{ borderColor: "#75ae90", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 10, whiteSpace: "nowrap" }}
            >
              Add Sub Activity
            </Button>
          </Stack>
        </TableCell>
        <TableCell sx={{ p: 0.25, borderColor: "#f0e2bd", textAlign: "center" }}>
          <IconButton
            aria-label={`Remove activity ${activityIndex + 1}`}
            onClick={onRemoveActivity}
            size="small"
            sx={{ color: "#d64c51", bgcolor: "#ffe0e0", "&:hover": { bgcolor: "#ffd1d1" } }}
          >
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
            <Select
              size="small"
              fullWidth
              displayEmpty
              value={subActivity.sourceId}
              onChange={(event) => onSubActivitySelect(component.id, activity.id, subActivity.id, event.target.value)}
              sx={selectInputSx}
            >
              <MenuItem value="" sx={menuItemSx}>Select Sub Activity</MenuItem>
              {subActivityOptions.map((option) => (
                <MenuItem key={option.id} value={option.id} sx={menuItemSx}>{option.name}</MenuItem>
              ))}
            </Select>
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <Select
              size="small"
              fullWidth
              displayEmpty
              value={subActivity.unitType ?? ""}
              renderValue={(value) => value || "Select unit"}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "unitType", event.target.value)}
              sx={selectInputSx}
            >
              <MenuItem value="" sx={menuItemSx}>Select unit</MenuItem>
              {unitOptions.map((option) => (
                <MenuItem key={option} value={option} sx={menuItemSx}>{option}</MenuItem>
              ))}
            </Select>
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <TextField
              type="number"
              size="small"
              fullWidth
              placeholder="Rate"
              value={subActivity.unit}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "unit", event.target.value)}
              sx={{ ...textInputSx, minWidth: 0, width: "100%" }}
            />
          </TableCell>
          <TargetCells
            targets={subActivity.targets}
            years={years}
            unit={subActivity.unit}
            onChange={(yearIndex, field, value) => (
              onSubActivityTargetChange(component.id, subActivity.id, yearIndex, field, value)
            )}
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
            <IconButton
              aria-label={`Remove sub activity ${subActivityIndex + 1}`}
              onClick={() => onRemoveSubActivity(component.id, subActivity.id)}
              size="small"
              sx={{ border: "1px solid #ef777b", borderRadius: 1, color: "#e4575c", "&:hover": { bgcolor: "#fff0f0" } }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function CreateIAApoPage() {
  const [searchParams] = useSearchParams();
  const [years, setYears] = useState([1]);
  const [components, setComponents] = useState([]);
  const [proposedComponents, setProposedComponents] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingApo, setIsLoadingApo] = useState(true);
  const [loadError, setLoadError] = useState("");
  const nextItemId = useRef(1);
  const { objectives, objectivesLoading, objectivesError, retryObjectives } = useMajorObjectives(searchParams.get("schemeId"));

  useEffect(() => {
    const controller = new AbortController();
    const schemeId = Number(searchParams.get("schemeId"));
    const organizationId = Number(searchParams.get("organizationId"));
    const token = sessionStorage.getItem("campaJwt")?.trim();

    const loadCentralApo = async () => {
      setLoadError("");
      setIsLoadingApo(true);

      if (!Number.isSafeInteger(schemeId) || schemeId <= 0
        || !Number.isSafeInteger(organizationId) || organizationId <= 0
        || !token) {
        setLoadError("A valid scheme ID, organization ID, and session are required to load the central APO.");
        setIsLoadingApo(false);
        return;
      }

      try {
        let proposedOptions = [];
        const proposedResponse = await fetch(apiUrls.fetchProposedCentralApo(schemeId), {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` }
        });

        if (proposedResponse.ok) {
          const proposedData = proposedResponse.status === 204 ? { components: [] } : await proposedResponse.json();
          proposedOptions = mapProposedComponents(proposedData);
          setProposedComponents(proposedOptions);
        } else if (proposedResponse.status !== 404 && proposedResponse.status !== 204) {
          throw new Error(await getApiErrorMessage(proposedResponse));
        } else {
          setProposedComponents([]);
        }

        const response = await fetch(apiUrls.fetchCentralApo(schemeId, organizationId), {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` }
        });

        if (response.status === 404 || response.status === 204) {
          setComponents([]);
          return;
        }
        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        const responseData = await response.json();
        const centralApo = mapCentralApoResponse(responseData);
        setYears(centralApo.years);
        setComponents((centralApo.components || []).map((component) => {
          const proposedComponent = proposedOptions.find((option) => option.name === component.name);
          return {
            ...component,
            sourceId: proposedComponent?.id || "",
            activities: component.activities.map((activity) => {
              const proposedActivity = proposedComponent?.activities.find((option) => option.name === activity.name);
              return {
                ...activity,
                sourceId: proposedActivity?.id || "",
                subActivities: activity.subActivities.map((subActivity) => {
                  const proposedSubActivity = proposedActivity?.subActivities.find((option) => option.name === subActivity.name);
                  return { ...subActivity, sourceId: proposedSubActivity?.id || "" };
                })
              };
            })
          };
        }));
      } catch (loadFailure) {
        if (loadFailure.name !== "AbortError") {
          console.error("Error loading central APO:", loadFailure);
          setLoadError(loadFailure instanceof Error ? loadFailure.message : "Failed to load central APO.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingApo(false);
        }
      }
    };

    loadCentralApo();
    return () => controller.abort();
  }, [searchParams]);

  const updateComponent = (componentId, update) => {
    setComponents((currentComponents) => currentComponents.map((component) => (
      component.id === componentId ? update(component) : component
    )));
  };

  const updateTarget = (componentId, subActivityId, yearIndex, field, value) => {
    updateComponent(componentId, (component) => {
      if (!subActivityId) {
        const targets = [...component.targets];
        targets[yearIndex] = { ...targets[yearIndex], [field]: value };
        return { ...component, targets };
      }

      return {
        ...component,
        activities: component.activities.map((activity) => ({
          ...activity,
          subActivities: activity.subActivities.map((subActivity) => {
            if (subActivity.id !== subActivityId) return subActivity;
            const targets = [...subActivity.targets];
            targets[yearIndex] = { ...targets[yearIndex], [field]: value };
            return { ...subActivity, targets };
          })
        }))
      };
    });
  };

  const addYear = () => {
    setYears((currentYears) => [...currentYears, currentYears.length + 1]);
    setComponents((currentComponents) => currentComponents.map((component) => ({
      ...component,
      targets: [...component.targets, createTarget()],
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((subActivity) => ({
          ...subActivity,
          targets: [...subActivity.targets, createTarget()]
        }))
      }))
    })));
  };

  const removeYear = () => {
    if (years.length <= 1) return;
    setYears((currentYears) => currentYears.slice(0, -1));
    setComponents((currentComponents) => currentComponents.map((component) => ({
      ...component,
      targets: component.targets.slice(0, -1),
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((subActivity) => ({
          ...subActivity,
          targets: subActivity.targets.slice(0, -1)
        }))
      }))
    })));
  };

  const addComponent = () => {
    setComponents((currentComponents) => [
      ...currentComponents,
      createComponent(`component-${nextItemId.current++}`, years.length)
    ]);
  };

  const selectComponent = (componentId, sourceId) => {
    const selectedComponent = proposedComponents.find((component) => component.id === sourceId);
    updateComponent(componentId, (component) => ({
      ...component,
      sourceId,
      name: selectedComponent?.name || ""
    }));
  };

  const selectActivity = (componentId, activityId, sourceId) => {
    updateComponent(componentId, (component) => {
      const selectedComponent = proposedComponents.find((item) => item.id === component.sourceId);
      const selectedActivity = selectedComponent?.activities.find((item) => item.id === sourceId);

      return {
        ...component,
        activities: component.activities.map((activity) => (
          activity.id === activityId
            ? { ...activity, sourceId, name: selectedActivity?.name || "" }
            : activity
        ))
      };
    });
  };

  const selectSubActivity = (componentId, activityId, subActivityId, sourceId) => {
    updateComponent(componentId, (component) => {
      const selectedComponent = proposedComponents.find((item) => item.id === component.sourceId);
      const selectedActivity = selectedComponent?.activities.find((item) => (
        item.id === component.activities.find((activity) => activity.id === activityId)?.sourceId
      ));
      const selectedSubActivity = selectedActivity?.subActivities.find((item) => item.id === sourceId);

      return {
        ...component,
        activities: component.activities.map((activity) => (
          activity.id === activityId
            ? {
                ...activity,
                subActivities: activity.subActivities.map((subActivity) => (
                  subActivity.id === subActivityId
                    ? { ...subActivity, sourceId, name: selectedSubActivity?.name || "" }
                    : subActivity
                ))
              }
            : activity
        ))
      };
    });
  };

  const removeComponent = (componentId) => {
    setComponents((currentComponents) => (
      currentComponents.filter((component) => component.id !== componentId)
    ));
  };

  const addActivity = (componentId) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: [...component.activities, createActivity(`activity-${nextItemId.current++}`)]
    }));
  };

  const addSubActivity = (componentId, activityId) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => (
        activity.id === activityId
          ? {
              ...activity,
              subActivities: [
                ...activity.subActivities,
                createSubActivity(`sub-${nextItemId.current++}`, years.length)
              ]
            }
          : activity
      ))
    }));
  };

  const updateComponentField = (componentId, field, value) => {
    updateComponent(componentId, (component) => ({ ...component, [field]: value }));
  };

  const updateActivityName = (componentId, activityId, name) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => (
        activity.id === activityId ? { ...activity, name } : activity
      ))
    }));
  };

  const updateSubActivityField = (componentId, subActivityId, field, value) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((subActivity) => (
          subActivity.id === subActivityId ? { ...subActivity, [field]: value } : subActivity
        ))
      }))
    }));
  };

  const removeActivity = (componentId, activityId) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.filter((activity) => activity.id !== activityId)
    }));
  };

  const removeSubActivity = (componentId, subActivityId) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.filter((subActivity) => subActivity.id !== subActivityId)
      }))
    }));
  };

  const handleSubmitApo = async () => {
    setSubmitError("");
    setSubmitSuccess("");
    if (components.length === 0) {
      setSubmitError("Add at least one component before submitting.");
      return;
    }

    const schemeId = Number(searchParams.get("schemeId"));
    const organizationId = Number(searchParams.get("organizationId"));
    const token = sessionStorage.getItem("campaJwt")?.trim();

    if (!Number.isSafeInteger(schemeId) || schemeId <= 0) {
      setSubmitError("A valid scheme ID is required.");
      return;
    }
    if (!Number.isSafeInteger(organizationId) || organizationId <= 0) {
      setSubmitError("A valid organization ID is required.");
      return;
    }
    if (!token) {
      setSubmitError("Your session has expired. Please sign in again.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(apiUrls.centralApo(schemeId, organizationId), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(buildCentralApoPayload(years, components))
      });

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response));
      }

      setSubmitSuccess("Central APO submitted successfully.");
    } catch (submitFailure) {
      console.error("Error submitting central APO:", submitFailure);
      setSubmitError(submitFailure instanceof Error ? submitFailure.message : "Failed to submit central APO.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, md: 2.5 }, border: "1px solid #e1e9e3", borderRadius: 2.5, bgcolor: "#fff", boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)" }}>
      <Box sx={{ mb: 1.75, pb: 1.5, borderBottom: "1px solid #e4ebe6" }}>
        <Typography component="h2" sx={{ color: green, fontSize: 22, fontWeight: 800, lineHeight: 1.25 }}>
          Annual Plan Operation
        </Typography>
        <Typography sx={{ mt: 0.5, color: "#66736c", fontSize: 13 }}>
          Enter component details, activities, sub activities and year-wise targets for the annual plan operation.
        </Typography>
      </Box>

      {isLoadingApo && <Alert severity="info" sx={{ mb: 1.5 }}>Loading central APO...</Alert>}
      {loadError && <Alert severity="error" sx={{ mb: 1.5 }}>{loadError}</Alert>}
      {objectivesLoading && <Alert severity="info" sx={{ mb: 1.5 }}>Loading major objectives...</Alert>}
      {objectivesError && (
        <Alert severity="error" sx={{ mb: 1.5 }} action={<Button type="button" color="inherit" size="small" onClick={retryObjectives}>Retry</Button>}>
          Unable to load major objectives: {objectivesError}
        </Alert>
      )}
      {!objectivesLoading && !objectivesError && objectives.length === 0 && <Alert severity="info" sx={{ mb: 1.5 }}>No major objectives are available for this scheme.</Alert>}
      <Stack spacing={1.75}>
        {components.map((component, componentIndex) => {
          return (
            <Paper key={component.id} variant="outlined" sx={{ overflow: "hidden", borderColor: "#1a6048", borderRadius: 2, bgcolor: "#eff6f2" }}>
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
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" }, alignItems: { xs: "stretch", md: "center" }, gap: 1, mb: 0 }}>
                  <Box>
                    <Typography sx={{ color: green, fontSize: 15, fontWeight: 800 }}>
                      Component, Activities &amp; Sub Activities
                    </Typography>
                    <Typography sx={{ color: "#64736b", fontSize: 11.5 }}>
                      Enter year-wise targets for the component, then add its activities and sub activities with their targets.
                    </Typography>
                  </Box>
                  <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1}>
                    <Typography sx={{ color: "#68766f", fontSize: 11 }}>Years: {years.length}</Typography>
                    <IconButton
                      type="button"
                      aria-label="Remove last added year"
                      onClick={removeYear}
                      disabled={years.length <= 1}
                      size="small"
                      sx={{ width: 28, height: 28, border: "1px solid #d5e0da", borderRadius: 1, color: "#a33c3c" }}
                    >
                      <RemoveIcon fontSize="small" />
                    </IconButton>
                    <Button
                      type="button"
                      onClick={addYear}
                      startIcon={<AddIcon />}
                      variant="contained"
                      size="small"
                      sx={{ height: 28, bgcolor: green, textTransform: "none", fontSize: 11 }}
                    >
                      Add Year
                    </Button>
                    <IconButton
                      type="button"
                      aria-label={`Remove component ${componentIndex + 1}`}
                      onClick={() => removeComponent(component.id)}
                      size="small"
                      sx={{ color: "#d64c51" }}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Box>

                <TableContainer sx={{ mt: 1, width: "100%", borderRadius: 0.75, bgcolor: "#fff", overflowX: "auto" }}>
                  <Table
                    size="small"
                    aria-label={`Component ${componentIndex + 1} activities and targets`}
                    sx={{ minWidth: 900 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 42, minWidth: 42 }}>S. No.</TableCell>
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, minWidth: 250 }}>Component / Activity /<br />Sub Activity</TableCell>
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 130, minWidth: 130 }}>Unit</TableCell>
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 80, minWidth: 80 }}>Rate per Unit</TableCell>
                        {years.map((year) => (
                          <TableCell key={year} colSpan={2} sx={tableHeaderSx}>Year {year}</TableCell>
                        ))}
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, minWidth: 190 }}>Remarks</TableCell>
                        <TableCell rowSpan={2} sx={{ ...tableHeaderSx, width: 52, minWidth: 52 }}>Action</TableCell>
                      </TableRow>
                      <TableRow>
                        {years.flatMap((year) => [
                          <TableCell key={`${year}-physical`} sx={{ ...tableHeaderSx, width: 64, minWidth: 64 }}>Physical<br />Target</TableCell>,
                          <TableCell key={`${year}-financial`} sx={{ ...tableHeaderSx, width: 64, minWidth: 64 }}>Financial Target<br />(INR)</TableCell>
                        ])}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      <TableRow sx={{ bgcolor: "#dcefe5" }}>
                        <TableCell sx={{ textAlign: "center", fontSize: 11, fontWeight: 700 }}>{componentIndex + 1}</TableCell>
                        <TableCell sx={{ p: 0.5 }}>
                          <Select
                            size="small"
                            fullWidth
                            displayEmpty
                            value={component.sourceId}
                            onChange={(event) => selectComponent(component.id, event.target.value)}
                            sx={selectInputSx}
                          >
                            <MenuItem value="" sx={menuItemSx}>Select Component</MenuItem>
                            {proposedComponents.map((option) => (
                              <MenuItem key={option.id} value={option.id} sx={menuItemSx}>{option.name}</MenuItem>
                            ))}
                          </Select>
                        </TableCell>
                        <TableCell sx={{ p: 0.5 }}>
                          <Select
                            size="small"
                            fullWidth
                            displayEmpty
                            value={component.unitType ?? ""}
                            renderValue={(value) => value || "Select unit"}
                            onChange={(event) => updateComponentField(component.id, "unitType", event.target.value)}
                            sx={selectInputSx}
                          >
                            <MenuItem value="" sx={menuItemSx}>Select unit</MenuItem>
                            {unitOptions.map((option) => (
                              <MenuItem key={option} value={option} sx={menuItemSx}>{option}</MenuItem>
                            ))}
                          </Select>
                        </TableCell>
                        <TableCell sx={{ p: 0.5 }}>
                          <TextField
                            size="small"
                            fullWidth
                            placeholder="Rate"
                            value={component.unit}
                            onChange={(event) => updateComponentField(component.id, "unit", event.target.value)}
                            sx={{ ...textInputSx, minWidth: 0, width: "100%" }}
                          />
                        </TableCell>
                        <TargetCells targets={component.targets} years={years} unit={component.unit} onChange={(yearIndex, field, value) => updateTarget(component.id, null, yearIndex, field, value)} />
                        <TableCell sx={{ p: 0.5 }}>
                          <TextField size="small" fullWidth placeholder="Enter justification" value={component.justification} onChange={(event) => updateComponentField(component.id, "justification", event.target.value)} sx={textInputSx} />
                        </TableCell>
                        <TableCell />
                      </TableRow>
                      {component.activities.map((activity, activityIndex) => (
                        <ActivityRows
                          key={activity.id}
                          component={component}
                          activity={activity}
                          proposedComponents={proposedComponents}
                          componentIndex={componentIndex}
                          activityIndex={activityIndex}
                          years={years}
                          onActivitySelect={(sourceId) => selectActivity(component.id, activity.id, sourceId)}
                          onAddSubActivity={() => addSubActivity(component.id, activity.id)}
                          onRemoveActivity={() => removeActivity(component.id, activity.id)}
                          onSubActivitySelect={selectSubActivity}
                          onSubActivityFieldChange={updateSubActivityField}
                          onSubActivityTargetChange={updateTarget}
                          onRemoveSubActivity={removeSubActivity}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                <Button type="button" onClick={() => addActivity(component.id)} startIcon={<AddIcon />} variant="outlined" size="small" sx={{ mt: 1, borderColor: "#71ad91", color: green, bgcolor: "#fff", textTransform: "none", fontSize: 11 }}>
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
        sx={{ mt: 1.75, minHeight: 58, border: "1px dashed #28936a", borderRadius: 2, bgcolor: "#f5faf7", color: green, fontSize: 14, fontWeight: 700, textTransform: "none" }}
      >
        Add Component
      </Button>

      {submitError && <Alert severity="error" sx={{ mt: 1.5 }}>{submitError}</Alert>}
      <Stack direction="row" sx={{ mt: 2.25, width: "100%", justifyContent: "flex-end" }}>
        <Button
          type="button"
          onClick={handleSubmitApo}
          disabled={isSubmitting || isLoadingApo}
          variant="contained"
          sx={{ bgcolor: green, textTransform: "none", fontSize: 12, fontWeight: 700 }}
        >
          {isSubmitting ? "Submitting..." : "Submit"}
        </Button>
      </Stack>

      <SuccessModal
        open={Boolean(submitSuccess)}
        title="Submitted successfully"
        message={submitSuccess}
        onClose={() => setSubmitSuccess("")}
        buttonText="OK"
      />
    </Paper>
  );
}

export default CreateIAApoPage;
