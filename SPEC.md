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

| Field     | What it says                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `network` | The origins the lab connects to: `"self"` for its own, and up to 20 entries in all. Each other entry is an origin, with no path. |
| `localAI` | `true` when the lab may reach an AI app on the learner's computer, such as Ollama.                                               |
| `camera`  | `true` when the lab wants a camera.                                                                                              |

- **`needs` is the lab's own claim.** The host can't check it. A Workbench and a host **must** show it, and say that it is the lab's claim, before anything from the lab loads.
- A lab **should** keep its own claim, for example with a `Content-Security-Policy` whose `connect-src` matches `network`.
- A lab that needs more than 20 origins says so in its `description` instead of listing them.

### Picking a lab

A site picks a lab by three values: the **manifest's address**, the lab's **`id`**, and optionally a **`version`**. The site stores those, not the lab's page address, so the publisher can move a lab to a new version without breaking sites that don't pin one.

- **One lab, no `id` needed.** When the manifest lists exactly one lab, a site **may** leave out the `id`, and the host uses that lab.
- **More than one, the `id` is required.** A host refuses a site that names no `id` for a manifest with more than one lab, or names an `id` the manifest doesn't list. It never guesses.
- A site **should** store the `id` even for a one-lab manifest, so it keeps working if the publisher adds a lab later.

### Pinning a version

- With `versions`, a site may pin a version. The host puts the pinned version, URL-encoded, in place of `{version}`, then checks that the result is on the manifest's origin. A pinned version **must** match the `version` pattern; anything else is refused.
- **Pinned versions are fixed, versioned paths that stay hosted.** A publisher that lists `versions` keeps each published version at its path, unchanged, for as long as it runs the origin.
- With no `versions`, a pinned version that isn't the current one can't be loaded: the host loads the current version and tells the learner.
- `needs` describes the current version only. For any other pinned version, the host says so when it shows `needs`.

## Tier 2: the hax-lab protocol

Every message is exactly `{ "protocol": "hax-lab", "version": 1, "type": …, … }`, with only the fields its type lists. Each message is validated by [`schemas/message.schema.json`](schemas/message.schema.json); an example of each is in [`examples/messages/`](examples/messages/).

| Type               | From | Carries                                                                                                                       |
| ------------------ | ---- | ----------------------------------------------------------------------------------------------------------------------------- |
| `ready`            | Lab  | Optionally `goals`: up to 50 `{ id, label }`, the goals it can report on.                                                     |
| `context`          | Host | Each optional: `theme` (`light` or `dark`), `locale` (a language tag, up to 35 characters) and `learner` (opaque, see below). |
| `resize`           | Lab  | `height`: how tall it wants its frame, in pixels, 0 to 10,000.                                                                |
| `outcome`          | Lab  | `goal`, `result` (`met`, `partly` or `not_yet`), and optionally `evidence`: text, up to 1,000 characters.                     |
| `request-evidence` | Host | `request`: a random id, 8 to 64 letters, digits, `_` and `-`.                                                                 |
| `evidence`         | Lab  | `request` (the id it answers), and optionally `commands` and `queries` (lists of text) and `notes` (text). Caps are below.    |

- **`learner` is opaque.** It is never a name or email address: letters, digits, `_`, `.`, `:` and `-`, up to 128 characters. A host **should not** send one unless the lab needs to tell learners apart.
- **An outcome is one record per check,** not a stream. A host **may** record it as one xAPI statement.
- **Evidence** is what the learner did so far: the commands they ran, the searches they made, and any other plain text.

### Posting and receiving

- **Post only to the one known origin.** The host posts to the lab's origin and the lab to the host's, never `"*"`.
- **Accept only the expected origin and window.** The host accepts a message only when its `origin` is the lab's and its `source` is the lab frame's window. The lab accepts one only when its `origin` is the host's and its `source` is its parent.
- **The origins are fixed when each side starts.** No message can change them.
- **Check every message strictly.** A receiver drops a message with an unknown `protocol`, `version` or `type`, or a known field of the wrong type. It ignores fields it doesn't know. Text past a cap is cut, as below.
- Senders **must not** send fields their type doesn't list.

### How the lab learns its host

The host adds `?hax-lab-host=<its origin>` to the lab's address, as a serialized origin (`https://site.example.edu`, no path). The lab:

- reads it, and refuses it unless it is an https origin, or http on a loopback host;
- refuses it when `location.ancestorOrigins` exists and its first entry is a different origin;
- refuses it when the page is not in a frame.

With no acceptable host, the lab doesn't speak the protocol. It still works on its own.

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

All text is plain text. Before sending, a lab strips, and on receipt a host strips again:

- the C0 control characters except tab and newline (U+0000 to U+0008, U+000B to U+001F), DEL and the C1 controls (U+007F to U+009F);
- the bidi marks, embeddings, overrides and isolates (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069);
- the zero-width characters (U+200B to U+200D, U+2060, U+FEFF);
- the Unicode line and paragraph separators (U+2028, U+2029).

A carriage return followed by a newline, or alone, becomes a newline. A goal `label` is one line: tabs and newlines become spaces.

| What                  | Cap, in characters                         |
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

- A sender stays within the caps. The schema rejects a message past any of them, and `messageProblems(message)` in [`scripts/rules.mjs`](scripts/rules.mjs) checks the 60,000 total.
- A receiver doesn't trust that. It cuts text past a cap: oldest commands and queries first, then any single entry past 2,000. For the total it keeps `notes` first, then the newest commands, then the newest queries. A host **should** say how much was cut, so it can tell the learner.
- A `ready` with more than 50 goals, or a goal id that breaks the pattern, is dropped. A repeated goal id is ignored after its first use.
- A `resize` past 10,000 is treated as 10,000. A host **may** keep the frame inside its own limits too.

## Security rules

A host and a lab **must** keep these:

- **AI settings and keys never cross to the lab.** No message carries them, and none can: the protocol has no field for them. If a host feature uses AI, it makes the call on the site's origin, using the evidence. A lab that uses AI keeps its own settings on its own origin.
- **Evidence and outcomes are untrusted text and claims, not proof.** Any page on the lab's origin can send them, and so can the learner, from the browser's developer tools. They are for practice and feedback, never for grades. A host shows them with `textContent`, never `innerHTML`.
- **`hax-lab-host` is the lab agreeing to talk, not authentication.** Any page that frames the lab can name its own origin, and it then receives what the learner does in that frame. A lab **should** say plainly when a host is connected. `postMessage` only delivers when the parent really is on the named origin, so a wrong value can't send anything elsewhere.
- **Labs on one origin trust each other.** They share storage and can speak for each other. A publisher puts labs from different people on different origins.
- **Host labs on a separate registrable domain from sites** (such as `labs-example.org` for a course on `example.edu`, not `labs.example.edu`). A sibling subdomain is a different origin but the same site: its pages can set cookies for the parent domain, which the course site then receives.
- **The sandbox.** The lab's frame has `sandbox="allow-scripts allow-same-origin"`, so the lab keeps its own origin, plus only opt-ins the author turned on (`allow-forms`, `allow-popups`, `allow-modals`, `allow-downloads`). Never `allow-popups-to-escape-sandbox` or `allow-top-navigation`.
- **The `allow` list.** `clipboard-write`, and nothing more except:
  - the local network permissions (`local-network-access`, and the newer `local-network` and `loopback-network`) only when `needs.localAI` is `true` and the lab speaks the protocol;
  - `camera` only when `needs.camera` is `true` and the host offers it to the learner. A host that doesn't offers "Open in a new tab" instead.
- **`credentialless`** on the frame when the page is cross-origin isolated. The frame's `referrerpolicy` **should** be `strict-origin-when-cross-origin`.
- **Lab addresses.** Only https, or http on a loopback host (`localhost`, `127.0.0.1`, `[::1]`) and only when the page itself is on a loopback host, so a published page never reaches into the learner's computer. No `blob:`, `data:`, `javascript:` or `file:` addresses, and no user name or password. A `blob:` address's origin is its creator's, so the scheme is checked, not only the origin.
- **Never the site's own origin.** A host refuses a lab, a manifest or a Tier 0 address on its own origin. With `allow-same-origin`, a frame on the same origin would be no boundary.
- **Fetching the manifest.** With `credentials: 'omit'` and `redirect: 'error'`, a time limit (the reference host uses 10 seconds) and a size cap (64 KB; a publisher keeps its manifest under it). A host fetches it only once HAX's consent allows the page to contact the lab's origin, and no earlier than when the block nears view. The fetch tells the lab's publisher that the page was opened, with the page's origin as referrer.
- **Nothing loads before the learner says so.** The host shows the lab's name, origin and `needs`, and loads the lab on the learner's press. An author **may** turn on starting without asking, which applies only when the lab's `needs` are its own origin alone (no other origins, no `localAI`, no `camera`) and the site uses the current version.
- **Nothing the lab sends reaches the page as code.** Text only, through the caps above.

## Tier 0: no manifest

With no manifest, or one that can't be read or used, a host **may** show a plain address. It frames it with the same sandbox and the same address rules, plus a link to open it in a new tab, and says that it can't tell what the lab needs. It never speaks the protocol to it: no `hax-lab-host`, no listener for its messages, no local network permissions.

## Versioning

`haxLab` is the manifest's major version, and the protocol's `version` its own. Within version 1, changes only add optional fields, new enum values or new message types. A host ignores manifest fields it doesn't know, and drops message types it doesn't know. A change that would make a valid version 1 manifest or message invalid is a new major version.

### Draft 0

Before this spec, labs served a draft manifest with `"haxLab": 0`: one lab, with its fields (`id`, `name`, `version`, `url`, `versions`, `size`, `needs`, `protocol`, `goals` and the rest) at the top level and no `publisher` or `labs`. During the move, a host **may** read a draft 0 manifest as a version 1 manifest with that one lab:

- the lab is the manifest's top-level fields, without `haxLab`;
- it matches a site that names its `id`, or names no `id`;
- the version 1 rules apply to it, including the same-origin rule for `url`, `versions` and `icon` only.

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
