// Property tests for scripts/rules.mjs (PRAW 4e5b2533, "Property Tests For
// Untrusted Input"). A supplier file and protocol messages come from another
// origin, so random and hostile values are thrown at the rules. What must
// always hold:
// - supplierProblems and messageProblems never throw, and return a list of
//   strings, for any value and any address;
// - nothing a lab block loads (a lab's url, versions or icon, identity.icon)
//   is accepted off the supplier file's own origin;
// - identity.machineName is accepted only when it is the host the file is
//   served from;
// - needs.network never accepts this computer or a local network;
// - default is accepted only when it names a listed lab;
// - a file is accepted only at /.well-known/lab-supplier.json;
// - Object.prototype is never touched.
// Seeds are fixed (scripts/test-setup/fuzz-config.mjs); `npm run test:fuzz`
// hunts with random seeds.
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import {
  SUPPLIER_PATH,
  isLocalHost,
  messageProblems,
  supplierProblems,
} from "../scripts/rules.mjs";
import { fuzzConfig } from "../scripts/test-setup/fuzz-config.mjs";

const ORIGIN = "https://labs.example.org";
const FILE = `${ORIGIN}${SUPPLIER_PATH}`;

const base = () => ({
  labSupplier: 1,
  identity: {
    name: "Example Labs",
    machineName: "labs.example.org",
    owner: "Example Labs",
    icon: `${ORIGIN}/icon.svg`,
  },
  labs: [
    {
      id: "soc",
      name: "SOC console",
      version: "1.2.0",
      url: `${ORIGIN}/soc/1.2.0/`,
      versions: `${ORIGIN}/soc/{version}/`,
      icon: `${ORIGIN}/soc/icon.svg`,
      needs: { network: ["self"] },
      protocol: [1],
    },
  ],
});

const isStringList = (x) =>
  Array.isArray(x) && x.every((p) => typeof p === "string");

const nasty = fc.constantFrom(
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "hasOwnProperty",
  "labs",
  "identity",
  "default",
);
const hostile = fc.letrec((tie) => ({
  node: fc.oneof(
    { depthSize: "small" },
    fc.anything(),
    fc.string({ unit: "binary", maxLength: 50 }),
    // fast-check's strings never hold half a surrogate pair
    fc.constantFrom("\ud800", "\udc00", "1.2.0\ud800"),
    fc.array(tie("node"), { maxLength: 3 }),
    fc.dictionary(fc.oneof(nasty, fc.string()), tie("node"), { maxKeys: 4 }),
  ),
})).node;
const address = fc.oneof(
  fc.webUrl({ withQueryParameters: true, withFragments: true }),
  fc.string({ maxLength: 80 }),
  fc.constantFrom(
    "javascript:alert(1)",
    "data:text/html,x",
    "blob:https://labs.example.org/x",
    "file:///etc/passwd",
    "http://localhost/x",
    "https://user:pass@labs.example.org/x",
    "https://labs.example.org.evil.example/x",
    "https://labs.example.org:8443/x",
    "//labs.example.org/x",
  ),
);

test("supplierProblems never throws and returns strings", () => {
  fc.assert(
    fc.property(fc.oneof(hostile, fc.constant(base())), address, (m, url) => {
      assert.ok(isStringList(supplierProblems(m, url)));
      assert.ok(isStringList(supplierProblems(m, FILE)));
    }),
    fuzzConfig({ defaultSeed: 3001 }),
  );
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal({}.labs, undefined);
});

test("a mutated base file with hostile values never throws", () => {
  const paths = [
    ["identity"],
    ["identity", "machineName"],
    ["identity", "icon"],
    ["identity", "terms"],
    ["default"],
    ["labs"],
    ["labs", 0],
    ["labs", 0, "url"],
    ["labs", 0, "version"],
    ["labs", 0, "versions"],
    ["labs", 0, "needs"],
    ["labs", 0, "needs", "network"],
    ["labs", 0, "goals"],
  ];
  fc.assert(
    fc.property(fc.constantFrom(...paths), hostile, (path, value) => {
      const m = base();
      let at = m;
      for (const k of path.slice(0, -1)) at = at[k];
      at[path[path.length - 1]] = value;
      assert.ok(isStringList(supplierProblems(m, FILE)));
    }),
    {
      ...fuzzConfig({ defaultSeed: 3002 }),
      // found by this test: a value with no prototype can't go in a template
      // string, so a problem naming it used to throw
      examples: [
        [["default"], Object.create(null)],
        [["labs", 0, "version"], Object.create(null)],
        // half a surrogate pair can't be URL-encoded into versions
        // (haxtheweb/issues#3576, haxtheweb/issues#3577)
        [["labs", 0, "version"], "\ud800"],
        [["labs", 0, "version"], "\udc00"],
      ],
    },
  );
});

test("a version with a lone surrogate is always a problem, and the only one", () => {
  fc.assert(
    fc.property(
      fc.string({ maxLength: 10 }),
      fc.constantFrom("\ud800", "\udbff", "\udc00", "\udfff"),
      fc.string({ maxLength: 10 }),
      (before, half, after) => {
        const m = base();
        m.labs[0].version = `${before}${half}${after}`;
        assert.deepEqual(supplierProblems(m, FILE), [
          "labs[0].version has a lone surrogate",
        ]);
      },
    ),
    fuzzConfig({ defaultSeed: 3009 }),
  );
});

test("what a lab block loads is never accepted off the supplier's origin", () => {
  const set = {
    url: (m, v) => (m.labs[0].url = v),
    icon: (m, v) => (m.labs[0].icon = v),
    identityIcon: (m, v) => (m.identity.icon = v),
    versions: (m, v) => (m.labs[0].versions = `${v}{version}/`),
  };
  fc.assert(
    fc.property(
      fc.constantFrom(...Object.keys(set)),
      address,
      (field, value) => {
        const m = base();
        set[field](m, value);
        let built = value;
        if (field === "versions") built = `${value}1.2.0/`;
        let origin = null;
        try {
          origin = new URL(built).origin;
        } catch {
          // not an address at all
        }
        if (origin !== ORIGIN) {
          assert.ok(
            supplierProblems(m, FILE).length > 0,
            `${field} ${value} was accepted`,
          );
        }
      },
    ),
    fuzzConfig({ defaultSeed: 3003 }),
  );
});

test("machineName is accepted only when it is the host the file is served from", () => {
  fc.assert(
    fc.property(fc.domain(), fc.domain(), (served, named) => {
      const m = base();
      m.identity.machineName = named;
      // keep everything loaded on the served origin
      const origin = `https://${served}`;
      m.identity.icon = `${origin}/icon.svg`;
      m.labs[0].url = `${origin}/soc/1.2.0/`;
      m.labs[0].versions = `${origin}/soc/{version}/`;
      m.labs[0].icon = `${origin}/soc/icon.svg`;
      const url = `${origin}${SUPPLIER_PATH}`;
      const host = new URL(url).hostname;
      const problems = supplierProblems(m, url);
      const flagged = problems.some((p) =>
        p.startsWith("identity.machineName"),
      );
      assert.equal(flagged, named !== host);
    }),
    fuzzConfig({ defaultSeed: 3004 }),
  );
});

const octet = fc.integer({ min: 0, max: 255 });
const localV4 = fc.oneof(
  fc.tuple(fc.constant(10), octet, octet, octet),
  fc.tuple(fc.constant(127), octet, octet, octet),
  fc.tuple(fc.constant(192), fc.constant(168), octet, octet),
  fc.tuple(fc.constant(172), fc.integer({ min: 16, max: 31 }), octet, octet),
  fc.tuple(fc.constant(169), fc.constant(254), octet, octet),
  fc.tuple(fc.constant(100), fc.integer({ min: 64, max: 127 }), octet, octet),
  fc.tuple(fc.integer({ min: 224, max: 255 }), octet, octet, octet),
);
const hex4 = fc.integer({ min: 0, max: 0xffff }).map((n) => n.toString(16));
const localHost = fc.oneof(
  localV4.map((o) => o.join(".")),
  localV4.map(
    ([a, b, c, d]) =>
      `[::ffff:${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}]`,
  ),
  localV4.map(
    ([a, b]) => `[2002:${((a << 8) | b).toString(16)}::1]`, // 6to4
  ),
  fc.tuple(hex4, hex4).map(([x, y]) => `[fd00:${x}::${y}]`), // unique local
  fc.tuple(hex4, hex4).map(([x, y]) => `[fe80::${x}:${y}]`), // link-local
  fc.tuple(hex4, hex4).map(([x, y]) => `[ff02::${x}:${y}]`), // multicast
  fc.domain().map((d) => `${d.split(".")[0]}.localhost`),
  fc.domain().map((d) => `${d.split(".")[0]}.local`),
  fc.constantFrom("localhost", "[::1]", "[::]", "0.0.0.0"),
);

test("needs.network never accepts this computer or a local network", () => {
  fc.assert(
    fc.property(
      localHost,
      fc.option(fc.integer({ min: 1, max: 65535 })),
      (h, port) => {
        assert.ok(isLocalHost(h), `${h} is not seen as local`);
        const m = base();
        const origin = new URL(`https://${h}${port ? `:${port}` : ""}`).origin;
        m.labs[0].needs.network = ["self", origin];
        assert.ok(
          supplierProblems(m, FILE).length > 0,
          `${origin} was accepted`,
        );
      },
    ),
    fuzzConfig({ defaultSeed: 3005 }),
  );
});

test("default is accepted only when it names a listed lab", () => {
  fc.assert(
    fc.property(fc.stringMatching(/^[a-z0-9][a-z0-9-]{0,20}$/), (id) => {
      const m = base();
      m.default = id;
      const flagged = supplierProblems(m, FILE).some((p) =>
        p.startsWith("default"),
      );
      assert.equal(flagged, id !== "soc");
    }),
    fuzzConfig({ defaultSeed: 3006 }),
  );
});

test("a supplier file is accepted only at /.well-known/lab-supplier.json", () => {
  fc.assert(
    fc.property(fc.webPath(), (path) => {
      const url = `${ORIGIN}${path}`;
      const at = new URL(url).pathname;
      const problems = supplierProblems(base(), url);
      if (at !== SUPPLIER_PATH) assert.ok(problems.length > 0, url);
    }),
    fuzzConfig({
      defaultSeed: 3007,
      // the draft 0 address is never a version 1 supplier file
    }),
  );
  assert.ok(
    supplierProblems(base(), `${ORIGIN}/.well-known/hax-lab.json`).length > 0,
  );
});

test("messageProblems never throws and returns strings", () => {
  const type = fc.constantFrom(
    "ready",
    "context",
    "resize",
    "outcome",
    "request-evidence",
    "evidence",
  );
  const message = fc.oneof(
    hostile,
    fc.record(
      {
        protocol: fc.constant("hax-lab"),
        version: fc.constant(1),
        type,
        goals: hostile,
        evidence: hostile,
        notes: hostile,
        commands: hostile,
        queries: hostile,
      },
      { requiredKeys: ["type"] },
    ),
  );
  fc.assert(
    fc.property(message, (msg) => {
      assert.ok(isStringList(messageProblems(msg)));
    }),
    fuzzConfig({ defaultSeed: 3008 }),
  );
  assert.equal({}.goals, undefined);
});
