// 설치 전 검사. 트레인 base 는 정확한 정식과 같은 트레인 prerelease 만, main base 는 정확한 정식만 허용한다.
// 사용: node guard.mjs <base ref> [package.json 경로]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/** frontend scripts/ci/lib.mjs 의 trainSlug 와 같아야 한다. bus/2026.12.09 → bus-20261209 */
export function trainSlug(branch) {
  const m = branch.match(/^(bus|taxi|amb|late-taxi)\/(\d{4})\.(\d{2})\.(\d{2})(?:-(.+))?$/);
  if (!m) return null;
  const suffix = m[5] ? `-${m[5].replace(/[^a-zA-Z0-9-]/g, '-')}` : '';
  return `${m[1]}-${m[2]}${m[3]}${m[4]}${suffix}`;
}

export const isFormal = (s) => /^\d+\.\d+\.\d+$/.test(s);
/** prerelease 는 frontend 가 0.0.0-<트레인>-<sha7> 로만 낸다. 접두어만 보면 bus-20261209 가 bus-20261209-x 를 받아 버린다. */
export const isTrainPre = (s, slug) => new RegExp(`^0\\.0\\.0-${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-[0-9a-f]{7}$`).test(s);

/** 허용하지 않는 줄과 이유. 트레인·main 이 아닌 ref 는 검사하지 않는다. */
export function rejects(ref, deps) {
  const slug = trainSlug(ref);
  if (ref !== 'main' && !slug) return [];
  return deps
    .filter(([, s]) => !(isFormal(s) || (slug && isTrainPre(s, slug))))
    .map(([n, s]) => [n, s, slug ? `${ref} 에는 정확한 정식 번호나 0.0.0-${slug}-<sha7> 만 적는다` : 'main 에는 정확한 정식 번호만 적는다']);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ref = process.argv[2];
  const file = process.argv[3] ?? 'package.json';
  const deps = Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).dependencies ?? {}).filter(([n]) => n.startsWith('@mskwon1/'));
  const bad = rejects(ref, deps);
  for (const [n, s, why] of bad) console.log(`거부: ${n} ${s} (${why})`);
  if (bad.length) process.exit(1);
  console.log(`guard 통과 (${ref})`);
}
