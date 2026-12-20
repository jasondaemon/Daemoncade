# Daemoncade game development

When the user says **“optimize for mobile”**, asks for phone or tablet support,
or requests a mobile-ready game, read and apply the entire
[mobile readiness standard](docs/MOBILE.md). Treat it as the default for new
games and preserve it whenever changing a game with `mobile_ready: true`.
This applies to solo, shared-device and online modes.

Inspect the complete play loop, implement the applicable fixes, add or update
regression coverage and run the checks. Include touch capture, browser gestures,
accessibility, layout, performance and interruption recovery even when the
request mentions only one device. Respect narrower explicit requests.
Report tested modes, viewports, devices, outstanding issues and any checks
limited to emulation. Follow [CONTRIBUTING.md](CONTRIBUTING.md) for packaging
and [DEVELOPMENT.md](DEVELOPMENT.md) for release workflow.
