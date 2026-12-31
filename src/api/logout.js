import { apiUrls } from "./urls";

export async function logoutAndNavigate(navigate) {
  const accessToken = sessionStorage.getItem("campaJwt")?.trim();

  try {
    if (accessToken) {
      const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;
      const response = await fetch(apiUrls.misLogout, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: authorization
        }
      });

      if (!response.ok) {
        throw new Error(`Logout request failed with status ${response.status}`);
      }
    }
  } catch (error) {
    console.error("Server logout request failed.", error);
  } finally {
    sessionStorage.removeItem("campaJwt");
    sessionStorage.removeItem("campaUserEmail");
    sessionStorage.removeItem("campaUserRole");
    sessionStorage.removeItem("campaOfficeName");
    sessionStorage.removeItem("campaOfficeId");
    sessionStorage.removeItem("campaStateName");
    sessionStorage.removeItem("campaUserName");
    sessionStorage.removeItem("implementingAgencyName");
    navigate("/login");
  }
}
