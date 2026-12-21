# Racecar 1.2.0 — stable, build 54

## Verified on development builds

- 144 automated checks across Racecar and shared arcade code.
- All 20 layouts rendered. A complete browser race reached championship
  payout and returned to the garage.
- Renderer stress covered 30 scene rebuilds and 150 car previews.
  Resource counts held at 425 geometries and 11 textures across six cycles.
- Emulated mobile garage, simultaneous steering and throttle, cancellation,
  pause and resume passed.
- Eight drivers on the dev relay passed pause, recovery and rematch checks.
- Career storage remains compatible with `racecar_careers_v1`.

## Follow-up testing

Physical iPhone and Android interruption recovery, sustained frame pacing
on midrange phones and full human career balance remain unverified.

## Production handoff

Before publishing the client, follow the [Racecar relay instructions](../../tools/rooms/README.md#racecar-120).
Allow protocol 1.2.0 with eight seats, retain the four-seat limit for 1.1.0
and verify eight clients sharing Wi-Fi. Production rollout belongs to Sol.

Follow [the deployment workflow](../../DEVELOPMENT.md#promote-tested-work-to-production).
For rollback, revert the relevant release commits without removing player saves.
