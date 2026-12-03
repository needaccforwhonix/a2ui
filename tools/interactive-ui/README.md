# Interactive UI (`tools/interactive-ui`)

Zero-egress MCP App server built on [`@a2ui/embed`](../../typescript/embed) that lets any MCP Apps host render interactive A2UI v1.0 surfaces inline with no server-side LLM and no outbound network requests.

## What is included

1. **Private superset of `basicCatalog` (`src/catalog/`)**: Combines all standard A2UI v1.0 Basic Catalog components and functions with 8 strict-CSP Lit Web Components (`ChoiceCards`, sortable `Table`, inline-SVG `Chart`, `Badge`, `ProgressBar`, `Stepper`, `Collapsible`, `KpiStrip`).
2. **Zero-egress MCP server (`src/server.ts`, `src/stdio.ts`, `src/cli.ts`)**: Exposes `get_ui_guide` and `render_ui_card` over `@a2ui/embed/mcp/express` with built-in safe `submit` follow-up handling and zero outbound HTTP requests.
3. **Companion agent skill (`skills/interactive-ui/SKILL.md`)**: Guides host assistants on when and how to compose compact cards.

## Commands

Run from this directory (or via `yarn workspace @a2ui/interactive-ui ...`):

```bash
yarn build        # Compile TypeScript and build dist/a2ui-app.html + dist/a2ui-app.catalog.json
yarn pack:stores  # Build all 4 store bundles into dist/packages/
yarn test         # Run Vitest unit/integration tests and standalone packaging smoke tests
yarn e2e          # Run Playwright strict-CSP browser E2E suite (light + dark themes)
yarn lint         # Run ESLint
yarn format:check # Verify Prettier formatting
yarn start        # Start the stdio MCP server
```

## Store bundles (`yarn pack:stores`)

`yarn pack:stores` bundles `src/stdio.ts` into a single standalone Node server (`server/index.mjs`, zero runtime `node_modules`) paired with `a2ui-app.html` and `a2ui-app.catalog.json`, then emits four host-ready packages under `dist/packages/`:

1. **VS Code, Cursor, Windsurf**: `dist/packages/interactive-ui-0.1.0.vsix` (install locally via `code --install-extension`, `cursor --install-extension`, or `windsurf --install-extension`).
2. **Claude Desktop, Goose, and Official MCP Registry**: `dist/packages/interactive-ui-0.1.0.mcpb` (double-click or drop into Claude Desktop / Goose) plus `dist/packages/mcp-registry/server.json`.
3. **Antigravity**: `dist/packages/antigravity/` and `dist/packages/interactive-ui-0.1.0-antigravity.zip`.
4. **OpenAI Codex Desktop**: `dist/packages/codex/` and `dist/packages/interactive-ui-0.1.0-codex.zip`.

You can also test a custom `a2ui-embed.config.ts` with the local CLI:

```bash
node dist/cli.js --config ./path/to/a2ui-embed.config.ts
```
