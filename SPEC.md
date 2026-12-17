# HAX lab spec, version 1

A **lab** is a tool that runs in the browser: a terminal on a virtual machine, a SOC console, CyberChef, any web app a learner practices in. A lab lives on its own origin. A HAX site shows it in a sandboxed iframe, and the two talk over `postMessage`. This spec is the contract between them, so anyone can build a lab their own way and any HAX site can embed it without recoding it.

The words **must**, **must not**, **should** and **may** are used as in RFC 2119.

## The words

| Word              | Meaning                                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lab**           | The tool, on its own origin.                                                                                                                                                       |
| **Lab supplier**  | Whoever offers labs and answers for them: one origin, one supplier file. The same pattern as a Kit supplier (https://github.com/haxtheweb/kit-schema) and a Waypoint supplier.     |
| **Supplier file** | The file a lab supplier serves to say who it is, which labs it has and what each needs.                                                                                            |
| **Lab block**     | The block in a HAX page that embeds a lab and speaks to it, such as `iframe-loader`. It runs on the site's origin. (In waypoint-schema a _host_ is the server a site launches to.) |
| **Workbench**     | Where a site is built (Make, desktop, HAXiam or any HAXcms). The author picks a lab there, and the lab block shows learners what the lab needs.                                    |

## Schemas are for suppliers and senders

The schemas and [`scripts/rules.mjs`](scripts/rules.mjs) are strict, so a supplier or a sender can check what it serves or sends. A Workbench and a lab block read more leniently, so that version 1 can grow:

- They **must** ignore supplier file and message fields they don't know.
- They show a `cost` they don't know as not stated.
- A lab block drops an `outcome` whose `result` it doesn't know.

**Characters** in this spec are UTF-16 code units, as JavaScript's `String.length` counts them: an emoji outside the Basic Multilingual Plane counts as two. JSON Schema's `maxLength` counts code points, so `scripts/rules.mjs` checks every cap again by length. Text never carries a lone surrogate.

## Three tiers

| Tier | What the lab provides                                         | What the lab block does                                                        |
| ---- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 0    | Only a web address                                            | A plain sandboxed iframe and a link. No protocol.                              |
| 1    | A supplier file at `/.well-known/lab-supplier.json`           | Shows what the lab needs before it loads, sizes it, can pin a version.         |
| 2    | The hax-lab protocol, listed for the lab in its supplier file | Sends theme and locale; hears `ready`, `resize`, `outcome`; asks for evidence. |

A lab that speaks the protocol is listed in a supplier file. There is no Tier 2 without Tier 1.

## Tier 1: the supplier file

A lab supplier serves one file at `https://<supplier origin>/.well-known/lab-supplier.json`, validated by [`schemas/lab-supplier.schema.json`](schemas/lab-supplier.schema.json), as `application/json` with `Access-Control-Allow-Origin: *`, even when it supplies one lab. The `.json` on the address is deliberate: static hosts such as GitHub Pages pick the content type from the extension and can't set headers. Examples are in [`examples/suppliers/`](examples/suppliers/).

**One supplier file per origin lists its labs**, the way `kit-supplier.json` lists a Kit supplier's Kits and `waypoint-supplier.json` a Waypoint supplier's Waypoints.

```json
{
  "labSupplier": 1,
  "identity": {
    "name": "Example Labs",
    "machineName": "labs.example.org",
    "owner": "Example Labs",
    "url": "https://www.example.org/"
  },
  "labs": [
    {
      "id": "soc",
      "name": "SOC console",
      "version": "1.2.0",
      "url": "https://labs.example.org/soc/1.2.0/",
      "versions": "https://labs.example.org/soc/{version}/",
      "needs": { "network": ["self"], "localAI": true, "camera": false },
      "protocol": [1]
    }
  ]
}
```

| Field         | Required | What it holds                                                                                                         |
| ------------- | -------- | --------------------------------------------------------------------------------------------------------------------- |
| `labSupplier` | Yes      | The spec's major version, `1`.                                                                                        |
| `identity`    | Yes      | Who the supplier is: the same block as Kit and Waypoint suppliers. See [Identity](#identity).                         |
| `default`     | No       | The `id` of the lab a page saved without an `id` gets. It must be one of `labs`. See [Picking a lab](#picking-a-lab). |
| `labs`        | Yes      | 1 to 100 labs, each with a unique `id`. The fields are below.                                                         |

### Identity

The supplier, shown as the heading its labs are grouped under, with its logo, as Kits and Waypoints are.

| Field         | Required | What it holds                                                                                                            |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| `name`        | Yes      | Display name people see. Up to 60 characters.                                                                            |
| `machineName` | Yes      | Stable identifier: the host name of the origin the file is served from, such as `labs.example.org`. Lower case, no port. |
| `owner`       | Yes      | The company, institution or person running the supplier. Up to 200 characters.                                           |
| `description` | No       | Up to 280 characters.                                                                                                    |
| `icon`        | No       | A square logo, on the supplier's own origin, or `null`.                                                                  |
| `author`      | No       | Who wrote the file, when it isn't the owner. Up to 200 characters, or `null`.                                            |
| `url`         | No       | The supplier's own page, or `null`.                                                                                      |
| `source`      | No       | Where its code is published, when it is open, or `null`.                                                                 |
| `terms`       | No       | Its terms, or `null`.                                                                                                    |
| `privacy`     | No       | Its privacy notice, or `null`.                                                                                           |
| `plans`       | No       | Where its cost levels are explained, or `null`. The `cost` badge links here.                                             |

- **`machineName` is the host it is served from.** A Workbench and a lab block refuse a file whose `machineName` isn't the host name of the origin they fetched it from, so a supplier can't take another's name. Kit and Waypoint suppliers say "usually the domain"; for labs it is a rule, because a site's reference must lead back to one origin.
- A supplier can't mark itself preferred, official or recommended. The file has no field for it (see [Showing labs](#showing-labs)).

Each lab:

| Field         | Required | What it holds                                                                                                                                                 |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | Yes      | Lower case letters, digits and dashes, starting with a letter or digit, up to 64 characters. Unique within the supplier, and stable.                          |
| `name`        | Yes      | Shown to people. Up to 120 characters.                                                                                                                        |
| `description` | No       | Up to 500 characters.                                                                                                                                         |
| `icon`        | No       | A square image, on the supplier's own origin.                                                                                                                 |
| `author`      | No       | Who made it: `name` (up to 200 characters), and optionally `url`. The kit-schema lineage shape.                                                               |
| `license`     | No       | `id`, an SPDX identifier such as `Apache-2.0` (up to 100 characters), and optionally `url`, the license itself.                                               |
| `cost`        | No       | `free`, `free-with-upgrades` or `paid`. Never a price.                                                                                                        |
| `version`     | Yes      | The current version, such as `1.2.0` or `2.0.0-beta.1`: three numbers and an optional pre-release tag, up to 40 characters.                                   |
| `url`         | Yes      | The current version's page, on the supplier's own origin.                                                                                                     |
| `versions`    | No       | Where each version lives, with `{version}` in place of the version. See [Pinning a version](#pinning-a-version).                                              |
| `size`        | No       | `minHeight`, the least height it works at, in pixels (1 to 10,000), and `aspect`, width to height, such as `16:9`.                                            |
| `needs`       | No       | What the current version says it needs. See [Needs](#needs).                                                                                                  |
| `protocol`    | Yes      | The hax-lab protocol versions the lab speaks, such as `[1]`. A lab block speaks the protocol only when the list includes a version it knows.                  |
| `goals`       | No       | Up to 50 goals the lab can report outcomes for: `id` (letters, digits, `_`, `.` and `-`, up to 64 characters, unique) and `label` (up to 200), both required. |

Text fields are one line of plain text, with something in them besides spaces. They carry no control characters, bidi marks or overrides, or zero-width characters (the list is in [Size caps](#size-caps-and-plain-text)). A Workbench and a lab block show them as text, never as HTML.

### Addresses

- **What gets loaded stays on the origin.** Each lab's `url`, `versions` (after the version goes in) and `icon`, and `identity.icon`, **must** be on the supplier's own origin, so a supplier file can't send a learner somewhere else.
- **Reference links may point anywhere.** `identity.url`, `source`, `terms`, `privacy` and `plans`, and each lab's `author.url` and `license.url`, are only links people can follow. Nothing is loaded from them.
- **Every address is https.** The one exception is local work: a supplier file served from `http://localhost`, `http://127.0.0.1` or `http://[::1]` may use http addresses on those hosts. (Its `machineName` is then `localhost` or `127.0.0.1`; `[::1]` can't be a `machineName`.)
- No address carries a user name or password. `blob:`, `data:`, `javascript:` and `file:` addresses are never valid.

`npm test` checks these with [`scripts/rules.mjs`](scripts/rules.mjs), which a Workbench and a lab block can use too: `supplierProblems(file, fileUrl)` returns the rules a supplier file breaks that JSON Schema can't express.

### Needs

`needs` says what the lab's current `version` reaches beyond its frame:

| Field     | What it says                                                                                                                                    |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `network` | The internet origins the lab connects to: `"self"` for its own, and up to 20 entries in all. Each other entry is an https origin, with no path. |
| `localAI` | `true` when the lab may reach an AI app on the learner's computer, such as Ollama.                                                              |
| `camera`  | `true` when the lab wants a camera. A claim only: version 1 never gives an embedded lab a camera.                                               |

- **`needs` is the lab's own claim.** Nobody else can check it. A Workbench and a lab block **must** show it, and say that it is the lab's claim, before anything from the lab loads.
- A lab **should** keep its own claim, for example with a `Content-Security-Policy` whose `connect-src` matches `network`.
- A lab that needs more than 20 origins says so in its `description` instead of listing them.
- **`network` never names this computer or a local network**: no `localhost`, `*.localhost` or `*.local` host (with or without a trailing dot); no IPv4 loopback, private, link-local, shared, multicast or broadcast address; no IPv6 unspecified, loopback, IPv4-compatible, IPv4-mapped, unique local, link-local, site-local or multicast address; and no NAT64 (`64:ff9b::/96`) or 6to4 (`2002::/16`) address that carries a local IPv4 address. Reaching the learner's computer is only `localAI`.

### Picking a lab

A lab is referred to as **`<supplier machineName>#<id>`**, the way Waypoints are, for example `labs.example.org#soc`. A site stores that reference, the supplier file's address, and optionally a **`version`**: not the lab's page address, so the supplier can move a lab to a new version without breaking sites that don't pin one.

- **Sites always store the `id`.** A Workbench writes the full reference when an author picks a lab, even from a supplier with one lab.
- **The reference must match.** A lab block refuses a supplier file whose `machineName` isn't the one in the reference, and an `id` the file doesn't list. It never guesses.
- **Pages saved without an `id`** (from before this rule, or from draft 0) get the lab named by `default`. With no `default`, they get the only lab when the file lists exactly one, and are refused when it lists more.
- A supplier that adds a lab to a file pages already use without an `id` **must** set `default` to the lab those pages have now, in the same change. It **should not** move `default` to another lab later: a lab block treats that like a new lab, which the author approves again (see [Approving a lab](#approving-a-lab)).

### Pinning a version

- With `versions`, a site may pin a version. The lab block puts the pinned version, URL-encoded, in place of `{version}`, then checks that the result is on the supplier's origin. A pinned version **must** match the `version` pattern; anything else is refused.
- **Pinned versions are fixed, versioned paths that stay hosted.** A supplier that lists `versions` keeps each published version at its path, unchanged, for as long as it runs the origin.
- With no `versions`, a pinned version that isn't the current one can't be loaded: the lab block loads the current version and tells the learner.
- `needs` describes the current version only. For any other pinned version, the lab block says so when it shows `needs`.

### Showing labs

A Workbench shows labs grouped by supplier, under the supplier's `name` and `icon`, the way it shows Kits and Waypoints. Its tags for filtering and search come from what the supplier file declares, never from text the supplier writes, so a tag can't claim more than the file does:

| Tag                   | Shown when                                                                      |
| --------------------- | ------------------------------------------------------------------------------- |
| Reports progress      | `protocol` includes 1, so the lab can send outcomes (claims, never grades)      |
| Reaches your computer | `needs.localAI` is `true`                                                       |
| Asks for a camera     | `needs.camera` is `true`                                                        |
| Own origin only       | `needs.network` is present and lists only `"self"` or the lab's own origin      |
| Cost                  | `cost` is a level this spec lists, shown as a badge linking to `identity.plans` |

- A field that is left out gives no tag. A lab with no `needs.network` is "not stated", never "Own origin only".
- A supplier can't mark itself or a lab preferred, official or recommended. A Workbench marks preferred suppliers and labs from its own install settings, for example an institution's HAXiam admin choosing its own supplier, or from the trust lists it trusts. Labs the install turned off aren't shown at all.

### Trust and install control

Lab suppliers are trusted the way Waypoint suppliers are (https://github.com/haxtheweb/waypoint-schema, Trust). The receiver always decides: nothing is trusted because the supplier says so.

- **Trust lists.** hax.cloud's and organizations' signed trust lists, in the shared trust list format, certify lab suppliers. A lab supplier is one more entry type in that format; this spec doesn't define the list. An entry names the supplier's `machineName` and the address of its supplier file. Certification covers that origin and every lab its file lists. An optional `sha256` pins one exact version of the file: SHA-256, in hex, of its RFC 8785 canonical JSON with any top-level `$schema` member left out, as for Waypoint suppliers.
- Each install chooses which lists it trusts, verifies a list's signature with the key it was configured with for that list, and treats a list past its `expires` time as untrusted.

| Where the supplier is listed  | Shown as                                 |
| ----------------------------- | ---------------------------------------- |
| On the hax.cloud list         | Certified by hax.cloud                   |
| On an organization's list     | Certified for that organization's people |
| On no list the install trusts | Not certified: shown with its origin     |

- **Certification never loosens a security rule.** A certified lab gets the same sandbox, `allow` list, address rules and learner prompt as any other.
- **Install control.** An install **may** turn off any lab supplier, and any single lab within one. A multi-tenant install such as HAXiam (https://github.com/haxtheweb/issues/issues/3512) lets its admin decide which suppliers and labs its people see. A person can't turn back on what their install turned off.
- A Workbench doesn't offer a turned-off lab, and doesn't load it in its editor or previews. A page that already uses one shows that the install turned it off.
- **Preferred comes from the install,** or from the trust lists it trusts. Never from the supplier.

### Approving a lab

The learner prompt covers learners. This covers the people who chose the lab.

- **At pick time** the Workbench records what the author, or their install's admin, approved: the supplier file's SHA-256 (as for trust lists) and each lab's `needs`. The site stores the chosen lab's approved `needs` with its reference.
- **Approve again when needs grow.** When the file's hash changes, the Workbench compares it with what was approved. Anything that adds waits until the author or admin approves again, and the lab doesn't load until then:
  - a lab adds a `network` origin, or leaves out a `needs` or `needs.network` it stated before (not stated is more than any list);
  - `localAI` or `camera` turns `true`;
  - `protocol` comes to include 1;
  - a new lab appears (it isn't offered until approved), or `default` moves to another lab.
- The Workbench shows what changed. Labs that didn't change keep working meanwhile. Removals and narrowing apply without asking.
- **On a published page** the lab block compares the lab's current `needs` with the approved `needs` the site stored. When the lab now needs more, the lab block doesn't load it, and says the lab changed since the author chose it. A page with no approved `needs` stored never starts without asking.

## Tier 2: the hax-lab protocol

Every message is exactly `{ "protocol": "hax-lab", "version": 1, "type": …, … }`, with only the fields its type lists. Each message is validated by [`schemas/message.schema.json`](schemas/message.schema.json); an example of each is in [`examples/messages/`](examples/messages/).

| Type               | From      | Carries                                                                                                                       |
| ------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `ready`            | Lab       | Optionally `goals`: up to 50 `{ id, label }`, both required, the goals it can report on.                                      |
| `context`          | Lab block | Each optional: `theme` (`light` or `dark`), `locale` (a language tag, up to 35 characters) and `learner` (opaque, see below). |
| `resize`           | Lab       | `height`: how tall it wants its frame, in pixels, 0 to 10,000.                                                                |
| `outcome`          | Lab       | `goal`, `result` (`met`, `partly` or `not_yet`), and optionally `evidence`: text, up to 1,000 characters.                     |
| `request-evidence` | Lab block | `request`: a random id, 8 to 64 letters, digits, `_` and `-`.                                                                 |
| `evidence`         | Lab       | `request` (the id it answers), and optionally `commands` and `queries` (lists of text) and `notes` (text). Caps are below.    |

- **`learner` is opaque.** It is never a name or email address: letters, digits, `_`, `.`, `:` and `-`, up to 128 characters. A lab block **should not** send one unless the lab needs to tell learners apart.
- **`learner` exists only where the Waypoint signs visitors in.** A lab block sends it only on a site launched to a Waypoint that signs visitors in (`visitorSignIn` or `privateBroadcast` in waypoint-schema, such as a campus's open course material and course Waypoints), and only for a visitor who is signed in. It is an opaque id from that sign-in, never the account's own id, and **should** be different for each lab supplier, so two suppliers can't match up one learner. On a public static site there is no sign-in, and none is sent.
- **An outcome is one record per check,** not a stream. A lab block shows it, and never counts it.
- **Evidence** is what the learner did so far: the commands they ran, the searches they made, and any other plain text.

### Posting and receiving

Each side **must** keep these:

- **Post only to the one known origin.** The lab block posts to the lab's origin and the lab to the page's, never `"*"`.
- **Accept only the expected origin and window.** The lab block accepts a message only when its `origin` is the lab's and its `source` is the lab frame's window. The lab accepts one only when its `origin` is the page's and its `source` is its parent.
- **The origins are fixed when each side starts.** No message can change them.
- **Check every message strictly.** A receiver drops a message with an unknown `protocol`, `version` or `type`, or a known field of the wrong type. It ignores fields it doesn't know. It strips and cuts text as in [Size caps](#size-caps-and-plain-text).
- **Send only listed fields.** A sender doesn't send fields its type doesn't list.

### How the lab learns the page's origin

The lab block adds `?hax-lab-host=<its origin>` to the lab's address, as a serialized origin (`https://site.example.edu`, no path). The parameter keeps its draft 0 name, so the protocol is unchanged; it names the page holding the lab block, not a Waypoint host. The lab **must**:

- read it, and refuse it unless it is an https origin, or http on a loopback host;
- refuse it when `location.ancestorOrigins` exists and its first entry is a different origin;
- refuse it when the page is not in a frame.

With no acceptable origin, the lab **must not** speak the protocol. It still works on its own.

### The handshake

1. The lab sends `ready`. Until the lab block answers, it **may** send `ready` again after a short wait (the reference helper waits 0.5 and 2 seconds), in case the lab block wasn't listening yet.
2. The lab block answers each `ready` with `context`, when it has any.
3. Before the first `ready`, the lab block ignores every other message from the lab.

**Goals are fixed by the first `ready`.** When it listed goals, the lab block drops outcomes for any other goal.

**A later `ready` is a re-handshake** (say, the lab page reloaded in its frame, from the same origin and window). The lab block sends `context` again, keeps the first goals, and sends again any `request-evidence` still waiting.

### Asking for evidence

- The lab block sends `request-evidence` with a new `request` id, made from a cryptographic random source. The reference helper uses 16 characters.
- The lab answers with `evidence`, echoing the id.
- **One request at a time.** A lab block doesn't send a second request while one is waiting; callers share the one in flight.
- **Every request times out.** The reference helper waits 5 seconds. A late answer carries the old id, so it is dropped and can't answer the next request.
- The lab block drops any `evidence` whose id isn't the request it is waiting for.

### Size caps and plain text

All text is plain text. Before sending, a sender **must** strip, and on receipt a receiver **must** strip again:

- the C0 control characters except tab and newline (U+0000 to U+0008, U+000B to U+001F), DEL and the C1 controls (U+007F to U+009F);
- the bidi marks, embeddings, overrides and isolates (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069);
- the zero-width characters (U+200B to U+200D, U+2060, U+FEFF);
- the Unicode line and paragraph separators (U+2028, U+2029);
- any lone surrogate (half of a UTF-16 pair). A sender never sends one; the schemas' rules refuse it.

A carriage return followed by a newline, or alone, becomes a newline. A goal `label` is one line: tabs and newlines become spaces.

| What                  | Cap, in characters (UTF-16 code units)     |
| --------------------- | ------------------------------------------ |
| One command or query  | 2,000                                      |
| `commands`, `queries` | 200 entries each; the newest are kept      |
| `notes`               | 20,000                                     |
| All evidence together | 60,000                                     |
| `outcome.evidence`    | 1,000                                      |
| Goals in `ready`      | 50, with ids up to 64 and labels up to 200 |
| `context.learner`     | 128                                        |
| `context.locale`      | 35                                         |
| `resize.height`       | 10,000 pixels                              |

- A sender stays within the caps. The schema rejects a message past any of them, and `messageProblems(message)` in [`scripts/rules.mjs`](scripts/rules.mjs) checks each cap again by UTF-16 length, and the 60,000 total.
- A receiver **must not** trust that. It **must** cut text past a cap, by UTF-16 length and without splitting a surrogate pair: oldest commands and queries first, then any single entry past 2,000. For the total it keeps `notes` first, then the newest commands, then the newest queries. A lab block **should** say how much was cut, so it can tell the learner.
- A receiver **must** drop a `ready` with more than 50 goals, or a goal id that breaks the pattern. A repeated goal id is ignored after its first use.
- A `resize` past 10,000 is treated as 10,000. A lab block **may** keep the frame inside its own limits too.

## Security rules

A lab block and a lab **must** keep these:

- **AI settings and keys never cross to the lab.** No message carries them, and none can: the protocol has no field for them. If a site feature uses AI, it makes the call on the site's origin, using the evidence. A lab that uses AI keeps its own settings on its own origin.
- **Evidence and outcomes are untrusted text and claims, not proof.** Any page on the lab's origin can send them, and so can the learner, from the browser's developer tools. They are for practice and feedback, never for grades. A lab block shows them with `textContent`, never `innerHTML`.
- **`hax-lab-host` is the lab agreeing to talk, not authentication.** Any page that frames the lab can name its own origin, and it then receives what the learner does in that frame. A lab **should** say plainly when a page is connected. `postMessage` only delivers when the parent really is on the named origin, so a wrong value can't send anything elsewhere.
- **Labs on one origin trust each other.** They share storage and can speak for each other. A supplier puts labs from different people on different origins.
- **Serve labs on a separate registrable domain from sites** (such as `labs-example.org` for a course on `example.edu`, not `labs.example.edu`). A sibling subdomain is a different origin but the same site: its pages can set cookies for the parent domain, which the course site then receives.
- **The sandbox.** The lab's frame has `sandbox="allow-scripts allow-same-origin"`, so the lab keeps its own origin, plus only opt-ins the author turned on (`allow-forms`, `allow-popups`, `allow-modals`, `allow-downloads`). Never `allow-popups-to-escape-sandbox` or `allow-top-navigation`.
- **The `allow` list.** `clipboard-write`, and nothing more except the local network permissions (`local-network-access`, and the newer `local-network` and `loopback-network`):
  - for a lab from a supplier file, only when its `needs.localAI` is `true` and it speaks the protocol (`protocol` includes 1);
  - for a Tier 0 frame, only when the author turned on local network access for that block. It is off by default.

  Either way the browser still asks the learner.

- **No camera in version 1.** A lab block never delegates `camera` to a lab. `needs.camera` is shown to the learner as the lab's claim, with "Open in a new tab" for a lab that needs one.
- **`credentialless`** on the frame when the page is cross-origin isolated. The frame's `referrerpolicy` **should** be `strict-origin-when-cross-origin`.
- **Lab addresses.** Only https, or http on a loopback host (`localhost`, `127.0.0.1`, `[::1]`) and only when the page itself is on a loopback host, so a published page never reaches into the learner's computer. No `blob:`, `data:`, `javascript:` or `file:` addresses, and no user name or password. A `blob:` address's origin is its creator's, so the scheme is checked, not only the origin.
- **Never the site's own origin.** A lab block refuses a lab, a supplier file or a Tier 0 address on its own origin. With `allow-same-origin`, a frame on the same origin would be no boundary.
- **The supplier file's address.** A lab block refuses a supplier file address whose path isn't `/.well-known/lab-supplier.json` (or, during the move, `/.well-known/hax-lab.json` for draft 0), and applies the lab address rules above to it.
- **Fetching the supplier file.** With `credentials: 'omit'`, `redirect: 'error'` and `referrerPolicy: 'strict-origin-when-cross-origin'`, a time limit (the reference lab block uses 10 seconds) and a size cap (64 KB; a supplier keeps its file under it). A lab block fetches it only once HAX's consent allows the page to contact the lab's origin, and no earlier than when the block nears view. The fetch tells the lab supplier that the page was opened, with the page's origin as referrer.
- **Nothing loads before the learner says so.** The lab block shows the lab's name, origin and `needs`, and loads the lab on the learner's press. The one exception is **start without asking**, which applies only when all of these hold:
  - the author turned it on for that block (it is off by default);
  - the lab is from a supplier file, and `needs.network` is present and lists only `"self"` or the lab's own origin;
  - neither `needs.localAI` nor `needs.camera` is `true`;
  - the site uses the lab's current version, since `needs` describes only that one.
  - the site stored the lab's approved `needs`, and the current `needs` ask for no more (see [Approving a lab](#approving-a-lab)).
- **"Open in a new tab".** Any link a lab block offers to open the lab uses `target="_blank" rel="noopener noreferrer"`, and follows the same address rules as the frame.
- **Nothing the lab sends reaches the page as code.** Text only, through the caps above.

## Tier 0: no supplier file

With no supplier file, or one that can't be read or used, a lab block **may** show a plain address. It frames it with the same sandbox and the same address rules, plus a link to open it in a new tab, and says that it can't tell what the lab needs. It never speaks the protocol to it: no `hax-lab-host` and no listener for its messages. It gets local network access only when the author turned it on for that block (off by default), and the browser still asks the learner.

## Versioning

`labSupplier` is the supplier file's major version, and the protocol's `version` its own. Within version 1, changes only add optional fields, new enum values or new message types. A lab block ignores fields it doesn't know, and drops message types it doesn't know (see [Schemas are for suppliers and senders](#schemas-are-for-suppliers-and-senders)). A change that would make a valid version 1 supplier file or message invalid is a new major version.

### Draft 0

Before this spec, labs served a draft file at `/.well-known/hax-lab.json` with `"haxLab": 0`: one lab, with its fields (`id`, `name`, `version`, `url`, `versions`, `size`, `needs`, `protocol`, `goals` and the rest) at the top level, and no `identity` or `labs`. Pages from then store that address and no `id`. During the move, a lab block **may** read a draft 0 file a page names, by wrapping it as a supplier of one lab:

- the lab is the file's top-level fields, without `haxLab`;
- `identity` is made from the origin: `machineName`, `name` and `owner` are its host name;
- the lab block checks that lab against `#/$defs/lab` in [`schemas/lab-supplier.schema.json`](schemas/lab-supplier.schema.json), and the wrapped file with `supplierProblems`, as if served at `/.well-known/lab-supplier.json` on the same origin, so the version 1 rules apply, including the same-origin rule for `url`, `versions` and `icon`;
- a draft 0 `cost` was free text: one that isn't `free`, `free-with-upgrades` or `paid` is shown as not stated;
- it matches a page that names its `id`, or names no `id`.

It reads only `"haxLab": 0` at that address, never a version 1 file. When an author next edits such a page, the Workbench stores the lab's `<supplier machineName>#<id>` reference. Suppliers **should** serve `/.well-known/lab-supplier.json` now. A lab block **may** stop reading draft 0 once the labs it knows have moved. The protocol was already version 1 in draft 0, and is unchanged.

## Building a lab

1. Serve your lab on its own origin, on its own registrable domain.
2. Serve a supplier file that validates against [`schemas/lab-supplier.schema.json`](schemas/lab-supplier.schema.json) at `/.well-known/lab-supplier.json`, with your `identity` (its `machineName` is your host name) and each lab, with honest `needs`. The less a lab needs, the less learners are asked.
3. To speak the protocol, list `1` in `protocol`, read `hax-lab-host`, and keep the rules above. Don't rely on forms, pop-ups, dialogs or downloads inside the frame unless the author turns them on.
4. Run `npm test` in this repository with your file in `examples/suppliers/` in a branch (the tests take it to be served from `labs.example.org`), or check it with any JSON Schema 2020-12 validator and `supplierProblems` from [`scripts/rules.mjs`](scripts/rules.mjs).

## Related

- Design and decisions: https://github.com/haxtheweb/issues/issues/3494 and https://github.com/haxtheweb/issues/issues/3496 (lab manifests in `iframe-loader`)
- Kits and the Open in HAX handoff: https://github.com/haxtheweb/kit-schema
- Waypoints and Waypoint suppliers, where sites go: https://github.com/haxtheweb/waypoint-schema and https://github.com/haxtheweb/issues/issues/3511

## Open questions

For https://github.com/haxtheweb/issues/issues/3494, before this spec is final:

1. **HAX consent for the supplier file fetch.** #3496 says the fetch respects HAX consent. Which consent is that: an existing HAX setting for contacting other sites, or something new? This spec says only "once HAX's consent allows the page to contact the lab's origin".
2. **`license.url`.** It is optional here, as in the built `<lab-embed>`. kit-schema's lineage requires it. Should a lab's license require its link too?
3. **The caps.** At most 100 labs in a supplier file, and a 64 KB file, are this spec's picks (64 KB is the reference lab block's cap). Are they right?
4. **xAPI.** Should a lab block record outcomes as xAPI statements, one per check? The HAX lead noted that xAPI recording needs deciding first, so version 1 only shows outcomes, and never counts them.
5. **Camera.** Version 1 never gives an embedded lab a camera. Should a later version let a lab block delegate `camera` when `needs.camera` is `true` and the learner agrees?
6. **`machineName` as a rule.** Kit and Waypoint suppliers say `machineName` is "usually the domain". This spec requires it to be the host name the file is served from, so a lab reference always leads back to one origin and a supplier can't take another's name. Should Kit and Waypoint suppliers say the same?
7. **The `hax-lab-host` parameter.** The block in the page is now the lab block, but the query parameter keeps its draft 0 name so the protocol doesn't change. Keep it?
