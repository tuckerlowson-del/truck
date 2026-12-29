# Asset inventory and licenses

The production workflow downloads the following public-domain / CC0 assets into the game package before either platform is built.

| Asset | Source | License | Use |
|---|---|---|---|
| Semi truck + trailer LOD2 | https://tevy.dev/models/semi-truck | CC0 1.0 | Main player truck |
| Police car | https://www.getcarve.app/assets/car-police-car | CC0 1.0 | Police traffic/checkpoints |
| Truck trailer | https://grab3d.com/models/vehicles/truck-trailer/ | CC0 1.0 | Trailer variants |
| Kenney Car Kit | https://kenney-assets.itch.io/car-kit | CC0 1.0 | NPC vehicles, utility vehicles and props |
| Kenney Interface Sounds | https://kenney.nl/assets/interface-sounds | CC0 1.0 | UI sound effects |

Pinned download URLs are maintained in `scripts/fetch-assets.mjs`. Asset downloads are optional at build time: the game has procedural fallback geometry and synthesized sound layers, so a temporary upstream outage does not prevent an APK or Linux package from building.

The Tevy semi model page documents a 11,042-triangle LOD2 GLB and CC0 1.0 license. The Grab3D light trailer variant is CC0 1.0. The Car Kit and Interface Sounds are CC0 1.0. The project does not bundle ripped assets from commercial trucking games.
