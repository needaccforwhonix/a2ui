/*
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Zero-egress Interactive UI MCP App server (`@a2ui/interactive-ui`).
 *
 * Exposes `get_ui_guide` and `render_ui_card` over `@a2ui/embed/mcp/express` so
 * any MCP Apps host model can render interactive A2UI v1.0 surfaces inline with
 * no server-side LLM and no outbound network requests.
 *
 * Kept free of `@a2ui/embed/build` / `esbuild` imports so store packagers can
 * bundle this module into a self-contained single-file Node server.
 */

import {existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

import {registerExpressTools, type ExpressToolsHandle} from '@a2ui/embed/mcp/express';
import {createA2uiApp, type A2uiApp} from '@a2ui/embed/mcp/server';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';

import {INTERACTIVE_UI_CATALOG_EXAMPLES, INTERACTIVE_UI_EXTRA_INSTRUCTIONS} from './examples.js';

const PACKAGE_VERSION = '0.1.0';
const DEFAULT_SERVER_NAME = 'interactive-ui';

/** Options for {@link createInteractiveUiServer}. */
export interface CreateInteractiveUiServerOptions {
  /** Path to the built MCP App HTML file. Defaults to prebuilt `dist/a2ui-app.html`. */
  readonly htmlPath?: string;
  /** Path to the catalog schema JSON file. Defaults to prebuilt `dist/a2ui-app.catalog.json`. */
  readonly catalogSchemaPath?: string;
  /** MCP server name reported during initialization. */
  readonly name?: string;
  /** MCP server version reported during initialization. */
  readonly version?: string;
  /** Whether to include the built-in default catalog few-shot examples (default: true). */
  readonly includeDefaultExamples?: boolean;
}

/** Return value of {@link createInteractiveUiServer}. */
export interface InteractiveUiServerHandle {
  readonly server: McpServer;
  readonly app: A2uiApp;
  readonly express: ExpressToolsHandle;
  readonly htmlPath: string;
  readonly catalogSchemaPath: string;
}

/** Resolved HTML and catalog schema paths used by the Interactive UI server. */
export interface ResolvedInteractiveUiPaths {
  readonly htmlPath: string;
  readonly catalogSchemaPath: string;
}

/**
 * Resolves the prebuilt HTML and catalog schema paths, honoring explicit options and
 * `A2UI_INTERACTIVE_UI_HTML` / `A2UI_INTERACTIVE_UI_CATALOG` environment variables.
 */
export function resolveDefaultAppPaths(
  options: Pick<CreateInteractiveUiServerOptions, 'htmlPath' | 'catalogSchemaPath'> = {},
): ResolvedInteractiveUiPaths {
  const here = dirname(fileURLToPath(import.meta.url));
  const envHtml = process.env['A2UI_INTERACTIVE_UI_HTML'];
  const envCatalog = process.env['A2UI_INTERACTIVE_UI_CATALOG'];

  const htmlCandidates = [
    options.htmlPath,
    envHtml,
    resolve(here, 'a2ui-app.html'),
    resolve(here, '..', 'dist', 'a2ui-app.html'),
  ].filter(
    (candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0,
  );

  const htmlPath = htmlCandidates.find(candidate => existsSync(candidate)) ?? htmlCandidates[0]!;

  const catalogCandidates = [
    options.catalogSchemaPath,
    envCatalog,
    htmlPath.endsWith('.html') ? htmlPath.replace(/\.html$/, '.catalog.json') : undefined,
    resolve(here, 'a2ui-app.catalog.json'),
    resolve(here, '..', 'dist', 'a2ui-app.catalog.json'),
  ].filter(
    (candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0,
  );

  const catalogSchemaPath =
    catalogCandidates.find(candidate => existsSync(candidate)) ?? catalogCandidates[0]!;

  return {htmlPath, catalogSchemaPath};
}

/**
 * Creates a configured zero-egress Interactive UI MCP server with `get_ui_guide`,
 * `render_ui_card`, and built-in `submit` follow-up support.
 */
export function createInteractiveUiServer(
  options: CreateInteractiveUiServerOptions = {},
): InteractiveUiServerHandle {
  const {htmlPath, catalogSchemaPath} = resolveDefaultAppPaths(options);

  const server = new McpServer(
    {
      name: options.name ?? DEFAULT_SERVER_NAME,
      version: options.version ?? PACKAGE_VERSION,
    },
    {
      instructions: [
        'This server renders interactive UI cards inline via MCP Apps with zero server-side LLM and zero outbound network requests.',
        'Call `get_ui_guide` once to inspect available component signatures and registered actions,',
        'then pass your A2UI Express source to `render_ui_card` as the final tool call of your turn.',
      ].join(' '),
    },
  );

  const app = createA2uiApp(server, {
    html: htmlPath,
    catalogSchema: catalogSchemaPath,
    resourceName: 'Interactive UI',
    prefersBorder: false,
  });

  const includeDefaultExamples = options.includeDefaultExamples ?? true;
  const express = registerExpressTools(app, {
    guideToolName: 'get_ui_guide',
    renderToolName: 'render_ui_card',
    allowSubmit: true,
    ...(includeDefaultExamples
      ? {
          examples: INTERACTIVE_UI_CATALOG_EXAMPLES,
          extraInstructions: INTERACTIVE_UI_EXTRA_INSTRUCTIONS,
        }
      : {}),
  });

  return {server, app, express, htmlPath, catalogSchemaPath};
}
