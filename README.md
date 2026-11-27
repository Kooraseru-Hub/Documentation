# Documentation

Consumer-independent Astro renderer. `package/` is the distribution boundary; consumers install only that directory at an immutable revision. CI-Packages owns publishing and preview integration.

`fixtures/corpus/` contains ten independently authored reference specimens, reference media attribution, and an asset manifest. `fixtures/references.json` registers each source and its candidate route. `legacy/` retains the prior captured evidence and comparison implementation for migration provenance; it is not shipped to consumers or used as a second gate.

## Development

Install Node 24, then run:

```sh
npm install
DOCS_DIRECTORY=fixtures/corpus/docs DOCS_IMAGES=fixtures/corpus/images DOCS_THEME=fixtures/corpus/theme.css DOCS_ASSET_MANIFEST=fixtures/corpus/reference-sources/assets.json DOCS_BASE=/ DOCS_OUTPUT=build/site node package/build/renderer/build.cjs
npx playwright install chromium
```

The CI workflow runs TestivAI's Playwright adapter on all registered routes, desktop and mobile. A fresh reference-only capture creates a comparison baseline in the runner, then candidate captures are compared against it by the upstream engine. No candidate is approved. Initial baselines and reports are uploaded as artifacts; before making this an immutable offline regression suite, review and commit independent reference baselines. Live reference changes and unavailable assets must be investigated, not accepted as parity.

Visual reports include pixel, DOM and computed-style diagnostics supported by TestivAI; its style list is not exhaustive. A passing result is limited to the captured states.
