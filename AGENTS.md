# Rules for working in lab-schema

- **The schemas are the contract.** Any change to a schema or to `scripts/rules.mjs` comes with matching changes to SPEC.md, the examples and, where it adds a rule, a fixture in `tests/invalid/` that the rule rejects.
- **Version 1 only grows.** Within `haxLab: 1` and protocol version 1, add optional fields, enum values or message types only. Anything that would make an existing valid manifest or message invalid is a new major version and needs sign-off on https://github.com/haxtheweb/issues/issues/3494.
- **No message carries AI settings, keys or progress.** Don't add one.
- **Outcomes and evidence are claims.** Never describe them as proof or as grades.
- **What gets loaded stays on the manifest's origin** (`url`, `versions`, `icon`). Reference links (`publisher.url`, `author.url`, `license.url`) may point anywhere.
- **No prices, ever.** Cost is a level (`free`, `free-with-upgrades`, `paid`).
- **Examples are generic.** Use `example.org`, `example.com` and `example.edu`, not a real lab host.
- **Security text states invariants,** the rules hosts and labs keep, not a history of findings.
- **Issues go to** https://github.com/haxtheweb/issues (prefix titles with `[lab-schema]`).
- Before a PR: `npm test` and `npm run lint` must pass.
