import { useRef, useState } from "react";
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import RemoveIcon from "@mui/icons-material/Remove";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";

const drawerWidth = 256;
const green = "#0b503b";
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

const createTarget = () => ({ physical: "0" });
const createSubActivity = (id, yearCount = 5) => ({
  id,
  name: "",
  unit: "",
  justification: "",
  targets: Array.from({ length: yearCount }, createTarget)
});
const createActivity = (id) => ({
  id,
  name: "",
  subActivities: []
});
const createComponent = (id, yearCount = 5) => ({
  id,
  name: "",
  unit: "",
  justification: "",
  targets: Array.from({ length: yearCount }, createTarget),
  activities: []
});

function createInitialComponents() {
  return [{
    id: "component-1",
    name: "",
    unit: "",
    justification: "",
    targets: Array.from({ length: 5 }, createTarget),
    activities: []
  }];
}

function numericValue(value) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function totalFor(targets, field) {
  return targets.reduce((total, target) => total + numericValue(target?.[field]), 0);
}

function financialTargetFor(unit, physicalTarget) {
  return String(Number((numericValue(unit) * numericValue(physicalTarget)).toFixed(2)));
}

function buildStateApoPayload(years, components) {
  const createTargets = (targets, unit) => years.map((yearNumber, index) => {
    const physicalTarget = numericValue(targets[index]?.physical);
    return {
      yearNumber,
      physicalTarget,
      financialTarget: Number(financialTargetFor(unit, physicalTarget))
    };
  });

  return {
    years: years.map((yearNumber) => ({ yearNumber, yearLabel: `Year ${yearNumber}` })),
    components: components.map((component, componentIndex) => ({
      componentName: String(component.name || "").trim(),
      unit: String(component.unit || ""),
      justification: String(component.justification || "").trim(),
      displayOrder: componentIndex + 1,
      targets: createTargets(component.targets, component.unit),
      activities: component.activities.map((activity, activityIndex) => ({
        activityName: String(activity.name || "").trim(),
        displayOrder: activityIndex + 1,
        subActivities: activity.subActivities.map((subActivity, subActivityIndex) => ({
          subActivityName: String(subActivity.name || "").trim(),
          unit: String(subActivity.unit || ""),
          justification: String(subActivity.justification || "").trim(),
          displayOrder: subActivityIndex + 1,
          targets: createTargets(subActivity.targets, subActivity.unit)
        }))
      }))
    }))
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
      {["physical", "financial"].map((field) => (
        <TableCell
          key={`total-${field}`}
          sx={{ width: 68, minWidth: 68, p: 0.75, borderColor: "#dce5e0", bgcolor: "#eff3f1", color: "#64766e", textAlign: "center", fontSize: 12, fontWeight: 700 }}
        >
          {totalFor(field === "physical" ? safeTargets : calculatedTargets, field)}
        </TableCell>
      ))}
    </>
  );
}

function DFODashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [years, setYears] = useState([1, 2, 3, 4, 5]);
  const [components, setComponents] = useState(createInitialComponents);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const nextItemId = useRef(1);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userEmail = sessionStorage.getItem("campaUserEmail");
  const schemeId = searchParams.get("schemeId");
  const dashboardQuery = searchParams.toString();
  const dashboardUrl = dashboardQuery
    ? `/dashboard/districtForestOfficer?${dashboardQuery}`
    : "/dashboard/districtForestOfficer";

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
    const newYear = years.length + 1;
    setYears((currentYears) => [...currentYears, newYear]);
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
    if (years.length <= 5) return;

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
    const componentId = `component-${nextItemId.current++}`;
    setComponents((currentComponents) => [
      ...currentComponents,
      createComponent(componentId, years.length)
    ]);
  };

  const addActivity = (componentId) => {
    const activityId = `activity-${nextItemId.current++}`;
    updateComponent(componentId, (component) => ({
      ...component,
      activities: [...component.activities, createActivity(activityId)]
    }));
  };

  const addSubActivity = (componentId, activityId) => {
    const subActivityId = `sub-${nextItemId.current++}`;
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => activity.id === activityId
        ? { ...activity, subActivities: [...activity.subActivities, createSubActivity(subActivityId, years.length)] }
        : activity)
    }));
  };

  const updateComponentField = (componentId, field, value) => {
    updateComponent(componentId, (component) => ({ ...component, [field]: value }));
  };

  const updateActivityName = (componentId, activityId, name) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => activity.id === activityId ? { ...activity, name } : activity)
    }));
  };

  const updateSubActivityField = (componentId, subActivityId, field, value) => {
    updateComponent(componentId, (component) => ({
      ...component,
      activities: component.activities.map((activity) => ({
        ...activity,
        subActivities: activity.subActivities.map((subActivity) => subActivity.id === subActivityId
          ? { ...subActivity, [field]: value }
          : subActivity)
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

    const token = sessionStorage.getItem("campaJwt")?.trim();
    if (!token) {
      setSubmitError("Your session has expired. Please sign in again.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(apiUrls.stateApo(schemeId), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(buildStateApoPayload(years, components))
      });

      if (!response.ok) {
        throw new Error(await getApiErrorMessage(response));
      }

      setSubmitSuccess("Annual plan operation submitted successfully.");
    } catch (error) {
      console.error("Error submitting annual plan operation:", error);
      setSubmitError(error instanceof Error ? error.message : "Failed to submit annual plan operation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const navigation = (
    <Box sx={{ display: "flex", height: "100%", flexDirection: "column", px: 2, py: 2.5 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 1, pb: 4 }}>
        <Box>
          <Typography sx={{ color: "#fff", fontSize: 15, fontWeight: 800, lineHeight: 1.2 }}>CAMPA</Typography>
          <Typography sx={{ color: "#bfd5c7", fontSize: 10, letterSpacing: 1 }}>SCHEME MIS</Typography>
        </Box>
      </Stack>

      <List disablePadding>
        <ListItemButton
          component={RouterLink}
          to={dashboardUrl}
          selected
          onClick={() => setMobileNavOpen(false)}
          sx={{
            mb: 0.5,
            borderRadius: 1,
            color: "#fff",
            "&.Mui-selected": { bgcolor: "#286347" },
            "&.Mui-selected:hover": { bgcolor: "#286347" }
          }}
        >
          <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}>
            <DashboardOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Dashboard" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
        </ListItemButton>
      </List>

      <Box sx={{ flexGrow: 1 }} />
      <Divider sx={{ borderColor: "rgba(255,255,255,0.18)", mb: 1 }} />
      <Button
        color="inherit"
        startIcon={<LogoutIcon />}
        onClick={() => logoutAndNavigate(navigate)}
        sx={{ justifyContent: "flex-start", px: 1.25, color: "#e4efe7", textTransform: "none" }}
      >
        Log out
      </Button>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", height: "100vh", overflow: "hidden", bgcolor: "#f3f6f3", color: "#23332d" }}>
      {isMobile ? (
        <Drawer
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
          PaperProps={{ sx: { width: drawerWidth, bgcolor: "#174b35" } }}
        >
          {navigation}
        </Drawer>
      ) : (
        <Box component="aside" sx={{ width: drawerWidth, height: "100vh", flexShrink: 0, bgcolor: "#174b35" }}>
          {navigation}
        </Box>
      )}

      <Box component="main" sx={{ minWidth: 0, height: "100vh", flexGrow: 1, overflowY: "auto" }}>
        <AppBar
          position="sticky"
          elevation={0}
          sx={{ bgcolor: "#fff", color: "#1d382b", borderBottom: "1px solid #e1e9e3" }}
        >
          <Toolbar sx={{ minHeight: 76, gap: 1.5 }}>
            {isMobile && (
              <IconButton aria-label="Open navigation" onClick={() => setMobileNavOpen(true)} edge="start">
                <MenuIcon />
              </IconButton>
            )}
            <Box sx={{ flexGrow: 1 }}>
              <Typography sx={{ color: "#6a8176", fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
                DISTRICT / DIVISIONAL FOREST OFFICER
              </Typography>
              <Typography component="h1" sx={{ mt: 0.25, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
                Dashboard
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 11, fontWeight: 700 }}>
                DFO
              </Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userEmail || "DFO account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, md: 3 } }}>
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
                Enter component details, activities, sub activities and year-wise targets for the annual plan operation.
              </Typography>
            </Box>

            <Stack spacing={1.75}>
              {components.map((component, componentIndex) => {
                const tableWidth = 1380 + Math.max(0, years.length - 5) * 128;
                return (
                  <Paper
                    key={component.id}
                    variant="outlined"
                    sx={{ overflow: "hidden", borderColor: "#1a6048", borderRadius: 2, bgcolor: "#eff6f2" }}
                  >
                    <Box sx={{ px: 2, py: 1, bgcolor: green, color: "#fff" }}>
                      <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Component {componentIndex + 1}</Typography>
                    </Box>

                    <Box sx={{ p: { xs: 1.25, md: 1.75 } }}>
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        alignItems={{ xs: "stretch", md: "center" }}
                        justifyContent="space-between"
                        spacing={1}
                        sx={{ mb: 0.5 }}
                      >
                        <Box>
                          <Typography sx={{ color: green, fontSize: 15, fontWeight: 800 }}>
                            Component, Activities &amp; Sub Activities
                          </Typography>
                          <Typography sx={{ color: "#64736b", fontSize: 11.5 }}>
                            Enter year-wise targets for the component, then add its activities and sub activities with their targets. Year 1–5 are shown by default; add more years if required.
                          </Typography>
                        </Box>
                        <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1} sx={{ flexShrink: 0 }}>
                          <Typography sx={{ color: "#68766f", fontSize: 11 }}>Years: {years.length}</Typography>
                          <IconButton
                            type="button"
                            aria-label="Remove last added year"
                            title="Remove last added year"
                            onClick={removeYear}
                            disabled={years.length <= 5}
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
                        </Stack>
                      </Stack>

                      <TableContainer sx={{ width: "100%", maxWidth: "100%", minWidth: 0, borderRadius: 0.75, bgcolor: "#fff", overflowX: "auto" }}>
                        <Table
                          size="small"
                          sx={{
                            width: years.length <= 5 ? "100%" : tableWidth,
                            minWidth: tableWidth,
                            tableLayout: "fixed",
                            "& .MuiTableHead-root .MuiTableCell-root": {
                              borderRight: "1px solid rgba(255,255,255,0.5)",
                              borderBottom: "1px solid rgba(255,255,255,0.5)"
                            }
                          }}
                        >
                          <TableHead>
                            <TableRow>
                              <TableCell rowSpan={2} sx={{ width: 54, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                S. No.
                              </TableCell>
                              <TableCell rowSpan={2} sx={{ width: 250, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                Component / Activity /<br /> Sub Activity
                              </TableCell>
                              <TableCell rowSpan={2} sx={{ width: 78, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                Unit
                              </TableCell>
                              {years.map((year) => (
                                <TableCell key={year} colSpan={2} sx={{ textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                  Year {year}
                                </TableCell>
                              ))}
                              <TableCell colSpan={2} sx={{ textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                Total
                              </TableCell>
                              <TableCell rowSpan={2} sx={{ width: 170, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
                                JUSTIFICATION
                              </TableCell>
                              <TableCell rowSpan={2} sx={{ width: 52, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 10, fontWeight: 700 }}>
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
                              <TableCell sx={{ width: 68, minWidth: 68, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 9, fontWeight: 700, lineHeight: 1.2 }}>
                                Physical<br />Target
                              </TableCell>
                              <TableCell sx={{ width: 68, minWidth: 68, textAlign: "center", bgcolor: green, color: "#fff", borderColor: "#ffffff45", fontSize: 9, fontWeight: 700, lineHeight: 1.2 }}>
                                Financial Target<br />(INR)
                              </TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            <TableRow sx={{ bgcolor: "#dcefe5" }}>
                              <TableCell sx={{ borderColor: "#d1e4d9", textAlign: "center", fontSize: 11, fontWeight: 700 }}>
                                {componentIndex + 1}
                              </TableCell>
                              <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                                <TextField
                                  size="small"
                                  fullWidth
                                  placeholder="Enter Component"
                                  value={component.name}
                                  onChange={(event) => updateComponentField(component.id, "name", event.target.value)}
                                  sx={textInputSx}
                                />
                              </TableCell>
                              <TableCell sx={{ p: 0.5, borderColor: "#d1e4d9" }}>
                                <TextField
                                  type="number"
                                  size="small"
                                  fullWidth
                                  placeholder="Unit"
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
                                componentIndex={componentIndex}
                                activityIndex={activityIndex}
                                years={years}
                                onActivityNameChange={(value) => updateActivityName(component.id, activity.id, value)}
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
            {submitSuccess && <Alert severity="success" sx={{ mt: 1.5 }}>{submitSuccess}</Alert>}

            <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2.25 }}>
              <Button
                type="button"
                onClick={handleSubmitApo}
                disabled={isSubmitting}
                variant="contained"
                sx={{ bgcolor: green, textTransform: "none", fontSize: 12, fontWeight: 700, "&:hover": { bgcolor: "#073c2c" } }}
              >
                {isSubmitting ? "Submitting..." : "Submit"}
              </Button>
            </Stack>
          </Paper>
        </Container>
      </Box>
    </Box>
  );
}

function ActivityRows({
  component,
  activity,
  componentIndex,
  activityIndex,
  years,
  onActivityNameChange,
  onAddSubActivity,
  onRemoveActivity,
  onSubActivityFieldChange,
  onSubActivityTargetChange,
  onRemoveSubActivity
}) {
  return (
    <>
      <TableRow sx={{ bgcolor: "#fff4d8" }}>
        <TableCell sx={{ borderColor: "#f0e2bd", borderLeft: "5px solid #e5a317", textAlign: "center", color: "#8d6810", fontSize: 11, fontWeight: 700 }}>
          {componentIndex + 1}.{activityIndex + 1}
        </TableCell>
        <TableCell colSpan={years.length * 2 + 5} sx={{ p: 0.5, borderColor: "#f0e2bd" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
            <TextField
              size="small"
              placeholder="Enter Activity"
              value={activity.name}
              onChange={(event) => onActivityNameChange(event.target.value)}
              sx={{ ...textInputSx, width: { xs: "100%", sm: 390 } }}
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
            <TextField
              size="small"
              fullWidth
              placeholder="Enter Sub Activity"
              value={subActivity.name}
              onChange={(event) => onSubActivityFieldChange(component.id, subActivity.id, "name", event.target.value)}
              sx={textInputSx}
            />
          </TableCell>
          <TableCell sx={{ p: 0.5, borderColor: "#d6e5f1" }}>
            <TextField
              type="number"
              size="small"
              fullWidth
              placeholder="Unit"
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

export default DFODashboard;
