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

'use strict';

const vscode = require('vscode');

const PROVIDER_ID = 'a2ui.interactive-ui';
const SERVER_LABEL = 'Interactive UI';

/**
 * Activates the Interactive UI extension and registers the bundled local stdio
 * MCP App server via `vscode.lm.registerMcpServerDefinitionProvider`.
 */
function activate(context) {
  if (!vscode.lm || typeof vscode.lm.registerMcpServerDefinitionProvider !== 'function') {
    return;
  }

  const version =
    (context.extension && context.extension.packageJSON && context.extension.packageJSON.version) ||
    '0.1.0';
  const serverScript = context.asAbsolutePath('server/index.mjs');
  const htmlPath = context.asAbsolutePath('server/a2ui-app.html');
  const catalogPath = context.asAbsolutePath('server/a2ui-app.catalog.json');

  const didChangeEmitter = new vscode.EventEmitter();
  const provider = vscode.lm.registerMcpServerDefinitionProvider(PROVIDER_ID, {
    onDidChangeMcpServerDefinitions: didChangeEmitter.event,
    provideMcpServerDefinitions() {
      // Reuse the host's bundled Node/Electron binary so users on macOS or Windows
      // do not need a separate `node` binary on their GUI PATH.
      const env = {
        A2UI_INTERACTIVE_UI_HTML: htmlPath,
        A2UI_INTERACTIVE_UI_CATALOG: catalogPath,
      };
      if (process.versions && process.versions.electron) {
        env.ELECTRON_RUN_AS_NODE = '1';
      }

      return [
        new vscode.McpStdioServerDefinition(
          SERVER_LABEL,
          process.execPath,
          [serverScript],
          env,
          version,
        ),
      ];
    },
    resolveMcpServerDefinition(server) {
      return server;
    },
  });

  context.subscriptions.push(didChangeEmitter, provider);
}

function deactivate() {}

module.exports = {
  PROVIDER_ID,
  activate,
  deactivate,
};
