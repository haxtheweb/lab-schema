# Rules for working in lab-schema

- **The schemas are the contract.** Any change to a schema or to `scripts/rules.mjs` comes with matching changes to SPEC.md, the examples and, where it adds a rule, a fixture in `tests/invalid/` that the rule rejects.
- **Rules get property tests.** A rule added to `scripts/rules.mjs` gets a fast-check property in `tests/rules-fuzz.test.js`, with a fixed `defaultSeed` through `scripts/test-setup/fuzz-config.mjs` (PRAW 4e5b2533). Pin any counterexample a hunt finds.
- **Documentation only.** This repo is a contract. Keep runtime code out beyond the reference checks in `scripts/` (PRAW 9f3c2a7e).
- **Version 1 only grows.** Within `labSupplier: 1` and protocol version 1, add optional fields, enum values or message types only. Anything that would make an existing valid supplier file or message invalid is a new major version and needs sign-off on https://github.com/haxtheweb/issues/issues/3494.
- **No message carries AI settings, keys or progress.** Don't add one.
- **Outcomes and evidence are claims.** Never describe them as proof or as grades.
- **What gets loaded stays on the supplier's origin** (each lab's `url`, `versions`, `icon`, and `identity.icon`). Reference links (`identity.url`, `source`, `terms`, `privacy`, `plans`, `author.url`, `license.url`) may point anywhere.
- **Use HAX's words.** A lab supplier (not publisher) serves a supplier file; the block in the page is the lab block (a host, in waypoint-schema, is a server). The `identity` block matches kit-schema and waypoint-schema; change it there first.
- **No prices, ever.** Cost is a level (`free`, `free-with-upgrades`, `paid`).
- **Examples are generic.** Use `example.org`, `example.com` and `example.edu`, not a real lab host.
- **Security text states invariants,** the rules hosts and labs keep, not a history of findings.
- **Issues go to** https://github.com/haxtheweb/issues (prefix titles with `[lab-schema]`).
- Before a PR: `npm test` and `npm run lint` must pass.
