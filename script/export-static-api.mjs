import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const backendDist = path.join(rootDir, 'backend', 'dist', 'content');
const outDir = path.join(rootDir, 'frontend', 'public', 'static-api');

async function writeJsonEnvelope(relativePath, data) {
  const fullPath = path.join(outDir, relativePath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, JSON.stringify({ success: true, data }), 'utf8');
}

async function main() {
  const catalogUrl = pathToFileURL(path.join(backendDist, 'catalog.js')).href;
  const examUrl = pathToFileURL(path.join(backendDist, 'exam', 'index.js')).href;

  const { dashboard, experimentCatalog, moduleSnapshots } = await import(catalogUrl);
  const { examBank, examSummary } = await import(examUrl);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  await writeJsonEnvelope('dashboard.json', dashboard);
  await writeJsonEnvelope('experiments.json', experimentCatalog);
  await writeJsonEnvelope('exam/summary.json', examSummary);
  await writeJsonEnvelope('exam/index.json', examBank);

  const moduleKeys = Object.keys(moduleSnapshots);
  for (const key of moduleKeys) {
    await writeJsonEnvelope(path.join('modules', `${key}.json`), moduleSnapshots[key]);
  }

  console.log(
    `[export-static-api] Exported dashboard, experiments, exam (${examSummary.totalQuestions} questions), and ${moduleKeys.length} modules to ${path.relative(rootDir, outDir)}`
  );
}

main().catch((error) => {
  console.error('[export-static-api] Failed:', error);
  process.exit(1);
});
