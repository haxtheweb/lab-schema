# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## 26.12.0 (unreleased)

- The lab spec, version 1: one lab supplier file per origin, at `/.well-known/lab-supplier.json` (`labSupplier: 1`), with the same `identity` block as Kit and Waypoint suppliers, listing its labs; the hax-lab protocol version 1, the security rules and Tier 0. Replaces draft 0, a single-lab file at `/.well-known/hax-lab.json` with `haxLab: 0`.
- A lab is referred to as `<supplier machineName>#<id>`. `identity.machineName` must be the host the file is served from. An optional `default` names the lab for pages saved without an `id`.
- The block in the page is the lab block (a host, in waypoint-schema, is a server). `scripts/rules.mjs` exports `supplierProblems` and `SUPPLIER_PATH` in place of `manifestProblems` and `MANIFEST_PATH`.
- Trust and install control as for Waypoint suppliers: trust lists certify a lab supplier's origin, with an optional `sha256` pin; an install can turn off any supplier or lab; preferred comes from the install. A lab supplier's trust list entry is `lab-supplier` (trust list version 2). Resolves open question 4.
- The `?hax-lab-host=` parameter keeps its draft 0 name, so the protocol is unchanged.
- Approving a lab: the Workbench records the supplier file's hash and each lab's `needs`, and asks again when they grow. A published page doesn't load a lab that now needs more than its author approved.
- Tags come from declared fields only: Reports progress, Reaches your computer, Asks for a camera, Own origin only, Cost.
- `learner` is sent only where the Waypoint signs visitors in, and should differ for each lab supplier. The README names where labs live at Penn State.
- Property tests for `scripts/rules.mjs` (fast-check, fixed seeds; `npm run test:fuzz` hunts). They found that a problem naming a value with no prototype threw; it no longer does.
- `supplierProblems` reports a lab `version` with a lone surrogate instead of throwing.
