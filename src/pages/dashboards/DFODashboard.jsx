import { useEffect, useRef, useState } from "react";
import {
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
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme
} from "@mui/material";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiUrls } from "../../api/urls";
import { logoutAndNavigate } from "../../api/logout";
import { SuccessModal } from "../../components/ui";
import CreateDfoApoPage from "./CreateDfoApoPage";
import DfoApoListingPage from "./DfoApoListingPage";

const drawerWidth = 256;

const createTarget = () => ({ physical: "0" });
const createSubActivity = (id, yearCount = 5) => ({
  id,
  name: "",
  unit: "",
  unitType: "",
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
  majorObjective: "",
  unit: "",
  unitType: "",
  justification: "",
  targets: Array.from({ length: yearCount }, createTarget),
  activities: []
});

function createInitialComponents() {
  return [{
    id: "component-1",
    name: "",
    majorObjective: "",
    unit: "",
    unitType: "",
    justification: "",
    targets: Array.from({ length: 5 }, createTarget),
    activities: []
  }];
}

function numericValue(value) {
  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : 0;
}

function financialTargetFor(unit, physicalTarget) {
  return String(Number((numericValue(unit) * numericValue(physicalTarget)).toFixed(2)));
}

function rateFromUnit(value, unitType) {
  const rawValue = String(value ?? "").trim();
  const type = String(unitType ?? "").trim();
  const rate = type && rawValue.endsWith(type)
    ? rawValue.slice(0, -type.length).trim()
    : rawValue;
  if (rate && (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(rate) || !Number.isFinite(Number(rate)))) {
    throw new Error("The state APO API returned an invalid rate per unit.");
  }
  return rate;
}

function buildStateApoPayload(years, components) {
  const createTargets = (targets, unit) => years.map((yearNumber, index) => {
    const physicalTarget = numericValue(targets[index]?.physical);
    return {
      yearNumber,
      physicalTarget,
      financialTarget: Number(targets[index]?.financial ?? financialTargetFor(unit, physicalTarget))
    };
  });

  return {
    years: years.map((yearNumber) => ({ yearNumber, yearLabel: `Year ${yearNumber}` })),
    components: components.map((component, componentIndex) => ({
      componentName: String(component.name || "").trim(),
      majorObjective: component.majorObjective,
      unit: String(component.unit || ""),
      unitType: String(component.unitType || "").trim(),
      justification: String(component.justification || "").trim(),
      displayOrder: componentIndex + 1,
      targets: createTargets(component.targets, component.unit),
      activities: component.activities.map((activity, activityIndex) => ({
        activityName: String(activity.name || "").trim(),
        displayOrder: activityIndex + 1,
        subActivities: activity.subActivities.map((subActivity, subActivityIndex) => ({
          subActivityName: String(subActivity.name || "").trim(),
          unit: String(subActivity.unit || ""),
          unitType: String(subActivity.unitType || "").trim(),
          justification: String(subActivity.justification || "").trim(),
          displayOrder: subActivityIndex + 1,
          targets: createTargets(subActivity.targets, subActivity.unit)
        }))
      }))
    }))
  };
}

function mapStateApoResponse(responseData) {
  if (responseData == null) return null;

  if (
    typeof responseData === "object" &&
    (!Object.prototype.hasOwnProperty.call(responseData, "years") ||
      !Object.prototype.hasOwnProperty.call(responseData, "components"))
  ) {
    const nestedData = responseData.data ?? responseData.result;
    if (nestedData && typeof nestedData === "object") {
      responseData = nestedData;
    }
  }

  if (responseData == null) return null;

  if (
    !responseData ||
    typeof responseData !== "object" ||
    (!Array.isArray(responseData.years) && !Array.isArray(responseData.components))
  ) {
    throw new Error("The state APO API returned unexpected data.");
  }

  const hasYears = Array.isArray(responseData.years) && responseData.years.length > 0;
  const hasComponents = Array.isArray(responseData.components) && responseData.components.length > 0;
  if (!hasYears && !hasComponents) return null;

  const years = responseData.years
    .map((year) => Number(year?.yearNumber))
    .sort((firstYear, secondYear) => firstYear - secondYear);

  if (years.some((year) => !Number.isSafeInteger(year) || year <= 0) || new Set(years).size !== years.length) {
    throw new Error("The state APO API returned invalid year data.");
  }

  const mapTargets = (targets) => {
    const targetsByYear = new Map(
      (Array.isArray(targets) ? targets : []).map((target) => [Number(target.yearNumber), target])
    );
    return years.map((yearNumber) => {
      const target = targetsByYear.get(yearNumber);
      const financial = target?.financialTarget;
      if (financial != null && (String(financial).trim() === "" || !Number.isFinite(Number(financial)) || Number(financial) < 0)) {
        throw new Error("The state APO API returned an invalid financial target.");
      }
      return {
        physical: String(target?.physicalTarget ?? 0),
        ...(financial != null ? { financial: String(financial) } : {})
      };
    });
  };

  return {
    years,
    components: responseData.components.map((component, componentIndex) => ({
      id: `api-component-${component.id ?? componentIndex}`,
      name: String(component.componentName ?? ""),
      majorObjective: String(component.majorObjective ?? ""),
      unit: rateFromUnit(component.unit, component.unitType),
      unitType: String(component.unitType ?? ""),
      justification: String(component.justification ?? ""),
      targets: mapTargets(component.targets),
      activities: (Array.isArray(component.activities) ? component.activities : []).map((activity, activityIndex) => ({
        id: `api-activity-${activity.id ?? `${componentIndex}-${activityIndex}`}`,
        name: String(activity.activityName ?? ""),
        subActivities: (Array.isArray(activity.subActivities) ? activity.subActivities : []).map((subActivity, subActivityIndex) => ({
          id: `api-sub-activity-${subActivity.id ?? `${componentIndex}-${activityIndex}-${subActivityIndex}`}`,
          name: String(subActivity.subActivityName ?? ""),
          unit: rateFromUnit(subActivity.unit, subActivity.unitType),
          unitType: String(subActivity.unitType ?? ""),
          justification: String(subActivity.justification ?? ""),
          targets: mapTargets(subActivity.targets)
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

function DFODashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [years, setYears] = useState([1]);
  const [components, setComponents] = useState(createInitialComponents);
  const [isLoadingApo, setIsLoadingApo] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const nextItemId = useRef(1);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const userName = sessionStorage.getItem("campaUserName");
  const officeName = sessionStorage.getItem("campaOfficeName");
  const officeId = sessionStorage.getItem("campaOfficeId");
  const isCreateApo = location.pathname.endsWith("/create-apo");
  const schemeId = searchParams.get("schemeId");
  const dashboardQuery = searchParams.toString();
  const dashboardUrl = dashboardQuery
    ? `/dashboard/districtForestOfficer?${dashboardQuery}`
    : "/dashboard/districtForestOfficer";
  const createApoUrl = dashboardQuery
    ? `/dashboard/districtForestOfficer/create-apo?${dashboardQuery}`
    : "/dashboard/districtForestOfficer/create-apo";

  useEffect(() => {
    if (!isCreateApo) return undefined;

    const controller = new AbortController();
    const loadStateApo = async () => {
      setLoadError("");
      setIsLoadingApo(true);

      const token = sessionStorage.getItem("campaJwt")?.trim();
      if (!schemeId) {
        setLoadError("A scheme ID is required to load annual plan operation details.");
        setIsLoadingApo(false);
        return;
      }
      if (!officeId) {
        setLoadError("An office ID is required to load annual plan operation details.");
        setIsLoadingApo(false);
        return;
      }
      if (!token || token.toLowerCase() === "authenticated") {
        setLoadError("Your session has expired. Please sign in again.");
        setIsLoadingApo(false);
        return;
      }

      try {
        const authorization = /^Bearer\s/i.test(token) ? token : `Bearer ${token}`;
        const response = await fetch(apiUrls.fetchStateApo(schemeId, officeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });

        if (response.status === 204 || response.status === 404) {
          return;
        }

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response));
        }

        const responseText = await response.text();
        if (!responseText.trim()) return;

        const responseData = JSON.parse(responseText);
        const stateApo = mapStateApoResponse(responseData);
        if (stateApo) {
          setYears(stateApo.years);
          setComponents(stateApo.components);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error loading annual plan operation:", error);
          setLoadError(error instanceof Error ? error.message : "Failed to load annual plan operation.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingApo(false);
        }
      }
    };

    loadStateApo();
    return () => controller.abort();
  }, [isCreateApo, schemeId, officeId]);

  const updateComponent = (componentId, update) => {
    setComponents((currentComponents) => currentComponents.map((component) => (
      component.id === componentId ? update(component) : component
    )));
  };

  const updateTarget = (componentId, subActivityId, yearIndex, field, value) => {
    updateComponent(componentId, (component) => {
      if (!subActivityId) {
        const targets = [...component.targets];
        targets[yearIndex] = { ...targets[yearIndex], [field]: value, ...(field === "physical" ? { financial: undefined } : {}) };
        return { ...component, targets };
      }

      return {
        ...component,
        activities: component.activities.map((activity) => ({
          ...activity,
          subActivities: activity.subActivities.map((subActivity) => {
            if (subActivity.id !== subActivityId) return subActivity;
            const targets = [...subActivity.targets];
            targets[yearIndex] = { ...targets[yearIndex], [field]: value, ...(field === "physical" ? { financial: undefined } : {}) };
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
    const componentId = `component-${nextItemId.current++}`;
    setComponents((currentComponents) => [
      ...currentComponents,
      createComponent(componentId, years.length)
    ]);
  };

  const removeComponent = (componentId) => {
    setComponents((currentComponents) => (
      currentComponents.filter((component) => component.id !== componentId)
    ));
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
    updateComponent(componentId, (component) => ({
      ...component,
      [field]: value,
      ...(field === "unit" ? { targets: component.targets.map((target) => ({ ...target, financial: undefined })) } : {})
    }));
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
          ? {
              ...subActivity,
              [field]: value,
              ...(field === "unit" ? { targets: subActivity.targets.map((target) => ({ ...target, financial: undefined })) } : {})
            }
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

    const officeId = Number(sessionStorage.getItem("campaOfficeId"));
    if (!Number.isSafeInteger(officeId) || officeId <= 0) {
      setSubmitError("Your account is missing a valid office ID. Please sign in again.");
      return;
    }

    const stateName = sessionStorage.getItem("campaStateName")?.trim();
    if (!stateName) {
      setSubmitError("Your account is missing a state name. Please sign in again.");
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
        body: JSON.stringify({ officeId, stateName, ...buildStateApoPayload(years, components) })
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
          selected={!isCreateApo}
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
        <ListItemButton
          component={RouterLink}
          to={createApoUrl}
          selected={isCreateApo}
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
            <AssignmentOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Create APO" slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }} />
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
                {isCreateApo ? "Create APO" : "Dashboard"}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: "#e0eee2", color: "#174b35", fontSize: 11, fontWeight: 700 }}>
                DFO
              </Avatar>
              {!isMobile && (
                <Typography noWrap sx={{ maxWidth: 260, color: "#46564e", fontSize: 13 }}>
                  {userName || "DFO account"}
                </Typography>
              )}
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, md: 3 } }}>
          {isCreateApo ? (
            <CreateDfoApoPage
              years={years}
              components={components}
              isLoadingApo={isLoadingApo}
              loadError={loadError}
              isSubmitting={isSubmitting}
              submitError={submitError}
              addYear={addYear}
              removeYear={removeYear}
              updateComponentField={updateComponentField}
              updateTarget={updateTarget}
              updateActivityName={updateActivityName}
              addSubActivity={addSubActivity}
              removeActivity={removeActivity}
              updateSubActivityField={updateSubActivityField}
              removeSubActivity={removeSubActivity}
              addActivity={addActivity}
              addComponent={addComponent}
              removeComponent={removeComponent}
              handleSubmitApo={handleSubmitApo}
            />
          ) : (
            <>
              <Typography component="h6" sx={{ mb: 2, color: "#0b503b", fontSize: 22, fontWeight: 800, lineHeight: 1.25 }}>
                {officeName ? `DFO Dashboard - ${officeName}` : "DFO Dashboard"}
              </Typography>
              <DfoApoListingPage schemeId={schemeId} officeId={officeId} />
            </>
          )}
        </Container>
      </Box>
      <SuccessModal
        open={Boolean(submitSuccess)}
        title="Submitted successfully"
        message={submitSuccess}
        onClose={() => setSubmitSuccess("")}
        buttonText="OK"
      />
    </Box>
  );
}

export default DFODashboard;
