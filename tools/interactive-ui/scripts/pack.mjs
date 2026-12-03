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
 * Packages `@a2ui/interactive-ui` into four self-contained store-ready bundles
 * sharing one zero-egress Node server (`server/index.mjs`) and one built HTML app:
 *
 *   1. VS Code / Cursor / Windsurf `.vsix` extension (`mcpServerDefinitionProviders`)
 *   2. Claude Desktop / Goose / Official MCP Registry `.mcpb` bundle + `server.json`
 *   3. Antigravity plugin directory + `.zip`
 *   4. OpenAI Codex Desktop plugin directory + `.zip`
 */

import {createHash} from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

import {build as esbuild} from 'esbuild';

import {createZipArchive} from './zip.mjs';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..');

const CJS_SHIM_BANNER =
  "import {createRequire as __a2uiCreateRequire} from 'node:module'; const require = __a2uiCreateRequire(import.meta.url);";

const DISPLAY_NAME = 'Interactive UI';
const DESCRIPTION =
  'Zero-egress MCP App that renders interactive A2UI v1.0 comparison cards, sortable tables, inline SVG charts, KPI summaries, and parameter sliders inline in chat (no server-side LLM).';

const TOOLS_METADATA = [
  {
    name: 'get_ui_guide',
    description:
      'Returns A2UI Express grammar, component signatures (Basic Catalog plus ChoiceCards, Table, Chart, KpiStrip, Stepper, ProgressBar, Badge, Collapsible), and examples.',
  },
  {
    name: 'render_ui_card',
    description:
      'Compiles A2UI Express into an interactive, zero-egress inline card with built-in submit follow-up support.',
  },
];

const SUGGESTED_PROMPTS = [
  'Render an interactive decision card comparing Managed PostgreSQL vs Global Distributed SQL, with PostgreSQL recommended.',
  'Compare 4 backend runtimes with a KPI strip, grouped bar chart, sortable table, and collapsible benchmark notes.',
  'Build an interactive canary rollout settings card with a slider linked to a progress bar, auto-rollback toggle, and submit button.',
];

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function writeJson(filePath, data) {
  mkdirSync(dirname(filePath), {recursive: true});
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function writeTreeAndZip(targetDir, entries, zipPath) {
  rmSync(targetDir, {recursive: true, force: true});
  for (const entry of entries) {
    const dest = join(targetDir, entry.name);
    mkdirSync(dirname(dest), {recursive: true});
    writeFileSync(dest, entry.data);
    if (entry.mode) {
      chmodSync(dest, entry.mode);
    }
  }
  if (zipPath) {
    const zipBuf = createZipArchive(entries);
    mkdirSync(dirname(zipPath), {recursive: true});
    writeFileSync(zipPath, zipBuf);
    return zipBuf;
  }
  return null;
}

/**
 * Bundles `src/stdio.ts` into one self-contained ESM Node script with zero
 * external runtime dependencies.
 */
export async function bundleStandaloneServer(packageRoot = PACKAGE_ROOT) {
  const result = await esbuild({
    entryPoints: [join(packageRoot, 'src', 'stdio.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    write: false,
    banner: {js: CJS_SHIM_BANNER},
    minifySyntax: true,
    absWorkingDir: packageRoot,
    logLevel: 'silent',
  });
  return Buffer.from(result.outputFiles[0].contents);
}

function buildVsixContentTypesXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".cjs" ContentType="application/javascript" />
  <Default Extension=".html" ContentType="text/html" />
  <Default Extension=".json" ContentType="application/json" />
  <Default Extension=".md" ContentType="text/markdown" />
  <Default Extension=".mjs" ContentType="application/javascript" />
  <Default Extension=".vsixmanifest" ContentType="text/xml" />
  <Override PartName="/extension/LICENSE" ContentType="text/plain" />
</Types>
`;
}

function buildVsixManifestXml({publisher, id, version, displayName, description}) {
  return `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="${xmlEscape(id)}" Version="${xmlEscape(version)}" Publisher="${xmlEscape(publisher)}" />
    <DisplayName>${xmlEscape(displayName)}</DisplayName>
    <Description xml:space="preserve">${xmlEscape(description)}</Description>
    <Tags>a2ui,mcp,mcp-apps,interactive-ui,charts,tables</Tags>
    <Categories>AI,Chat,Visualization</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="^1.101.0" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />
    </Properties>
    <License>extension/LICENSE</License>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code" />
  </Installation>
  <Dependencies />
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true" />
  </Assets>
</PackageManifest>
`;
}

/**
 * Builds all four store distributions into `outDir` and returns paths and sizes.
 */
export async function packStoreBundles(options = {}) {
  const packageRoot = options.packageRoot ?? PACKAGE_ROOT;
  const outDir = resolve(options.outDir ?? join(packageRoot, 'dist', 'packages'));
  const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
  const version = options.version ?? pkg.version ?? '0.1.0';
  const publisher = options.publisher ?? process.env['VSIX_PUBLISHER'] ?? 'a2ui';

  const htmlPath = join(packageRoot, 'dist', 'a2ui-app.html');
  const catalogPath = join(packageRoot, 'dist', 'a2ui-app.catalog.json');
  if (!existsSync(htmlPath) || !existsSync(catalogPath)) {
    throw new Error(
      `Missing built app artifacts in ${join(packageRoot, 'dist')}. Run "yarn build" before packing.`,
    );
  }

  const serverBundle = await bundleStandaloneServer(packageRoot);
  const appHtml = readFileSync(htmlPath);
  const appCatalog = readFileSync(catalogPath);
  const skillMd = readFileSync(join(packageRoot, 'skills', 'interactive-ui', 'SKILL.md'));
  const antigravityRule = readFileSync(
    join(packageRoot, 'packaging', 'antigravity', 'rules', 'interactive-ui.md'),
  );
  const vscodeExtension = readFileSync(join(packageRoot, 'packaging', 'vscode', 'extension.cjs'));
  const readmeMd = readFileSync(join(packageRoot, 'README.md'));
  const licensePath = join(REPO_ROOT, 'LICENSE');
  const licenseTxt = existsSync(licensePath)
    ? readFileSync(licensePath)
    : Buffer.from('Apache-2.0\n', 'utf8');

  mkdirSync(outDir, {recursive: true});

  const sharedServerEntries = (prefix = 'server') => [
    {name: `${prefix}/index.mjs`, data: serverBundle, mode: 0o755},
    {name: `${prefix}/a2ui-app.html`, data: appHtml},
    {name: `${prefix}/a2ui-app.catalog.json`, data: appCatalog},
  ];

  // 1. VS Code / Cursor / Windsurf (.vsix)
  const vscodePkgJson = {
    name: 'interactive-ui',
    displayName: DISPLAY_NAME,
    description: DESCRIPTION,
    version,
    publisher,
    license: 'Apache-2.0',
    repository: {
      type: 'git',
      url: 'https://github.com/a2ui-project/a2ui.git',
      directory: 'tools/interactive-ui',
    },
    homepage: 'https://a2ui.org',
    engines: {vscode: '^1.101.0'},
    categories: ['AI', 'Chat', 'Visualization'],
    keywords: ['a2ui', 'mcp', 'mcp-apps', 'interactive-ui', 'charts', 'tables'],
    main: './extension.cjs',
    activationEvents: ['onStartupFinished'],
    contributes: {
      mcpServerDefinitionProviders: [
        {
          id: 'a2ui.interactive-ui',
          label: DISPLAY_NAME,
        },
      ],
    },
  };

  const vsixPath = join(outDir, `interactive-ui-${version}.vsix`);
  const vsixBuf = createZipArchive([
    {name: '[Content_Types].xml', data: buildVsixContentTypesXml()},
    {
      name: 'extension.vsixmanifest',
      data: buildVsixManifestXml({
        publisher,
        id: 'interactive-ui',
        version,
        displayName: DISPLAY_NAME,
        description: DESCRIPTION,
      }),
    },
    {name: 'extension/package.json', data: `${JSON.stringify(vscodePkgJson, null, 2)}\n`},
    {name: 'extension/extension.cjs', data: vscodeExtension},
    {name: 'extension/README.md', data: readmeMd},
    {name: 'extension/LICENSE', data: licenseTxt},
    ...sharedServerEntries('extension/server'),
  ]);
  writeFileSync(vsixPath, vsixBuf);

  // 2. Claude Desktop / Goose / Official MCP Registry (.mcpb + server.json)
  const mcpbManifest = {
    manifest_version: '0.3',
    name: 'interactive-ui',
    display_name: DISPLAY_NAME,
    version,
    description: DESCRIPTION,
    author: {
      name: 'A2UI Team',
      url: 'https://a2ui.org',
    },
    license: 'Apache-2.0',
    repository: {
      type: 'git',
      url: 'https://github.com/a2ui-project/a2ui',
    },
    server: {
      type: 'node',
      entry_point: 'server/index.mjs',
      mcp_config: {
        command: 'node',
        args: ['${__dirname}/server/index.mjs'],
        env: {
          A2UI_INTERACTIVE_UI_HTML: '${__dirname}/server/a2ui-app.html',
          A2UI_INTERACTIVE_UI_CATALOG: '${__dirname}/server/a2ui-app.catalog.json',
        },
      },
    },
    tools: TOOLS_METADATA,
    prompts: [
      {
        name: 'compare_options',
        description: 'Compare two or more options with an interactive decision card.',
        text: SUGGESTED_PROMPTS[0],
      },
    ],
  };

  const mcpbPath = join(outDir, `interactive-ui-${version}.mcpb`);
  const mcpbBuf = createZipArchive([
    {name: 'manifest.json', data: `${JSON.stringify(mcpbManifest, null, 2)}\n`},
    ...sharedServerEntries('server'),
  ]);
  writeFileSync(mcpbPath, mcpbBuf);
  const mcpbSha256 = sha256Hex(mcpbBuf);

  const registryServerJsonPath = join(outDir, 'mcp-registry', 'server.json');
  writeJson(registryServerJsonPath, {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: 'io.github.a2ui-project/interactive-ui',
    title: DISPLAY_NAME,
    description: DESCRIPTION,
    version,
    repository: {
      url: 'https://github.com/a2ui-project/a2ui',
      source: 'github',
      subfolder: 'tools/interactive-ui',
    },
    packages: [
      {
        registryType: 'mcpb',
        registryBaseUrl: 'https://github.com',
        identifier: `https://github.com/a2ui-project/a2ui/releases/download/interactive-ui-v${version}/interactive-ui-${version}.mcpb`,
        fileSha256: mcpbSha256,
        transport: {
          type: 'stdio',
        },
      },
    ],
  });

  // 3. Antigravity plugin (directory + .zip)
  const antigravityDir = join(outDir, 'antigravity');
  const antigravityZipPath = join(outDir, `interactive-ui-${version}-antigravity.zip`);
  const antigravityPluginJson = {
    name: 'interactive-ui',
    displayName: DISPLAY_NAME,
    description: DESCRIPTION,
    version,
    author: {name: 'A2UI Team'},
    suggestedPrompts: SUGGESTED_PROMPTS,
  };
  const antigravityMcpConfig = {
    mcpServers: {
      ui: {
        command: 'node',
        args: ['${PLUGIN_ROOT}/server/index.mjs'],
        env: {
          A2UI_INTERACTIVE_UI_HTML: '${PLUGIN_ROOT}/server/a2ui-app.html',
          A2UI_INTERACTIVE_UI_CATALOG: '${PLUGIN_ROOT}/server/a2ui-app.catalog.json',
        },
      },
    },
  };
  const antigravityZipBuf = writeTreeAndZip(
    antigravityDir,
    [
      {name: 'plugin.json', data: `${JSON.stringify(antigravityPluginJson, null, 2)}\n`},
      {name: 'mcp_config.json', data: `${JSON.stringify(antigravityMcpConfig, null, 2)}\n`},
      {name: 'skills/interactive-ui/SKILL.md', data: skillMd},
      {name: 'rules/interactive-ui.md', data: antigravityRule},
      ...sharedServerEntries('server'),
    ],
    antigravityZipPath,
  );

  // 4. OpenAI Codex Desktop plugin (directory + .zip)
  const codexDir = join(outDir, 'codex');
  const codexZipPath = join(outDir, `interactive-ui-${version}-codex.zip`);
  const codexPluginJson = {
    name: 'interactive-ui',
    version,
    description: DESCRIPTION,
    skills: './skills/',
    mcpServers: './.mcp.json',
  };
  const codexMcpJson = {
    mcpServers: {
      'interactive-ui': {
        type: 'stdio',
        command: 'node',
        args: ['./server/index.mjs'],
      },
    },
  };
  const codexZipBuf = writeTreeAndZip(
    codexDir,
    [
      {name: '.codex-plugin/plugin.json', data: `${JSON.stringify(codexPluginJson, null, 2)}\n`},
      {name: '.mcp.json', data: `${JSON.stringify(codexMcpJson, null, 2)}\n`},
      {name: 'skills/interactive-ui/SKILL.md', data: skillMd},
      ...sharedServerEntries('server'),
    ],
    codexZipPath,
  );

  return {
    version,
    outDir,
    serverBundleBytes: serverBundle.length,
    vsix: {path: vsixPath, bytes: vsixBuf.length},
    mcpb: {path: mcpbPath, bytes: mcpbBuf.length, sha256: mcpbSha256},
    mcpRegistry: {path: registryServerJsonPath},
    antigravity: {
      dir: antigravityDir,
      zipPath: antigravityZipPath,
      bytes: antigravityZipBuf.length,
    },
    codex: {dir: codexDir, zipPath: codexZipPath, bytes: codexZipBuf.length},
  };
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  const parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: false,
    options: {
      'out-dir': {type: 'string'},
      publisher: {type: 'string'},
    },
  });
  const result = await packStoreBundles({
    outDir: parsed.values['out-dir'],
    publisher: parsed.values.publisher,
  });
  const kb = bytes => `${(bytes / 1024).toFixed(1)} KiB`;
  console.log(`Bundled standalone server/index.mjs (${kb(result.serverBundleBytes)})`);
  console.log(`  VS Code / Cursor / Windsurf: ${result.vsix.path} (${kb(result.vsix.bytes)})`);
  console.log(`  Claude Desktop / Goose:      ${result.mcpb.path} (${kb(result.mcpb.bytes)})`);
  console.log(`  Official MCP Registry:       ${result.mcpRegistry.path}`);
  console.log(
    `  Antigravity:                 ${result.antigravity.dir} (${kb(result.antigravity.bytes)} zip)`,
  );
  console.log(`  OpenAI Codex Desktop:        ${result.codex.dir} (${kb(result.codex.bytes)} zip)`);
}
