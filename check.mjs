// 빌드 역할: requirements/*.json 이 요구하는 frontend 값이 설치된 패키지에 있는지 본다.
import fs from 'node:fs';
const mods = {
  'api-client': await import('@mskwon1/flow-api-client'),
  'repository-store': await import('@mskwon1/flow-repository-store'),
};
for (const p of Object.keys(mods)) {
  const v = JSON.parse(fs.readFileSync(`node_modules/@mskwon1/flow-${p}/package.json`, 'utf8')).version;
  console.log(`설치됨 @mskwon1/flow-${p}@${v}`);
}
let failed = 0;
for (const f of fs.readdirSync('requirements')) {
  for (const r of JSON.parse(fs.readFileSync(`requirements/${f}`, 'utf8'))) {
    const val = r.path.split('.').reduce((o, k) => o?.[k], mods[r.pkg]);
    if (val === undefined) {
      failed++;
      console.log(`없음: ${r.pkg} ${r.path} (${f})`);
    }
  }
}
if (failed) process.exit(1);
console.log('check 통과');
