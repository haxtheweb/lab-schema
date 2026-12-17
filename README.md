# lab-schema

[![Project Status: WIP – Initial development is in progress, but there has not yet been a stable, usable release suitable for the public.](https://www.repostatus.org/badges/latest/wip.svg)](https://www.repostatus.org/#wip)
[![CI](https://github.com/haxtheweb/lab-schema/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/haxtheweb/lab-schema/actions/workflows/ci.yml?query=branch%3Amain)
[![License](https://img.shields.io/github/license/haxtheweb/lab-schema)](https://github.com/haxtheweb/lab-schema/blob/main/LICENSE)

The HAX lab spec, its JSON schemas and examples. A lab is a tool that runs in the browser, such as a terminal on a virtual machine, a SOC console or CyberChef. A **lab supplier** offers labs from its own site, the way Kit and Waypoint suppliers offer Kits and Waypoints, and a lab block in a HAX page shows a lab in a sandboxed frame. With this spec anyone can build a lab their own way, and any HAX site can embed it.

- **[SPEC.md](SPEC.md)**: the spec, version 1.
- **[schemas/](schemas/)**: JSON Schema (2020-12) for the lab supplier file served at `/.well-known/lab-supplier.json`, and for each message of the hax-lab protocol.
- **[scripts/rules.mjs](scripts/rules.mjs)**: the rules JSON Schema can't express, such as "what gets loaded stays on the supplier's origin". Plain ES module, for the browser and Node.
- **[examples/](examples/)**: supplier files with one and two labs, and one of each message.
- **[tests/invalid/](tests/invalid/)**: supplier files and messages the spec must reject.

## The short version

| Tier | The lab provides                     | The page does                                                               |
| ---- | ------------------------------------ | --------------------------------------------------------------------------- |
| 0    | A web address                        | A plain sandboxed frame and a link                                          |
| 1    | A lab supplier file listing its labs | Shows what a lab says it needs before it loads; can pin a version           |
| 2    | The hax-lab `postMessage` protocol   | Sends theme and locale; hears ready, resize and outcomes; asks for evidence |

What a lab reports is a claim, for practice and feedback, never for grades. AI settings and keys never go to the lab.

## Where labs live

Serve labs on their own registrable domain, never on a subdomain of the sites that embed them. A sibling subdomain is a different origin but the same site, so its pages can set cookies the sites then receive (SPEC.md, Security rules).

For example, at Penn State published HAX sites will be on `*.hax.psu.edu`, behind Polaris, Penn State's Waypoint supplier (https://github.com/haxtheweb/issues/issues/3422). Labs must not go there, and not anywhere else under `psu.edu` either, since `psu.edu` is the registrable domain of every `*.hax.psu.edu` site. They go on a domain of their own.

## Check a supplier file

```bash
npm install
npm test
```

`npm test` validates every example, makes sure everything in `tests/invalid/` is rejected, and runs the property tests for `scripts/rules.mjs` with fixed seeds. `npm run test:fuzz` runs them with random seeds and many more runs, to hunt for new failures (the HAX fuzz convention, https://github.com/haxtheweb/issues/issues/3272). To check your own supplier file, add it to `examples/suppliers/` in a branch (the tests take it to be served at `https://labs.example.org/.well-known/lab-supplier.json`, so its `identity.machineName` is `labs.example.org`), or compile `schemas/lab-supplier.schema.json` with any JSON Schema 2020-12 validator and run `supplierProblems(file, fileUrl)` from `scripts/rules.mjs`.

## Install and releases

```bash
npm install @haxtheweb/lab-schema
```

The package carries the schemas, the examples, SPEC.md and `scripts/rules.mjs` (`import { supplierProblems } from "@haxtheweb/lab-schema/rules"`). It is versioned with the rest of the HAX ecosystem and published by the ubiquity release (`scripts/ubiquity-push.sh` in [haxtheweb/webcomponents](https://github.com/haxtheweb/webcomponents)). To cut a release of just this package, run `npm run release`.

## Contributing

Issues and pull requests are welcome. The maintainers can add the haxtheweb CLA check (`cla.yml`, as in waypoint-schema) once the repository has its `CLA_ACCESS_TOKEN` secret.

## Related

- Design and decisions: https://github.com/haxtheweb/issues/issues/3494
- Lab manifests in `iframe-loader`: https://github.com/haxtheweb/issues/issues/3496
- Kits: https://github.com/haxtheweb/kit-schema
- Waypoints: https://github.com/haxtheweb/waypoint-schema

## License

Apache-2.0. See [LICENSE](LICENSE).
