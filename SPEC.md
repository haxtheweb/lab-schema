# HAX lab spec, version 1

A **lab** is a tool that runs in the browser: a terminal on a virtual machine, a SOC console, CyberChef, any web app a learner practices in. A lab lives on its own origin. A HAX site shows it in a sandboxed iframe, and the two talk over `postMessage`. This spec is the contract between them, so anyone can build a lab their own way and any HAX site can embed it without recoding it.

The words **must**, **must not**, **should** and **may** are used as in RFC 2119.

## The words

| Word          | Meaning                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Lab**       | The tool, on its own origin.                                                                                                               |
| **Publisher** | Whoever runs a lab origin and answers for its labs.                                                                                        |
| **Host**      | The block in a HAX page that embeds a lab and speaks to it, such as `iframe-loader`. It runs on the site's origin.                         |
| **Workbench** | Where a site is built (Make, desktop, HAXiam or any HAXcms). The author picks a lab there, and the host shows learners what the lab needs. |
| **Manifest**  | The file a lab origin serves to say which labs it has and what each needs.                                                                 |

## Schemas are for publishers and senders

The schemas and [`scripts/rules.mjs`](scripts/rules.mjs) are strict, so a publisher or a sender can check what it publishes or sends. A host reads more leniently, so that version 1 can grow:

- A host **must** ignore manifest and message fields it doesn't know.
- A host shows a `cost` it doesn't know as not stated.
- A host drops an `outcome` whose `result` it doesn't know.

**Characters** in this spec are UTF-16 code units, as JavaScript's `String.length` counts them: an emoji outside the Basic Multilingual Plane counts as two. JSON Schema's `maxLength` counts code points, so `scripts/rules.mjs` checks every cap again by length. Text never carries a lone surrogate.

## Three tiers

| Tier | What the lab provides                        | What the host does                                                             |
| ---- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| 0    | Only a web address                           | A plain sandboxed iframe and a link. No protocol.                              |
| 1    | A manifest at `/.well-known/hax-lab.json`    | Shows what the lab needs before it loads, sizes it, can pin a version.         |
| 2    | The hax-lab protocol, listed in the manifest | Sends theme and locale; hears `ready`, `resize`, `outcome`; asks for evidence. |

A lab that speaks the protocol has a manifest. There is no Tier 2 without Tier 1.

## Tier 1: the manifest

A lab origin serves one manifest at `https://<lab origin>/.well-known/hax-lab.json`, validated by [`schemas/hax-lab.schema.json`](schemas/hax-lab.schema.json), as `application/json` with `Access-Control-Allow-Origin: *`. The `.json` on the address is deliberate: static hosts such as GitHub Pages pick the content type from the extension and can't set headers. An example is in [`examples/manifests/`](examples/manifests/).

**One manifest per origin lists its labs**, the way a Kit supplier's `kit-supplier.json` lists its Kits (https://github.com/haxtheweb/kit-schema).

```json
{
  "haxLab": 1,
  "publisher": { "name": "Example Labs", "url": "https://www.example.org/" },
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

| Field       | Required | What it holds                                                 |
| ----------- | -------- | ------------------------------------------------------------- |
| `haxLab`    | Yes      | The spec's major version, `1`.                                |
| `publisher` | Yes      | `name` (up to 200 characters), and optionally `url`.          |
| `labs`      | Yes      | 1 to 100 labs, each with a unique `id`. The fields are below. |

Each lab:

| Field         | Required | What it holds                                                                                                                                                 |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | Yes      | Lower case letters, digits and dashes, starting with a letter or digit, up to 64 characters. Unique on this origin, and stable.                               |
| `name`        | Yes      | Shown to people. Up to 120 characters.                                                                                                                        |
| `description` | No       | Up to 500 characters.                                                                                                                                         |
| `icon`        | No       | A square image, on the manifest's own origin.                                                                                                                 |
| `author`      | No       | Who made it: `name` (up to 200 characters), and optionally `url`. The kit-schema lineage shape.                                                               |
| `license`     | No       | `id`, an SPDX identifier such as `Apache-2.0` (up to 100 characters), and optionally `url`, the license itself.                                               |
| `cost`        | No       | `free`, `free-with-upgrades` or `paid`. Never a price.                                                                                                        |
| `version`     | Yes      | The current version, such as `1.2.0` or `2.0.0-beta.1`: three numbers and an optional pre-release tag, up to 40 characters.                                   |
| `url`         | Yes      | The current version's page, on the manifest's own origin.                                                                                                     |
| `versions`    | No       | Where each version lives, with `{version}` in place of the version. See [Pinning a version](#pinning-a-version).                                              |
| `size`        | No       | `minHeight`, the least height it works at, in pixels (1 to 10,000), and `aspect`, width to height, such as `16:9`.                                            |
| `needs`       | No       | What the current version says it needs. See [Needs](#needs).                                                                                                  |
| `protocol`    | Yes      | The hax-lab protocol versions the lab speaks, such as `[1]`. A host speaks the protocol only when the list includes a version it knows.                       |
| `goals`       | No       | Up to 50 goals the lab can report outcomes for: `id` (letters, digits, `_`, `.` and `-`, up to 64 characters, unique) and `label` (up to 200), both required. |

Text fields are one line of plain text, with something in them besides spaces. They carry no control characters, bidi marks or overrides, or zero-width characters (the list is in [Size caps](#size-caps-and-plain-text)). A host shows them as text, never as HTML.

### Addresses

- **What gets loaded stays on the origin.** `url`, `versions` (after the version goes in) and `icon` **must** be on the manifest's own origin, so a manifest can't send a learner somewhere else.
- **Reference links may point anywhere.** `publisher.url`, `author.url` and `license.url` are only links people can follow. Nothing is loaded from them.
- **Every address is https.** The one exception is local work: a manifest served from `http://localhost`, `http://127.0.0.1` or `http://[::1]` may use http addresses on those hosts.
- No address carries a user name or password. `blob:`, `data:`, `javascript:` and `file:` addresses are never valid.

`npm test` checks these with [`scripts/rules.mjs`](scripts/rules.mjs), which a host can use too: `manifestProblems(manifest, manifestUrl)` returns the rules a manifest breaks that JSON Schema can't express.

### Needs

`needs` says what the lab's current `version` reaches beyond its frame:

| Field     | What it says                                                                                                                                    |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `network` | The internet origins the lab connects to: `"self"` for its own, and up to 20 entries in all. Each other entry is an https origin, with no path. |
| `localAI` | `true` when the lab may reach an AI app on the learner's computer, such as Ollama.                                                              |
| `camera`  | `true` when the lab wants a camera. A claim only: version 1 never gives an embedded lab a camera.                                               |

- **`needs` is the lab's own claim.** The host can't check it. A Workbench and a host **must** show it, and say that it is the lab's claim, before anything from the lab loads.
- A lab **should** keep its own claim, for example with a `Content-Security-Policy` whose `connect-src` matches `network`.
- A lab that needs more than 20 origins says so in its `description` instead of listing them.
- **`network` never names this computer or a local network**: no `localhost`, `*.localhost` or `*.local` host (with or without a trailing dot); no IPv4 loopback, private, link-local, shared, multicast or broadcast address; no IPv6 unspecified, loopback, IPv4-compatible, IPv4-mapped, unique local, link-local, site-local or multicast address; and no NAT64 (`64:ff9b::/96`) or 6to4 (`2002::/16`) address that carries a local IPv4 address. Reaching the learner's computer is only `localAI`.

### Picking a lab

A site picks a lab by three values: the **manifest's address**, the lab's **`id`**, and optionally a **`version`**. The site stores those, not the lab's page address, so the publisher can move a lab to a new version without breaking sites that don't pin one.

- **One lab, no `id` needed.** When the manifest lists exactly one lab, a site **may** leave out the `id`, and the host uses that lab.
- **More than one, the `id` is required.** A host refuses a site that names no `id` for a manifest with more than one lab, or names an `id` the manifest doesn't list. It never guesses.
- A site **should** store the `id` even for a one-lab manifest, so it keeps working if the publisher adds a lab later.
- A publisher **should not** add a lab to a manifest that lists one lab and is already in use. Pages saved without an `id` stop working when a second lab appears, because a host doesn't guess. Serve the new lab from a new origin's manifest, or tell site authors to add the `id` first (see [Open questions](#open-questions)).

### Pinning a version

- With `versions`, a site may pin a version. The host puts the pinned version, URL-encoded, in place of `{version}`, then checks that the result is on the manifest's origin. A pinned version **must** match the `version` pattern; anything else is refused.
- **Pinned versions are fixed, versioned paths that stay hosted.** A publisher that lists `versions` keeps each published version at its path, unchanged, for as long as it runs the origin.
- With no `versions`, a pinned version that isn't the current one can't be loaded: the host loads the current version and tells the learner.
- `needs` describes the current version only. For any other pinned version, the host says so when it shows `needs`.

## Tier 2: the hax-lab protocol

Every message is exactly `{ "protocol": "hax-lab", "version": 1, "type": …, … }`, with only the fields its type lists. Each message is validated by [`schemas/message.schema.json`](schemas/message.schema.json); an example of each is in [`examples/messages/`](examples/messages/).

| Type               | From | Carries                                                                                                                       |
| ------------------ | ---- | ----------------------------------------------------------------------------------------------------------------------------- |
| `ready`            | Lab  | Optionally `goals`: up to 50 `{ id, label }`, both required, the goals it can report on.                                      |
| `context`          | Host | Each optional: `theme` (`light` or `dark`), `locale` (a language tag, up to 35 characters) and `learner` (opaque, see below). |
| `resize`           | Lab  | `height`: how tall it wants its frame, in pixels, 0 to 10,000.                                                                |
| `outcome`          | Lab  | `goal`, `result` (`met`, `partly` or `not_yet`), and optionally `evidence`: text, up to 1,000 characters.                     |
| `request-evidence` | Host | `request`: a random id, 8 to 64 letters, digits, `_` and `-`.                                                                 |
| `evidence`         | Lab  | `request` (the id it answers), and optionally `commands` and `queries` (lists of text) and `notes` (text). Caps are below.    |

- **`learner` is opaque.** It is never a name or email address: letters, digits, `_`, `.`, `:` and `-`, up to 128 characters. A host **should not** send one unless the lab needs to tell learners apart.
- **An outcome is one record per check,** not a stream. A host shows it, and never counts it.
- **Evidence** is what the learner did so far: the commands they ran, the searches they made, and any other plain text.

### Posting and receiving

Each side **must** keep these:

- **Post only to the one known origin.** The host posts to the lab's origin and the lab to the host's, never `"*"`.
- **Accept only the expected origin and window.** The host accepts a message only when its `origin` is the lab's and its `source` is the lab frame's window. The lab accepts one only when its `origin` is the host's and its `source` is its parent.
- **The origins are fixed when each side starts.** No message can change them.
- **Check every message strictly.** A receiver drops a message with an unknown `protocol`, `version` or `type`, or a known field of the wrong type. It ignores fields it doesn't know. It strips and cuts text as in [Size caps](#size-caps-and-plain-text).
- **Send only listed fields.** A sender doesn't send fields its type doesn't list.

### How the lab learns its host

The host adds `?hax-lab-host=<its origin>` to the lab's address, as a serialized origin (`https://site.example.edu`, no path). The lab **must**:

- read it, and refuse it unless it is an https origin, or http on a loopback host;
- refuse it when `location.ancestorOrigins` exists and its first entry is a different origin;
- refuse it when the page is not in a frame.

With no acceptable host, the lab **must not** speak the protocol. It still works on its own.

### The handshake

1. The lab sends `ready`. Until the host answers, it **may** send `ready` again after a short wait (the reference helper waits 0.5 and 2 seconds), in case the host wasn't listening yet.
2. The host answers each `ready` with `context`, when it has any.
3. Before the first `ready`, the host ignores every other message from the lab.

**Goals are fixed by the first `ready`.** When it listed goals, the host drops outcomes for any other goal.

**A later `ready` is a re-handshake** (say, the lab page reloaded in its frame, from the same origin and window). The host sends `context` again, keeps the first goals, and sends again any `request-evidence` still waiting.

### Asking for evidence

- The host sends `request-evidence` with a new `request` id, made from a cryptographic random source. The reference helper uses 16 characters.
- The lab answers with `evidence`, echoing the id.
- **One request at a time.** A host doesn't send a second request while one is waiting; callers share the one in flight.
- **Every request times out.** The reference helper waits 5 seconds. A late answer carries the old id, so it is dropped and can't answer the next request.
- The host drops any `evidence` whose id isn't the request it is waiting for.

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
- A receiver **must not** trust that. It **must** cut text past a cap, by UTF-16 length and without splitting a surrogate pair: oldest commands and queries first, then any single entry past 2,000. For the total it keeps `notes` first, then the newest commands, then the newest queries. A host **should** say how much was cut, so it can tell the learner.
- A receiver **must** drop a `ready` with more than 50 goals, or a goal id that breaks the pattern. A repeated goal id is ignored after its first use.
- A `resize` past 10,000 is treated as 10,000. A host **may** keep the frame inside its own limits too.

## Security rules

A host and a lab **must** keep these:

- **AI settings and keys never cross to the lab.** No message carries them, and none can: the protocol has no field for them. If a host feature uses AI, it makes the call on the site's origin, using the evidence. A lab that uses AI keeps its own settings on its own origin.
- **Evidence and outcomes are untrusted text and claims, not proof.** Any page on the lab's origin can send them, and so can the learner, from the browser's developer tools. They are for practice and feedback, never for grades. A host shows them with `textContent`, never `innerHTML`.
- **`hax-lab-host` is the lab agreeing to talk, not authentication.** Any page that frames the lab can name its own origin, and it then receives what the learner does in that frame. A lab **should** say plainly when a host is connected. `postMessage` only delivers when the parent really is on the named origin, so a wrong value can't send anything elsewhere.
- **Labs on one origin trust each other.** They share storage and can speak for each other. A publisher puts labs from different people on different origins.
- **Host labs on a separate registrable domain from sites** (such as `labs-example.org` for a course on `example.edu`, not `labs.example.edu`). A sibling subdomain is a different origin but the same site: its pages can set cookies for the parent domain, which the course site then receives.
- **The sandbox.** The lab's frame has `sandbox="allow-scripts allow-same-origin"`, so the lab keeps its own origin, plus only opt-ins the author turned on (`allow-forms`, `allow-popups`, `allow-modals`, `allow-downloads`). Never `allow-popups-to-escape-sandbox` or `allow-top-navigation`.
- **The `allow` list.** `clipboard-write`, and nothing more except the local network permissions (`local-network-access`, and the newer `local-network` and `loopback-network`):
  - for a manifest lab, only when its `needs.localAI` is `true` and it speaks the protocol (`protocol` includes 1);
  - for a Tier 0 frame, only when the author turned on local network access for that block. It is off by default.

  Either way the browser still asks the learner.

- **No camera in version 1.** A host never delegates `camera` to a lab. `needs.camera` is shown to the learner as the lab's claim, with "Open in a new tab" for a lab that needs one.
- **`credentialless`** on the frame when the page is cross-origin isolated. The frame's `referrerpolicy` **should** be `strict-origin-when-cross-origin`.
- **Lab addresses.** Only https, or http on a loopback host (`localhost`, `127.0.0.1`, `[::1]`) and only when the page itself is on a loopback host, so a published page never reaches into the learner's computer. No `blob:`, `data:`, `javascript:` or `file:` addresses, and no user name or password. A `blob:` address's origin is its creator's, so the scheme is checked, not only the origin.
- **Never the site's own origin.** A host refuses a lab, a manifest or a Tier 0 address on its own origin. With `allow-same-origin`, a frame on the same origin would be no boundary.
- **The manifest's address.** A host refuses a manifest address whose path isn't `/.well-known/hax-lab.json`, and applies the lab address rules above to it.
- **Fetching the manifest.** With `credentials: 'omit'`, `redirect: 'error'` and `referrerPolicy: 'strict-origin-when-cross-origin'`, a time limit (the reference host uses 10 seconds) and a size cap (64 KB; a publisher keeps its manifest under it). A host fetches it only once HAX's consent allows the page to contact the lab's origin, and no earlier than when the block nears view. The fetch tells the lab's publisher that the page was opened, with the page's origin as referrer.
- **Nothing loads before the learner says so.** The host shows the lab's name, origin and `needs`, and loads the lab on the learner's press. The one exception is **start without asking**, which applies only when all of these hold:
  - the author turned it on for that block (it is off by default);
  - the lab is from a manifest, and `needs.network` is present and lists only `"self"` or the lab's own origin;
  - neither `needs.localAI` nor `needs.camera` is `true`;
  - the site uses the lab's current version, since `needs` describes only that one.
- **"Open in a new tab".** Any link a host offers to open the lab uses `target="_blank" rel="noopener noreferrer"`, and follows the same address rules as the frame.
- **Nothing the lab sends reaches the page as code.** Text only, through the caps above.

## Tier 0: no manifest

With no manifest, or one that can't be read or used, a host **may** show a plain address. It frames it with the same sandbox and the same address rules, plus a link to open it in a new tab, and says that it can't tell what the lab needs. It never speaks the protocol to it: no `hax-lab-host` and no listener for its messages. It gets local network access only when the author turned it on for that block (off by default), and the browser still asks the learner.

## Versioning

`haxLab` is the manifest's major version, and the protocol's `version` its own. Within version 1, changes only add optional fields, new enum values or new message types. A host ignores fields it doesn't know, and drops message types it doesn't know (see [Schemas are for publishers and senders](#schemas-are-for-publishers-and-senders)). A change that would make a valid version 1 manifest or message invalid is a new major version.

### Draft 0

Before this spec, labs served a draft manifest with `"haxLab": 0`: one lab, with its fields (`id`, `name`, `version`, `url`, `versions`, `size`, `needs`, `protocol`, `goals` and the rest) at the top level and no `publisher` or `labs`. During the move, a host **may** read a draft 0 manifest by wrapping it as one lab:

- the lab is the manifest's top-level fields, without `haxLab`;
- the host checks that lab against `#/$defs/lab` in [`schemas/hax-lab.schema.json`](schemas/hax-lab.schema.json), and the wrapped manifest with `manifestProblems`, so the version 1 rules apply, including the same-origin rule for `url`, `versions` and `icon` only;
- a draft 0 `cost` was free text: one that isn't `free`, `free-with-upgrades` or `paid` is shown as not stated;
- it matches a site that names its `id`, or names no `id`.

Publishers **should** serve version 1 now. A host **may** stop reading draft 0 once the labs it knows have moved. The protocol was already version 1 in draft 0, and is unchanged.

## Building a lab

1. Serve your lab on its own origin, on its own registrable domain.
2. Serve a manifest that validates against [`schemas/hax-lab.schema.json`](schemas/hax-lab.schema.json) at `/.well-known/hax-lab.json`, listing each lab, with honest `needs`. The less a lab needs, the less learners are asked.
3. To speak the protocol, list `1` in `protocol`, read `hax-lab-host`, and keep the rules above. Don't rely on forms, pop-ups, dialogs or downloads inside the frame unless the author turns them on.
4. Run `npm test` in this repository with your manifest in `examples/manifests/` in a branch, or check it with any JSON Schema 2020-12 validator and `manifestProblems` from [`scripts/rules.mjs`](scripts/rules.mjs).

## Related

- Design and decisions: https://github.com/haxtheweb/issues/issues/3494 and https://github.com/haxtheweb/issues/issues/3496 (lab manifests in `iframe-loader`)
- Kits and the Open in HAX handoff: https://github.com/haxtheweb/kit-schema
- Waypoints, where sites go: https://github.com/haxtheweb/waypoint-schema

## Open questions

For https://github.com/haxtheweb/issues/issues/3494, before this spec is final:

1. **HAX consent for the manifest fetch.** #3496 says the fetch respects HAX consent. Which consent is that: an existing HAX setting for contacting other sites, or something new? This spec says only "once HAX's consent allows the page to contact the lab's origin".
2. **`license.url`.** It is optional here, as in the built `<lab-embed>`. kit-schema's lineage requires it. Should a lab's license require its link too?
3. **The caps.** At most 100 labs in a manifest, and a 64 KB manifest, are this spec's picks (64 KB is the reference host's cap). Are they right?
4. **Trust lists for lab origins.** No trust list covers lab origins yet. Should hax.cloud's and organizations' signed trust lists certify lab publishers, the way they certify Waypoints and Kit suppliers?
5. **xAPI.** Should a host record outcomes as xAPI statements, one per check? The HAX lead noted that xAPI recording needs deciding first, so version 1 only shows outcomes, and never counts them.
6. **Camera.** Version 1 never gives an embedded lab a camera. Should a later version let a host delegate `camera` when `needs.camera` is `true` and the learner agrees?
7. **A default lab.** A page that names only a manifest address works while the manifest lists one lab, and breaks when a second is added, because a host must not guess. Should a manifest be able to name a default lab, for example `"default": "<id>"`, for pages saved without an `id`? Until that is decided, a publisher that adds labs to an existing manifest breaks those pages.
