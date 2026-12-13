'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Disable Electron's ASAR fs hook so we can write raw .asar bytes cleanly
process.noAsar = true;

const ROOT = path.resolve(__dirname, '..');
const ELECTRON_DIST = path.join(ROOT, 'node_modules', 'electron', 'dist');
const FILEE_SRC = 'C:\\Program Files\\Filee';
const RELEASE_DIR = path.join(ROOT, 'release');
const OUT_DIR = path.join(RELEASE_DIR, '糯米小狗转换器');
const RES_DIR = path.join(OUT_DIR, 'resources');
const ENGINE_OUT = path.join(RES_DIR, 'engine');

const APP_EXE_NAME = '糯米小狗转换器.exe';

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyDirRecursive(src, dst) {
  ensureDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

// ---------------------------------------------------------------------------
// 1. Clean & create target portable directory
// ---------------------------------------------------------------------------
process.stdout.write('[1/4] Cleaning output directory...\n');
if (fs.existsSync(OUT_DIR)) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}
ensureDir(RES_DIR);

// ---------------------------------------------------------------------------
// 2. Copy Electron Windows x64 runtime (trimmed locales, renamed .exe)
// ---------------------------------------------------------------------------
process.stdout.write('[2/4] Copying Electron runtime...\n');
const SKIP_ELECTRON_TOP = new Set([
  'electron.exe',
  'LICENSE',
  'LICENSES.chromium.html',
  'version',
  'locales',
  'resources',
]);

for (const entry of fs.readdirSync(ELECTRON_DIST, { withFileTypes: true })) {
  if (SKIP_ELECTRON_TOP.has(entry.name)) continue;
  const s = path.join(ELECTRON_DIST, entry.name);
  const d = path.join(OUT_DIR, entry.name);
  if (entry.isDirectory()) {
    copyDirRecursive(s, d);
  } else if (entry.isFile()) {
    fs.copyFileSync(s, d);
  }
}

// Rename electron.exe -> 糯米小狗转换器.exe
fs.copyFileSync(path.join(ELECTRON_DIST, 'electron.exe'), path.join(OUT_DIR, APP_EXE_NAME));

// Keep only zh-CN and en-US Chromium locales (saves ~30 MB)
const localesOut = path.join(OUT_DIR, 'locales');
ensureDir(localesOut);
for (const pak of ['zh-CN.pak', 'en-US.pak']) {
  const srcPak = path.join(ELECTRON_DIST, 'locales', pak);
  if (fs.existsSync(srcPak)) {
    fs.copyFileSync(srcPak, path.join(localesOut, pak));
  }
}

// Place puppy-icon.ico directly under resources/ so Windows shortcuts & dialogs read it cleanly
fs.copyFileSync(
  path.join(ROOT, 'assets', 'puppy-icon.ico'),
  path.join(RES_DIR, 'puppy-icon.ico'),
);

// ---------------------------------------------------------------------------
// 3. Pack Electron resources/app.asar (exact Chromium Pickle + SHA256 integrity)
// ---------------------------------------------------------------------------
process.stdout.write('[3/4] Packing resources/app.asar...\n');

const ASAR_FILES = [
  'package.json',
  'main.js',
  'preload.js',
  'index.html',
  'style.css',
  'renderer.js',
  'assets/puppy.glb',
  'assets/puppy-icon.ico',
  'node_modules/three/build/three.module.js',
  'node_modules/three/build/three.core.js',
  'node_modules/three/examples/jsm/loaders/GLTFLoader.js',
  'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js',
  'node_modules/three/examples/jsm/environments/RoomEnvironment.js',
];

function computeIntegrity(buf) {
  const BLOCK_SIZE = 4 * 1024 * 1024;
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const blocks = [];
  for (let off = 0; off < buf.length; off += BLOCK_SIZE) {
    blocks.push(
      crypto.createHash('sha256').update(buf.subarray(off, Math.min(buf.length, off + BLOCK_SIZE))).digest('hex'),
    );
  }
  if (blocks.length === 0) {
    blocks.push(crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
  }
  return { algorithm: 'SHA256', hash, blockSize: BLOCK_SIZE, blocks };
}

function buildAsar(fileList, outPath) {
  const tree = { files: {} };
  const buffers = [];
  let offset = 0;

  for (const rel of fileList) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing required file for app.asar: ${abs}`);
    }
    const buf = fs.readFileSync(abs);
    const parts = rel.split('/');
    let node = tree.files;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!node[seg]) node[seg] = { files: {} };
      node = node[seg].files;
    }
    const leafName = parts[parts.length - 1];
    node[leafName] = {
      size: buf.length,
      offset: String(offset),
      integrity: computeIntegrity(buf),
    };
    buffers.push(buf);
    offset += buf.length;
  }

  const jsonBuf = Buffer.from(JSON.stringify(tree), 'utf8');
  const paddedJsonLen = Math.ceil(jsonBuf.length / 4) * 4;
  const padLen = paddedJsonLen - jsonBuf.length;

  const innerPayloadSize = 4 + paddedJsonLen;
  const innerPickleSize = 4 + innerPayloadSize;

  const header = Buffer.alloc(16 + paddedJsonLen, 0);
  header.writeUInt32LE(4, 0);
  header.writeUInt32LE(innerPickleSize, 4);
  header.writeUInt32LE(innerPayloadSize, 8);
  header.writeUInt32LE(jsonBuf.length, 12);
  jsonBuf.copy(header, 16);

  const outStream = fs.openSync(outPath, 'w');
  try {
    fs.writeSync(outStream, header);
    for (const b of buffers) {
      fs.writeSync(outStream, b);
    }
  } finally {
    fs.closeSync(outStream);
  }
  return { fileCount: fileList.length, totalBytes: header.length + offset, padLen };
}

const asarPath = path.join(RES_DIR, 'app.asar');
const asarStats = buildAsar(ASAR_FILES, asarPath);
process.stdout.write(
  `      Packed ${asarStats.fileCount} files -> app.asar (${(asarStats.totalBytes / 1048576).toFixed(2)} MB)\n`,
);

// ---------------------------------------------------------------------------
// 4. Copy trimmed self-contained offline conversion engine (resources/engine/)
// ---------------------------------------------------------------------------
process.stdout.write('[4/4] Copying trimmed offline conversion engine...\n');
ensureDir(ENGINE_OUT);

const depsJsonPath = path.join(FILEE_SRC, 'filee-cli.deps.json');
const deps = JSON.parse(fs.readFileSync(depsJsonPath, 'utf8'));
const neededNames = new Set([
  'filee-cli.exe',
  'filee-cli.dll',
  'filee-cli.deps.json',
  'filee-cli.runtimeconfig.json',
]);

for (const tgt of Object.values(deps.targets)) {
  for (const pkg of Object.values(tgt)) {
    for (const section of ['runtime', 'native', 'runtimeTargets']) {
      if (pkg[section]) {
        for (const f of Object.keys(pkg[section])) {
          neededNames.add(path.basename(f));
        }
      }
    }
  }
}

// Also preserve VC++ runtime DLLs so friends without VC++ Redistributable never hit DLL errors
const EXTRA_RUNTIME_RE = /^(vcruntime|msvcp|concrt|vccorlib|vcamp|ucrtbase|api-ms-win-).*\.dll$/i;

let copiedEngineFiles = 0;
let copiedEngineBytes = 0;

for (const entry of fs.readdirSync(FILEE_SRC, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const name = entry.name;
  if (neededNames.has(name) || EXTRA_RUNTIME_RE.test(name)) {
    const s = path.join(FILEE_SRC, name);
    const d = path.join(ENGINE_OUT, name);
    fs.copyFileSync(s, d);
    copiedEngineFiles += 1;
    copiedEngineBytes += fs.statSync(d).size;
  }
}

// Copy engines/ subfolder (7zip + rhwp) for full archive/document parity
const subEnginesSrc = path.join(FILEE_SRC, 'engines');
if (fs.existsSync(subEnginesSrc)) {
  copyDirRecursive(subEnginesSrc, path.join(ENGINE_OUT, 'engines'));
}

// ---------------------------------------------------------------------------
// 5. Copy complete open-source license & third-party attribution files
// ---------------------------------------------------------------------------
process.stdout.write('[5/5] Bundling open-source licenses (licenses/)...\n');
const licensesOut = path.join(OUT_DIR, 'licenses');
ensureDir(licensesOut);

const licenseCopies = [
  [path.join(ROOT, 'LICENSE'), path.join(licensesOut, 'LICENSE.txt')],
  [path.join(ROOT, 'THIRD-PARTY-NOTICES.md'), path.join(licensesOut, 'THIRD-PARTY-NOTICES.md')],
  [path.join(ELECTRON_DIST, 'LICENSE'), path.join(licensesOut, 'LICENSE.electron.txt')],
  [path.join(ELECTRON_DIST, 'LICENSES.chromium.html'), path.join(licensesOut, 'LICENSES.chromium.html')],
  [path.join(ROOT, 'node_modules', 'three', 'LICENSE'), path.join(licensesOut, 'LICENSE.three.txt')],
];

for (const [src, dst] of licenseCopies) {
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
  }
}

// Write a friendly UTF-8 BOM README for friends & public release users
const readmeText = [
  '糯米小狗 3D 桌面文件转换器（离线便携版）',
  '========================================',
  '',
  '【如何使用】',
  '1. 直接双击本文件夹里的「糯米小狗转换器.exe」即可启动（完全离线，无需安装）。',
  '2. 把任意图片、PDF、文档、音频或视频文件直接拖到小狗身上松手，点击气泡里的目标格式即可离线转换。',
  '   转换后的文件会自动保存在原文件同一文件夹内（若同名会自动追加 _1、_2，不会覆盖原文件）。',
  '',
  '【和小狗玩耍】',
  '• 单击头顶 / 耳朵：摸摸头蹭蹭（连点 3 次还有爱心连击彩蛋；鼠标在头上轻轻来回滑也能触发）',
  '• 单击肚皮 / 小爪：Q 弹挠痒痒 / 握手捏肉垫',
  '• 单击尾巴 或 双击小狗：360° 开心转圈圈特技',
  '• 待机时小狗会时不时自己站起来双腿小跑兜圈圈',
  '',
  '【常用操作】',
  '• 移动位置：左键按住小狗身体拖动',
  '• 调整大小：悬停小狗时按住 Ctrl + 滚轮，或右键选择「小狗大小」',
  '• 右键菜单：可开关「待机自动走动」「窗口置顶」「开机自动启动」，或一键「创建桌面快捷方式」',
  '',
  '【开源声明】',
  '• 本项目基于 MIT 协议免费开源，离线转换引擎基于开源项目 Filee（MIT License，KnifeLemon/Filee），',
  '  桌面与 3D 渲染基于 Electron 与 Three.js。完整开源许可证与第三方声明见 licenses\\ 目录。',
  '',
  '※ 注意：请保持本文件夹内的 resources 及周边文件完整，不要单独把 exe 拖出去运行；',
  '  如需放到桌面，右键小狗点击「创建桌面快捷方式」即可！',
  '',
].join('\r\n');

fs.writeFileSync(path.join(OUT_DIR, '使用说明.txt'), '\uFEFF' + readmeText, 'utf8');

process.stdout.write(
  `      Copied ${copiedEngineFiles} core engine files (${(copiedEngineBytes / 1048576).toFixed(1)} MB) + engines/ subfolder.\n`,
);
process.stdout.write(`Portable build assembled at: ${OUT_DIR}\n`);
