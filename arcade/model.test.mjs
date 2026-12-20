import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalogGames,
  initialState,
  collection,
  toggleFavorite,
  recordLaunch,
  neighbor,
  gameURL,
  iconURL,
  multiplayerKind,
  releaseStage,
} from "./model.mjs";
const games = catalogGames({
  games: [
    {
      slug: "racecar",
      title: "Racecar",
      icon: "icon.webp",
      category: "Racing",
      summary: "Race through the city.",
    },
    {
      slug: "meddle",
      title: "Meddle",
      icon: "icon.webp",
      category: "Strategy",
      summary: "Build a civilization.",
    },
    {
      slug: "blockfall",
      title: "Blockfall",
      icon: "icon.png",
      category: "Puzzle",
      summary: "Stack and clear lines.",
    },
  ],
});
const staged = [
  { ...games[0], release_stage: "stable" },
  { ...games[1], release_stage: "beta" },
  { ...games[2], release_stage: "alpha" },
];
test("early releases default off, opt in independently, and retain hidden favorites", () => {
  const state = initialState(
    { version: 1, favorites: ["meddle"], showAlpha: "true" },
    staged,
  );
  assert.equal(state.showAlpha, false);
  assert.equal(state.showBeta, false);
  assert.deepEqual(state.favorites, ["meddle"]);
  assert.deepEqual(
    collection(staged, state).map((g) => g.slug),
    ["racecar"],
  );
  assert.deepEqual(
    collection(staged, { ...state, showBeta: true }).map((g) => g.slug),
    ["meddle", "racecar"],
  );
  assert.deepEqual(
    collection(staged, { ...state, showAlpha: true }).map((g) => g.slug),
    ["racecar", "blockfall"],
  );
  assert.equal(
    initialState({ version: 1, showBeta: true }, staged).showBeta,
    true,
  );
  assert.equal(releaseStage({ release_stage: "rc" }), "beta");
  assert.equal(releaseStage({ release_stage: "preview" }), "alpha");
});
test("production defaults on for existing saves and release stages filter independently", () => {
  assert.equal(initialState({ version: 1 }, staged).showProd, true);
  assert.equal(initialState({ version: 1, showProd: false }, staged).showProd, false);
  for (const showProd of [false, true]) {
    for (const showAlpha of [false, true]) {
      for (const showBeta of [false, true]) {
        const state = initialState({ version: 1, showProd, showAlpha, showBeta }, staged);
        const slugs = collection(staged, state).map(game => game.slug);
        assert.equal(slugs.includes("racecar"), showProd);
        assert.equal(slugs.includes("blockfall"), showAlpha);
        assert.equal(slugs.includes("meddle"), showBeta);
      }
    }
  }
});
test("search, favorites and history respect release visibility", () => {
  const state = initialState(
    { version: 1, favorites: ["meddle"], recent: [{ slug: "meddle", at: 10 }] },
    staged,
  );
  for (const options of [
    { query: "Meddle" },
    { view: "favorites" },
    { view: "recent" },
  ]) {
    assert.equal(collection(staged, state, options).length, 0);
    assert.equal(
      collection(staged, { ...state, showBeta: true }, options)[0].slug,
      "meddle",
    );
  }
});
test("multiplayer includes the Meddle test fixture and explicit online games, not local two-player games", () => {
  const catalog = [
    ...staged,
    {
      ...games[0],
      slug: "online",
      multiplayer: { online: true },
      release_stage: "stable",
    },
    {
      ...games[0],
      slug: "local",
      players: "2 players",
      release_stage: "stable",
    },
  ];
  const state = initialState(null, catalog);
  assert.deepEqual(
    collection(catalog, state, { multiplayerOnly: true }).map((g) => g.slug),
    ["online"],
  );
  assert.deepEqual(
    collection(
      catalog,
      { ...state, showBeta: true },
      { multiplayerOnly: true },
    ).map((g) => g.slug),
    ["meddle", "online"],
  );
  assert.equal(multiplayerKind(staged[1]), "preview");
});
test("unsafe paths, duplicate slugs and invalid catalogs never become launch targets", () => {
  assert.throws(() => catalogGames({ games: null }));
  const input = {
    games: [
      ...games,
      games[0],
      { slug: "../escape", title: "Bad", icon: "icon.webp" },
      { slug: "safe", title: "Bad", icon: "../../secret.svg" },
      { slug: "safe-2", title: "Bad", icon: "https://evil.invalid/a.png" },
    ],
  };
  assert.deepEqual(
    catalogGames(input).map((g) => g.slug),
    ["racecar", "meddle", "blockfall"],
  );
  assert.equal(gameURL(games[0]), "games/racecar/");
  assert.equal(iconURL(games[0]), "games/racecar/icon.webp");
});
test("saved launcher data is scoped, versioned, bounded and reconciled with the real catalog", () => {
  const state = initialState(
    {
      version: 1,
      favorites: ["meddle", "meddle", "missing"],
      selected: "missing",
      sound: "yes",
      recent: [
        { slug: "racecar", at: 100 },
        { slug: "meddle", at: 200 },
        { slug: "racecar", at: 300 },
        { slug: "missing", at: 500 },
        { slug: "blockfall", at: -1 },
      ],
    },
    games,
  );
  assert.deepEqual(state.favorites, ["meddle"]);
  assert.deepEqual(state.recent, [
    { slug: "racecar", at: 300 },
    { slug: "meddle", at: 200 },
  ]);
  assert.equal(state.selected, "meddle");
  assert.equal(state.sound, false);
  for (const bad of [
    null,
    [],
    { version: 8, favorites: ["racecar"] },
    "broken",
  ])
    assert.deepEqual(initialState(bad, games).favorites, []);
});
test("favorites toggle without mutating the caller and filtering never invents game progress", () => {
  const original = initialState(null, games);
  const favorite = toggleFavorite(original, "blockfall");
  assert.deepEqual(original.favorites, []);
  assert.deepEqual(
    collection(games, favorite, { view: "favorites" }).map((g) => g.slug),
    ["blockfall"],
  );
  assert.deepEqual(collection(games, original, { view: "recent" }), []);
  assert.deepEqual(toggleFavorite(favorite, "blockfall").favorites, []);
});
test("recent order follows actual launches, deduplicates and retains at most 12 entries", () => {
  const first = recordLaunch(initialState(null, games), "meddle", 100);
  const second = recordLaunch(first, "racecar", 200);
  const third = recordLaunch(second, "meddle", 300);
  assert.deepEqual(
    collection(games, third, { view: "recent" }).map((g) => g.slug),
    ["meddle", "racecar"],
  );
  assert.equal(first.recent.length, 1);
  assert.equal(third.recent.length, 2);
  let many = initialState(null, games);
  for (let i = 0; i < 30; i++) many = recordLaunch(many, `game-${i}`, i + 1);
  assert.equal(many.recent.length, 12);
});
test("genre and case-insensitive search combine without modifying catalog order", () => {
  const original = games.map((g) => g.slug);
  const state = initialState(null, games);
  assert.equal(
    collection(games, state, { genre: "Racing", query: "CITY" })[0].slug,
    "racecar",
  );
  assert.deepEqual(
    collection(games, state, { genre: "Puzzle", query: "race" }),
    [],
  );
  assert.deepEqual(
    collection(games, state).map((g) => g.slug),
    ["meddle", "racecar", "blockfall"],
  );
  assert.deepEqual(
    games.map((g) => g.slug),
    original,
  );
});
test("carousel wraps in either direction, handles a missing selection, and stays empty safely", () => {
  assert.equal(neighbor(games, "blockfall", 1), "racecar");
  assert.equal(neighbor(games, "racecar", -1), "blockfall");
  assert.equal(neighbor(games, "missing", 1), "racecar");
  assert.equal(neighbor([], null, 1), null);
});
