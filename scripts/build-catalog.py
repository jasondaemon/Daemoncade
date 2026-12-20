#!/usr/bin/env python3
"""Build the browser-readable Daemoncade catalog from per-game metadata."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RELEASE_STAGES = {"alpha", "beta", "stable"}
ORIENTATIONS = {"auto", "portrait", "landscape"}
SEMVER = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$")


def main() -> None:
    games = []
    for metadata_path in sorted((ROOT / "games").glob("*/game.json")):
        game = json.loads(metadata_path.read_text(encoding="utf-8"))
        slug = metadata_path.parent.name
        if game.get("slug") != slug:
            raise SystemExit(f"{metadata_path}: slug must be {slug!r}")
        if not SEMVER.fullmatch(str(game.get("version", ""))):
            raise SystemExit(f"{metadata_path}: version must be a Semantic Versioning value")
        if game.get("release_stage") not in RELEASE_STAGES:
            raise SystemExit(
                f"{metadata_path}: release_stage must be one of {sorted(RELEASE_STAGES)}"
            )
        if "mobile_ready" in game and not isinstance(game["mobile_ready"], bool):
            raise SystemExit(f"{metadata_path}: mobile_ready must be true or false")
        if game.get("orientation", "auto") not in ORIENTATIONS:
            raise SystemExit(
                f"{metadata_path}: orientation must be one of {sorted(ORIENTATIONS)}"
            )
        icon = game.get("icon")
        if not icon or not (metadata_path.parent / icon).is_file():
            raise SystemExit(f"{metadata_path}: icon {icon!r} does not exist")
        if not (metadata_path.parent / "index.html").is_file():
            raise SystemExit(f"{metadata_path}: index.html does not exist")
        if (metadata_path.parent / "app.html").is_file() and (metadata_path.parent / "app-manifest.json").is_file():
            game["home_screen"] = True
        games.append(game)

    games.sort(key=lambda game: game["order"], reverse=True)
    destination = ROOT / "catalog.json"
    destination.write_text(
        json.dumps({"games": games}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    markdown = [
        "# Daemoncade game catalog",
        "",
        "Every game is versioned independently. Its icon, metadata, and playable files travel together in its directory.",
        "",
        "This page is generated from the per-game `game.json` files by `./scripts/build-catalog.py`.",
        "",
    ]
    for stage in ("stable", "beta", "alpha"):
        stage_games = [game for game in games if game["release_stage"] == stage]
        markdown.extend(
            [
                f"## {stage.title()}",
                "",
                "| Icon | Game | Version | Mobile | About |",
                "| --- | --- | --- | --- | --- |",
            ]
        )
        for game in stage_games:
            summary = str(game["summary"]).replace("|", "\\|").replace("\n", " ")
            markdown.append(
                f'| <img src="../games/{game["slug"]}/{game["icon"]}" width="48" height="48" alt=""> '
                f'| [{game["title"]}](../games/{game["slug"]}/) | `{game["version"]}` '
                f'| {"Yes" if game.get("mobile_ready") else "—"} | {summary} |'
            )
        markdown.append("")

    games_page = ROOT / "docs" / "GAMES.md"
    games_page.write_text("\n".join(markdown), encoding="utf-8")
    print(f"Wrote {destination} and {games_page} with {len(games)} games")


if __name__ == "__main__":
    main()
