// 설치 전 검사: 트레인 빌드에 PR snapshot, main 빌드에 prerelease·dist-tag 가 있으면 실패한다.
import fs from 'node:fs';
const ref = process.argv[2];
const deps = Object.entries(JSON.parse(fs.readFileSync('package.json', 'utf8')).dependencies ?? {})
  .filter(([n]) => n.startsWith('@mskwon1/'));
const isTrain = /^(bus|taxi|amb)\//.test(ref);
const bad = deps.filter(([, s]) =>
  ref === 'main' ? !/^\d+\.\d+\.\d+$/.test(s) : isTrain ? s.startsWith('0.0.0-pr') : false);
for (const [n, s] of bad) console.log(`거부: ${n} ${s} (${ref})`);
if (bad.length) process.exit(1);
console.log('guard 통과');
