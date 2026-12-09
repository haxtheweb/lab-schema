# lab-schema

[![Project Status: WIP – Initial development is in progress, but there has not yet been a stable, usable release suitable for the public.](https://www.repostatus.org/badges/latest/wip.svg)](https://www.repostatus.org/#wip)
[![CI](https://github.com/haxtheweb/lab-schema/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/haxtheweb/lab-schema/actions/workflows/ci.yml?query=branch%3Amain)
[![License](https://img.shields.io/github/license/haxtheweb/lab-schema)](https://github.com/haxtheweb/lab-schema/blob/main/LICENSE)

The HAX lab spec, its JSON schemas and examples. A lab is a tool that runs in the browser, such as a terminal on a virtual machine, a SOC console or CyberChef. It lives on its own site, and a HAX page shows it in a sandboxed frame. With this spec anyone can build a lab their own way, and any HAX site can embed it.

- **[SPEC.md](SPEC.md)**: the spec, version 1.
- **[schemas/](schemas/)**: JSON Schema (2020-12) for the manifest served at `/.well-known/hax-lab.json`, and for each message of the hax-lab protocol.
- **[scripts/rules.mjs](scripts/rules.mjs)**: the rules JSON Schema can't express, such as "what gets loaded stays on the manifest's origin". Plain ES module, for the browser and Node.
- **[examples/](examples/)**: a manifest with two labs, and one of each message.
- **[tests/invalid/](tests/invalid/)**: manifests and messages the spec must reject.

## The short version

| Tier | The lab provides                   | The page does                                                               |
| ---- | ---------------------------------- | --------------------------------------------------------------------------- |
| 0    | A web address                      | A plain sandboxed frame and a link                                          |
| 1    | A manifest listing its labs        | Shows what a lab says it needs before it loads; can pin a version           |
| 2    | The hax-lab `postMessage` protocol | Sends theme and locale; hears ready, resize and outcomes; asks for evidence |

What a lab reports is a claim, for practice and feedback, never for grades. AI settings and keys never go to the lab.

## Check a manifest

```bash
npm install
npm test
```

`npm test` validates every example and makes sure everything in `tests/invalid/` is rejected. To check your own manifest, add it to `examples/manifests/` in a branch (the tests take it to be served at `https://labs.example.org/.well-known/hax-lab.json`), or compile `schemas/hax-lab.schema.json` with any JSON Schema 2020-12 validator and run `manifestProblems(manifest, manifestUrl)` from `scripts/rules.mjs`.

## Install and releases

```bash
npm install @haxtheweb/lab-schema
```

The package carries the schemas, the examples, SPEC.md and `scripts/rules.mjs` (`import { manifestProblems } from "@haxtheweb/lab-schema/rules"`). It is versioned with the rest of the HAX ecosystem and published by the ubiquity release (`scripts/ubiquity-push.sh` in [haxtheweb/webcomponents](https://github.com/haxtheweb/webcomponents)). To cut a release of just this package, run `npm run release`.

## Contributing

Issues and pull requests are welcome. The maintainers can add the haxtheweb CLA check (`cla.yml`, as in waypoint-schema) once the repository has its `CLA_ACCESS_TOKEN` secret.

## Related

- Design and decisions: https://github.com/haxtheweb/issues/issues/3494
- Lab manifests in `iframe-loader`: https://github.com/haxtheweb/issues/issues/3496
- Kits: https://github.com/haxtheweb/kit-schema
- Waypoints: https://github.com/haxtheweb/waypoint-schema

## License

Apache-2.0. See [LICENSE](LICENSE).
