import { useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import { apiUrls } from "../../api/urls";

const managedRoles = [
  { code: "IA", label: "Implementing Agency (IA)" },
  { code: "HOD", label: "Head of Department (HOD)" },
  { code: "PD", label: "Programme Division (PD)" }
];
const recognizedAccountStatuses = ["ACTIVE", "INACTIVE", "PENDING_APPROVAL"];

const dashboardPanelSx = {
  border: "1px solid #e1e9e3",
  borderRadius: 2,
  bgcolor: "#fff",
  boxShadow: "0 2px 8px rgba(31, 56, 44, 0.06)"
};

async function readApiResponse(response) {
  const responseText = await response.text();
  let responseData = responseText;

  if (responseText) {
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }
  }

  if (!response.ok) {
    const message = typeof responseData === "object" && responseData !== null
      ? responseData.message || responseData.error
      : responseData;
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return responseData;
}

async function fetchUsersForRole(roleCode, token, signal) {
  const response = await fetch(apiUrls.userAccounts(roleCode), {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });
  const accounts = await readApiResponse(response);

  if (
    !Array.isArray(accounts) ||
    accounts.some((account) =>
      !account ||
      typeof account.email !== "string" ||
      typeof account.fullName !== "string" ||
      typeof account.accountStatus !== "string"
    )
  ) {
    throw new Error(`The ${roleCode} users API returned unexpected data.`);
  }

  return accounts.map((account) => ({ ...account, roleCode }));
}

function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingAccount, setUpdatingAccount] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const accountCounts = {
    total: users.length,
    active: users.filter((user) => user.accountStatus === "ACTIVE").length,
    inactive: users.filter((user) => user.accountStatus === "INACTIVE").length,
    pending: users.filter((user) => user.accountStatus === "PENDING_APPROVAL").length
  };

  useEffect(() => {
    const controller = new AbortController();
    const token = sessionStorage.getItem("campaJwt");

    const loadUsers = async () => {
      setLoading(true);
      setLoadError("");

      if (!token) {
        setLoadError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        const roleAccounts = await Promise.all(
          managedRoles.map(({ code }) => fetchUsersForRole(code, token, controller.signal))
        );
        if (!controller.signal.aborted) {
          setUsers(roleAccounts.flat());
        }
      } catch (error) {
        if (error.name !== "AbortError" && !controller.signal.aborted) {
          setLoadError(`Unable to load registered users: ${error.message}`);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadUsers();
    return () => controller.abort();
  }, [refreshKey]);

  const handleAccountStatusChange = async (user) => {
    const nextStatus = user.accountStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const accountKey = `${user.roleCode}:${user.email}`;
    const token = sessionStorage.getItem("campaJwt");

    if (!token) {
      setActionError("Your session has expired. Please sign in again.");
      return;
    }

    setUpdatingAccount(accountKey);
    setActionError("");
    try {
      const response = await fetch(apiUrls.userAccountStatus, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: user.email,
          accountStatus: nextStatus
        })
      });
      const updatedAccount = await readApiResponse(response);

      if (
        !updatedAccount ||
        typeof updatedAccount !== "object" ||
        typeof updatedAccount.email !== "string" ||
        !recognizedAccountStatuses.includes(updatedAccount.accountStatus)
      ) {
        throw new Error("The account status API returned unexpected data.");
      }

      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.roleCode === user.roleCode &&
          currentUser.email.toLowerCase() === user.email.toLowerCase()
            ? { ...currentUser, ...updatedAccount, roleCode: user.roleCode }
            : currentUser
        )
      );
    } catch (error) {
      setActionError(`Unable to update ${user.email}: ${error.message}`);
    } finally {
      setUpdatingAccount("");
    }
  };

  return (
    <Stack spacing={2.5}>
      <Paper
        elevation={0}
        sx={{
          ...dashboardPanelSx,
          p: { xs: 2, sm: 2.5 },
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap"
        }}
      >
        <Stack direction="row" spacing={1.75} alignItems="center">
          <Avatar
            variant="rounded"
            sx={{ width: 48, height: 48, bgcolor: "#e8f5ec", color: "#16813b", borderRadius: 2 }}
          >
            <ManageAccountsOutlinedIcon />
          </Avatar>
          <Box>
            <Typography sx={{ color: "#6a8176", fontSize: 10, fontWeight: 700, letterSpacing: 1.1 }}>
              ACCOUNT DIRECTORY
            </Typography>
            <Typography component="h2" sx={{ mt: 0.25, color: "#23332d", fontSize: 21, fontWeight: 700 }}>
              User Management
            </Typography>
            <Typography sx={{ mt: 0.25, color: "#6a8176", fontSize: 13 }}>
              Manage access for registered IA, HOD, and PD accounts.
            </Typography>
          </Box>
        </Stack>
        <Button
          variant="outlined"
          startIcon={<RefreshOutlinedIcon />}
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
          sx={{
            flexShrink: 0,
            minHeight: 40,
            px: 1.75,
            borderColor: "#16813b",
            color: "#08752c",
            fontWeight: 700,
            textTransform: "none",
            "&:hover": { borderColor: "#0f6b30", bgcolor: "#f3fbf5" }
          }}
        >
          Refresh
        </Button>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
          gap: 1.5
        }}
      >
        {[
          { label: "Total accounts", value: accountCounts.total, color: "#174b35", tint: "#e8f5ec" },
          { label: "Active", value: accountCounts.active, color: "#2e7d32", tint: "#e8f5e9" },
          { label: "Inactive", value: accountCounts.inactive, color: "#8a5b00", tint: "#fff3e0" },
          { label: "Pending approval", value: accountCounts.pending, color: "#52647a", tint: "#eef2f6" }
        ].map((item) => (
          <Paper
            key={item.label}
            elevation={0}
            sx={{
              ...dashboardPanelSx,
              p: { xs: 1.5, sm: 2 },
              display: "flex",
              alignItems: "center",
              gap: 1.5
            }}
          >
            <Box
              aria-hidden="true"
              sx={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: 1.5, bgcolor: item.tint }}
            >
              <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: item.color }} />
            </Box>
            <Box>
              <Typography sx={{ color: "#6a8176", fontSize: 11, fontWeight: 600 }}>
                {item.label}
              </Typography>
              <Typography sx={{ mt: 0.25, color: "#23332d", fontSize: 21, lineHeight: 1.2, fontWeight: 700 }}>
                {loading ? "—" : item.value}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
      {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}

      <Paper elevation={0} sx={{ ...dashboardPanelSx, overflow: "hidden" }}>
        <Box
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.75,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            borderBottom: "1px solid #e8eee9"
          }}
        >
          <Box>
            <Typography sx={{ color: "#23332d", fontSize: 14, fontWeight: 700 }}>
              Registered accounts
            </Typography>
            <Typography sx={{ mt: 0.25, color: "#6a8176", fontSize: 12 }}>
              Review account roles and update access status.
            </Typography>
          </Box>
          <Chip
            label={loading ? "Loading" : `${users.length} ${users.length === 1 ? "account" : "accounts"}`}
            size="small"
            sx={{ bgcolor: "#f1f7f2", color: "#286347", fontWeight: 700, fontSize: 11 }}
          />
        </Box>
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table aria-label="Registered user account management" size="medium">
            <TableHead>
              <TableRow sx={{ bgcolor: "#f7faf7" }}>
                {["Name", "Email", "Role", "Status"].map((heading) => (
                  <TableCell
                    key={heading}
                    sx={{ py: 1.5, color: "#52665a", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.45 }}
                  >
                    {heading}
                  </TableCell>
                ))}
                <TableCell align="right" sx={{ py: 1.5, color: "#52665a", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.45 }}>
                  Action
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                    <CircularProgress size={24} aria-label="Loading registered users" />
                  </TableCell>
                </TableRow>
              ) : loadError ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: "#6a8176" }}>
                    User list is unavailable.
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 5, color: "#6a8176" }}>
                    No registered IA, HOD, or PD users found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const accountKey = `${user.roleCode}:${user.email}`;
                  const isUpdating = updatingAccount === accountKey;
                  const isActive = user.accountStatus === "ACTIVE";
                  const roleLabel = managedRoles.find((role) => role.code === user.roleCode)?.label || user.roleCode;

                  return (
                    <TableRow
                      key={accountKey}
                      hover
                      sx={{ "&:last-child td": { borderBottom: 0 }, "&:hover": { bgcolor: "#fbfdfb" } }}
                    >
                      <TableCell sx={{ py: 1.5, minWidth: 180 }}>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Avatar
                            sx={{ width: 34, height: 34, bgcolor: "#e8f5ec", color: "#286347", fontSize: 12, fontWeight: 700 }}
                          >
                            {user.fullName.trim().charAt(0).toUpperCase()}
                          </Avatar>
                          <Typography sx={{ color: "#23332d", fontSize: 13, fontWeight: 600 }}>
                            {user.fullName}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ color: "#52665a", fontSize: 13, whiteSpace: "nowrap" }}>
                        {user.email}
                      </TableCell>
                      <TableCell sx={{ minWidth: 190 }}>
                        <Chip
                          label={roleLabel}
                          size="small"
                          variant="outlined"
                          sx={{ borderColor: "#dce8df", bgcolor: "#fbfdfb", color: "#465b4d", fontSize: 11, fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={user.accountStatus.replaceAll("_", " ")}
                          size="small"
                          sx={{
                            bgcolor: isActive ? "#e8f5e9" : user.accountStatus === "PENDING_APPROVAL" ? "#eef2f6" : "#fff3e0",
                            color: isActive ? "#2e7d32" : user.accountStatus === "PENDING_APPROVAL" ? "#52647a" : "#8a5b00",
                            fontWeight: 700,
                            fontSize: 10
                          }}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ minWidth: 120 }}>
                        <Button
                          size="small"
                          variant={isActive ? "outlined" : "contained"}
                          onClick={() => handleAccountStatusChange(user)}
                          disabled={Boolean(updatingAccount)}
                          sx={isActive
                            ? { borderColor: "#c62828", color: "#c62828", textTransform: "none", fontWeight: 700, "&:hover": { borderColor: "#a51f1f", bgcolor: "#fff8f8" } }
                            : { bgcolor: "#16813b", color: "#fff", textTransform: "none", fontWeight: 700, "&:hover": { bgcolor: "#0f6b30" } }}
                        >
                          {isUpdating ? "Updating..." : isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Stack>
  );
}

export default UserManagementPage;
