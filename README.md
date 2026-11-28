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

The CI workflow runs TestivAI's Playwright adapter on all registered routes, desktop and mobile. A fresh reference-only capture creates a comparison baseline in the runner, then candidate captures are compared against it by the upstream engine. No candidate is approved. Initial baselines and reports are uploaded as artifacts; before making this an immutable offline regression suite, review and commit independent reference baselines. Live reference changes and unavailable assets must be investigated, not accepted as parity.

Visual reports include pixel, DOM and computed-style diagnostics supported by TestivAI; its style list is not exhaustive. A passing result is limited to the captured states. Captures run with ordinary motion enabled and do not override animation styles.

`fixtures/substitutions.json` records the project-specific properties of paired specimens. The capture gate currently compares full pages and does not apply property-level substitutions. Record a failing comparison as incomplete until each difference can be attributed and independently checked.

## Localization and navigation

Set `DOCS_LOCALES` to a comma-separated list of BCP 47 language codes (default: en), and optionally `DOCS_NAVIGATION` to a consumer-relative JSON file with a title and nested items. A navigation item can reference an authored page by translationKey or content ID, or provide an external URL. A navigation item can associate its search results with a key in the optional `searchIndex` JSON file through `searchCategory`. Grouping and disclosure labels are authored by the consumer. Unlisted pages remain discoverable. Localized Markdown/MDX sources share a translationKey. Published links use lowercase configured locale tags such as `/ja-jp/`. An existing language-only source resolves to a configured regional locale when the match is unique. The language menu remembers explicit selections per site base path. Pages without a translation retain the selected locale in the URL and label the original-language article.

The development corpus includes localized overview and category index variants. The captured class icon URLs come from independent Creator Hub evidence and remain fixture data; they are not a dependency of the generic renderer. The parity suite also captures hover, menu and scrolled signature states, rejecting blank images rather than approving them as baselines.
