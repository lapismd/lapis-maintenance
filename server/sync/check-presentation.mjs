/** Adapt immutable GitHub check facts to the staged dashboard's display contract. */
export function presentChecks(details = []) {
  return details.map(({ id, name, state, url }) => ({
    id,
    name,
    url,
    state:
      state === "SUCCESS"
        ? "passing"
        : [
              "PENDING",
              "EXPECTED",
              "QUEUED",
              "IN_PROGRESS",
              "WAITING",
              "REQUESTED",
            ].includes(state)
          ? "pending"
          : [
                "FAILURE",
                "ERROR",
                "TIMED_OUT",
                "CANCELLED",
                "ACTION_REQUIRED",
                "STALE",
                "STARTUP_FAILURE",
              ].includes(state)
            ? "failing"
            : "none",
    label:
      {
        SUCCESS: "Passed",
        FAILURE: "Failed",
        PENDING: "Running",
        EXPECTED: "Expected",
        SKIPPED: "Skipped",
        NEUTRAL: "Neutral",
      }[state] ?? state.toLowerCase().replaceAll("_", " "),
  }));
}
