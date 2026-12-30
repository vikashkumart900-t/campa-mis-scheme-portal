//component to get major objectives for a given scheme
import { useEffect, useState } from "react";
import { apiUrls } from "../../api/urls";

export function useMajorObjectives(schemeId) {
  const [state, setState] = useState({ schemeId, status: "loading", objectives: [], error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadObjectives = async () => {
      try {
        const selectedSchemeId = Number(schemeId);
        if (!Number.isSafeInteger(selectedSchemeId) || selectedSchemeId <= 0) {
          throw new Error("A valid scheme ID is required.");
        }
        const token = sessionStorage.getItem("campaJwt")?.trim();
        if (!token || token.toLowerCase() === "authenticated") {
          throw new Error("Your session is missing an access token. Please sign in again.");
        }
        const response = await fetch(apiUrls.majorObjectives(selectedSchemeId), {
          headers: { Authorization: /^Bearer\s/i.test(token) ? token : `Bearer ${token}` },
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data) || data.some((objective) => (
          !Number.isSafeInteger(objective?.objectiveId) || objective.objectiveId <= 0
          || typeof objective.majorObjective !== "string" || !objective.majorObjective.trim()
        )) || new Set(data.map((objective) => objective.objectiveId)).size !== data.length) {
          throw new Error("The major objectives API returned unexpected data.");
        }
        if (!controller.signal.aborted) {
          setState({ schemeId, status: "ready", objectives: data, error: "" });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ schemeId, status: "error", objectives: [], error: error instanceof Error ? error.message : "Unable to load major objectives." });
        }
      }
    };
    loadObjectives();
    return () => controller.abort();
  }, [schemeId, attempt]);

  const isCurrent = state.schemeId === schemeId;
  return {
    objectives: isCurrent ? state.objectives : [],
    objectivesLoading: !isCurrent || state.status === "loading",
    objectivesError: isCurrent ? state.error : "",
    retryObjectives: () => {
      setState({ schemeId, status: "loading", objectives: [], error: "" });
      setAttempt((current) => current + 1);
    }
  };
}
