export const STORAGE_KEY = "daemoncade.launcher.v1";
export const SPOTLIGHT = [
  "meddle",
  "racecar",
  "sinkhole-city",
  "circuit-rush",
  "neon-breaker",
  "pinball",
  "the-names-we-own",
  "casey",
];
export const ART = {
  "caption-chaos": { image: "games/caption-chaos/cover-v1.webp", tile: true },
  meddle: {
    image: "arcade/assets/meddle-stage-v1.webp",
    position: "38% 50%",
    wide: true,
    style: "serif",
    description:
      "Grow a civilization on a world you shape, then lead it against rival gods.",
  },
  racecar: { position: "50% 62%", style: "speed" },
  "circuit-rush": { position: "50% 53%", style: "speed" },
  "sinkhole-city": { position: "50% 52%" },
  pinball: { position: "50% 46%" },
};
export function releaseStage(game) {
  const stage = String(game.release_stage || "").toLowerCase();
  if (stage === "stable") return "stable";
  if (stage.startsWith("beta") || stage.startsWith("rc")) return "beta";
  if (stage) return "alpha";
  return /alpha/i.test(game.version)
    ? "alpha"
    : /beta|rc/i.test(game.version)
      ? "beta"
      : "stable";
}
export function multiplayerKind(game) {
  if (game.multiplayer?.online === true) return "online";
  return game.slug === "meddle" ? "preview" : null;
}
export function catalogGames(raw) {
  if (!raw || !Array.isArray(raw.games)) throw new Error("Invalid catalog");
  const seen = new Set();
  return raw.games
    .slice(0, 200)
    .filter(
      (g) =>
        g &&
        /^[a-z0-9][a-z0-9-]{0,79}$/.test(g.slug) &&
        !seen.has(g.slug) &&
        typeof g.title === "string" &&
        /^[\w.-]+\.(png|jpe?g|webp|svg)$/i.test(g.icon) &&
        !!seen.add(g.slug),
    )
    .map((g) => ({
      ...g,
      title: g.title.slice(0, 100),
      summary: String(g.summary || "").slice(0, 600),
      category: String(g.category || "Arcade").slice(0, 40),
      players: String(g.players || "Solo").slice(0, 80),
      controls: String(g.controls || "").slice(0, 160),
    }));
}
export function initialState(raw, catalog) {
  const known = new Set(catalog.map((g) => g.slug));
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw) && raw.version === 1
      ? raw
      : {};
  const favorites = Array.isArray(source.favorites)
    ? [...new Set(source.favorites.filter((s) => known.has(s)))].slice(0, 200)
    : [];
  const recent = Array.isArray(source.recent)
    ? source.recent
        .filter(
          (r) =>
            r && known.has(r.slug) && Number.isSafeInteger(r.at) && r.at > 0,
        )
        .sort((a, b) => b.at - a.at)
        .filter((r, i, a) => a.findIndex((n) => n.slug === r.slug) === i)
        .slice(0, 12)
        .map((r) => ({ slug: r.slug, at: r.at }))
    : [];
  return {
    version: 1,
    favorites,
    recent,
    sound: source.sound === true,
    showProd: source.showProd !== false,
    showAlpha: source.showAlpha === true,
    showBeta: source.showBeta === true,
    selected: known.has(source.selected)
      ? source.selected
      : known.has("meddle")
        ? "meddle"
        : catalog[0]?.slug || "",
  };
}
export function collection(
  games,
  state,
  { view = "all", genre = "All", query = "", multiplayerOnly = false } = {},
) {
  const q = query.trim().toLocaleLowerCase();
  let result = games.filter(
    (g) =>
      (releaseStage(g) === "stable"
        ? state.showProd !== false
        : (releaseStage(g) === "alpha"
          ? state.showAlpha === true
          : state.showBeta === true)) &&
      (!multiplayerOnly || multiplayerKind(g) !== null) &&
      (genre === "All" || g.category === genre) &&
      (!q ||
        `${g.title} ${g.category} ${g.summary}`
          .toLocaleLowerCase()
          .includes(q)),
  );
  if (view === "favorites")
    result = result.filter((g) => state.favorites.includes(g.slug));
  if (view === "recent")
    return result
      .filter((g) => state.recent.some((r) => r.slug === g.slug))
      .sort(
        (a, b) =>
          state.recent.findIndex((r) => r.slug === a.slug) -
          state.recent.findIndex((r) => r.slug === b.slug),
      );
  return result.sort((a, b) => {
    const ai = SPOTLIGHT.indexOf(a.slug),
      bi = SPOTLIGHT.indexOf(b.slug);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
}
export function toggleFavorite(state, slug) {
  return {
    ...state,
    favorites: state.favorites.includes(slug)
      ? state.favorites.filter((s) => s !== slug)
      : [...state.favorites, slug],
  };
}
export function recordLaunch(state, slug, at = Date.now()) {
  return {
    ...state,
    selected: slug,
    recent: [
      { slug, at },
      ...state.recent.filter((r) => r.slug !== slug),
    ].slice(0, 12),
  };
}
export function neighbor(games, selected, direction) {
  if (!games.length) return null;
  const at = games.findIndex((g) => g.slug === selected);
  return games[
    at < 0
      ? direction < 0
        ? games.length - 1
        : 0
      : (at + direction + games.length) % games.length
  ].slug;
}
export function gameURL(game) {
  return `games/${encodeURIComponent(game.slug)}/`;
}
export function iconURL(game) {
  return `${gameURL(game)}${encodeURIComponent(game.icon)}`;
}
export function artURL(game) {
  return ART[game.slug]?.image || iconURL(game);
}
