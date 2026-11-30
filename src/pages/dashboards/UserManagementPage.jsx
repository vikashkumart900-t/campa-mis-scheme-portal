import { useEffect, useState } from "react";
import {
  Alert,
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
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}>
        <Box>
          <Typography component="h2" sx={{ color: "#23332d", fontSize: 20, fontWeight: 700 }}>
            User Management
          </Typography>
          <Typography sx={{ mt: 0.5, color: "#6a8176", fontSize: 13 }}>
            Activate or deactivate registered IA, HOD, and PD accounts.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
          sx={{ flexShrink: 0, borderColor: "#16813b", color: "#08752c", textTransform: "none" }}
        >
          Refresh
        </Button>
      </Box>

      {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
      {actionError && <Alert severity="error" role="alert">{actionError}</Alert>}

      <TableContainer component={Paper} elevation={0} sx={{ ...dashboardPanelSx, overflowX: "auto" }}>
        <Table aria-label="Registered user account management" size="medium">
          <TableHead>
            <TableRow sx={{ bgcolor: "#f7faf7" }}>
              <TableCell sx={{ fontWeight: 700, color: "#33483d" }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 700, color: "#33483d" }}>Email</TableCell>
              <TableCell sx={{ fontWeight: 700, color: "#33483d" }}>Role</TableCell>
              <TableCell sx={{ fontWeight: 700, color: "#33483d" }}>Status</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, color: "#33483d" }}>Action</TableCell>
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
                <TableCell colSpan={5} align="center" sx={{ py: 4, color: "#6a8176" }}>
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
                  <TableRow key={accountKey} hover>
                    <TableCell>{user.fullName}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{roleLabel}</TableCell>
                    <TableCell>
                      <Chip
                        label={user.accountStatus.replaceAll("_", " ")}
                        size="small"
                        sx={{
                          bgcolor: isActive ? "#e8f5e9" : "#fff3e0",
                          color: isActive ? "#2e7d32" : "#8a5b00",
                          fontWeight: 700,
                          fontSize: 11
                        }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant={isActive ? "outlined" : "contained"}
                        onClick={() => handleAccountStatusChange(user)}
                        disabled={Boolean(updatingAccount)}
                        sx={isActive
                          ? { borderColor: "#c62828", color: "#c62828", textTransform: "none" }
                          : { bgcolor: "#16813b", color: "#fff", textTransform: "none", "&:hover": { bgcolor: "#0f6b30" } }}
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
    </Stack>
  );
}

export default UserManagementPage;
