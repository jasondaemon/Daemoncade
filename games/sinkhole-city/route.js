const action = new URLSearchParams(location.search).get("room");
location.replace(
  ["host", "join"].includes(action)
    ? "metro/match.html?room=" + action + location.hash
    : "metro/?revision=1.4.0",
);
