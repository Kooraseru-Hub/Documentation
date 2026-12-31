# Documentation

Consumer-independent Astro renderer. `package/` is the distribution boundary; consumers install only that directory at an immutable revision. CI-Packages owns publishing and preview integration.

`fixtures/corpus/` contains ten independently authored reference specimens, reference media attribution, and an asset manifest. `fixtures/references.json` registers each source and its candidate route. `legacy/` retains the prior captured evidence and comparison implementation for migration provenance; it is not shipped to consumers or used as a second gate.

## Development

Install Node 24, then run:

```sh
npm install
DOCS_NAVIGATION=fixtures/corpus/navigation.json DOCS_LOCALES=en,de-DE,es-ES,fr-FR,ja-JP,ko-KR,pt-BR DOCS_DIRECTORY=fixtures/corpus/docs DOCS_IMAGES=fixtures/corpus/images DOCS_THEME=fixtures/corpus/theme.css DOCS_ASSET_MANIFEST=fixtures/corpus/reference-sources/assets.json DOCS_BASE=/ DOCS_OUTPUT=build/site node package/build/renderer/build.cjs
npx playwright install chromium
```

The CI workflow runs TestivAI's Playwright adapter on all registered routes, desktop and mobile. Fresh reference-only captures create separate static and interaction comparison baselines in the runner, then candidate captures are compared against the corresponding baseline by the upstream engine. The suites use isolated witness workspaces because the reporter replaces its temporary capture inventory at the start of each invocation. No candidate is approved. Initial baselines and reports are uploaded as artifacts; before making this an immutable offline regression suite, review and commit independent reference baselines. Live reference changes and unavailable assets must be investigated, not accepted as parity.

Visual reports include pixel, DOM and computed-style diagnostics supported by TestivAI; its style list is not exhaustive. Visual and interaction comparisons are advisory: nonzero outcomes produce workflow warnings and remain visible in logs and the job summary. Build, browser setup, candidate routes and candidate functional and local layout assertions remain blocking. A live-reference capture or baseline failure is reported as incomplete evidence, along with any comparison artifacts that were produced. A warning or skipped comparison is not a verified match. Static page capture is independent of interaction assertions, so one failed reference interaction no longer prevents the other pages from being compared. Captures run with ordinary motion enabled and do not override animation styles.

`fixtures/substitutions.json` records project-specific properties of paired specimens. Raw TestivAI screenshots still include these differences; they are advisory and are not masked or approved away. `fixtures/structure.json` defines independently rooted, depth-limited HTML comparisons for the main region, API members, tables, code blocks and signatures. Each scope preserves element tags, ordered child nesting and semantic attribute values (except route-dependent values), compares normalized stable class names separately, and ignores authored text, framework metadata and project chrome. Registered documentation links are mapped to the same route identity; unregistered documentation routes compare as route kinds, not exact destinations. Structural differences are warnings with a complete JSON report and scoped snapshots in the structural-report artifact. A depth limit means deeper descendants have not been checked by that scope; nested component scopes restart their own depth budgets. Missing scopes and missing captures are not counted as matches.

## Localization and navigation

Set `DOCS_LOCALES` to a comma-separated list of BCP 47 language codes (default: en), and optionally `DOCS_NAVIGATION` to a consumer-relative JSON file with a title and nested items. A navigation item can reference an authored page by translationKey or content ID, or provide an external URL. A navigation item can associate its search results with a key in the optional `searchIndex` JSON file through `searchCategory`. Grouping and disclosure labels are authored by the consumer. The rail header has no back button by default. To link to an actual parent or overview, declare `backLink: { "href": "/", "label": "Documentation overview" }` in navigation JSON. Local URLs resolve against the current site and locale; omit the property for standalone projects. Unlisted pages remain discoverable. Localized Markdown/MDX sources share a translationKey. Published links use lowercase configured locale tags such as `/ja-jp/`. An existing language-only source resolves to a configured regional locale when the match is unique. The language menu remembers explicit selections per site base path. Pages without a translation retain the selected locale in the URL and label the original-language article.

The development corpus includes localized overview and category index variants. The captured class icon URLs come from independent Creator Hub evidence and remain fixture data; they are not a dependency of the generic renderer. The parity suite also captures hover, menu and scrolled signature states, rejecting blank images rather than approving them as baselines.

Standalone navigation has stable geometry across layouts by default. Set `sidebarGeometry: "layout"` only when intentionally matching the reference's layout-specific rail spacing. `searchLabel`, `searchLabels` (locale map), and each item's `labels` (locale map) customize localized navigation labels without duplicating the tree. Set `DOCS_AUTO_TRANSLATE=true` to offer on-device automatic translation of untranslated prose using the browser Translator API. This is optional, browser-dependent, and never translates code or API signatures; authored localized pages always take precedence. Unsupported browsers retain the labelled original content.

The static renderer installs its locked dependencies with Node 24 and `npm ci`.
On filesystems that alias colon-qualified paths to real directories, such as some
Linux NTFS mounts, it builds in a private system temporary directory and exports
the same configured output. If the temporary directory has the same limitation,
point the system temporary directory at a native filesystem. Authored inputs and
the exported Pages path stay in the consumer checkout.


Compatible filesystems build in place. Concurrent builds wait for the renderer
and output locks that they share. Scratch builds have private temporary renderer
and cache directories. A normal exit, a build error, SIGINT, or SIGTERM releases
the locks and removes that build's scratch directory after its subprocesses
stop. A process that is forcibly killed cannot run cleanup.
