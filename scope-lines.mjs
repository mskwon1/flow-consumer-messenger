// bot 이 아닌 트레인 PR 의 @mskwon1/* 줄 규칙. PR 의 merge-base 시점 package.json 과 head 를 비교한다(세 점 diff).
// base tip 과 비교하지 않는다. bot 이 그 뒤 트레인을 올려도 작업자 PR 이 거짓으로 실패하지 않게 하려는 것이다.
// 허용: (a) 그대로 (b) 정식 → 0.0.0-<base 트레인>-<sha7> 채택 (c) 정확한 정식 번호로 바꾸기
// 사용: node scope-lines.mjs <base ref> <merge-base package.json> <head package.json>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isFormal, isTrainPre, trainSlug } from './guard.mjs';

const SCOPE = '@mskwon1/';

/** 한 줄의 판정. ok 가 false 면 message 를 작업자에게 보여 준다. 없는 줄은 undefined 다. */
export function judge(name, from, to, slug, ref = slug) {
  if (from === to) return { ok: true, kind: 'a' };
  if (to !== undefined && isFormal(to)) {
    const warn = from !== undefined && !isFormal(from)
      ? `정식으로 되돌림: 이 트레인에서 ${name} 를 뺍니다 (${from} → ${to})`
      : `정식 번호 변경: ${name} ${from ?? '(없음)'} → ${to}`;
    return { ok: true, kind: 'c', warn };
  }
  if ((from === undefined || isFormal(from)) && to !== undefined && isTrainPre(to, slug)) return { ok: true, kind: 'b' };
  const message = from !== undefined && isTrainPre(from, slug)
    ? `${name}: ${from} → ${to ?? '(삭제)'}. 트레인 prerelease 줄은 bot 만 바꿉니다. 트레인 브랜치(${ref})를 merge 하고 @mskwon1 줄과 lockfile 은 트레인 쪽을 택하세요. 이 트레인에서 빼려면 정확한 정식 번호를 적으세요.`
    : `${name}: ${from ?? '(없음)'} → ${to ?? '(삭제)'}. 바꿀 수 있는 값은 정확한 정식 번호, 또는 정식에서 처음 채택하는 0.0.0-${slug}-<sha7>(publish 알림에 나온 값)뿐입니다.`;
  return { ok: false, kind: 'x', message };
}

export function scopeDeps(json) {
  return Object.fromEntries(Object.entries(json.dependencies ?? {}).filter(([n]) => n.startsWith(SCOPE)));
}

/** bot PR 은 이 검사를 건너뛴다. 같은 레포의 bot/bump-* 브랜치이거나, BOT_LOGIN 이 정해져 있고 작성자가 그 계정일 때다. */
export function isBotPr({ headRef = '', headRepo = '', repo = '', author = '', botLogin = '' }) {
  return (headRef.startsWith('bot/bump-') && headRepo === repo) || (botLogin !== '' && author === botLogin);
}

export function run(ref, mbJson, headJson) {
  const slug = trainSlug(ref);
  if (!slug) return { results: [], skipped: `트레인 브랜치가 아님: ${ref}` };
  const from = scopeDeps(mbJson);
  const to = scopeDeps(headJson);
  const names = [...new Set([...Object.keys(from), ...Object.keys(to)])].sort();
  return { results: names.map((n) => ({ name: n, from: from[n], to: to[n], ...judge(n, from[n], to[n], slug, ref) })) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [ref, mbFile, headFile] = process.argv.slice(2);
  const env = process.env;
  const out = [];
  if (isBotPr({ headRef: env.HEAD_REF, headRepo: env.HEAD_REPO, repo: env.GITHUB_REPOSITORY, author: env.AUTHOR, botLogin: env.BOT_LOGIN })) {
    out.push(`bot PR 이라 줄 규칙을 건너뜀 (${env.HEAD_REF})`);
  } else {
    const r = run(ref, JSON.parse(fs.readFileSync(mbFile, 'utf8')), JSON.parse(fs.readFileSync(headFile, 'utf8')));
    if (r.skipped) out.push(r.skipped);
    for (const x of r.results) {
      if (!x.ok) out.push(`실패: ${x.message}`);
      else if (x.warn) out.push(`경고: ${x.warn}`);
      else if (x.kind === 'b') out.push(`채택: ${x.name} ${x.from ?? '(없음)'} → ${x.to}`);
    }
    if (!r.skipped && r.results.every((x) => x.kind === 'a')) out.push('@mskwon1 줄 변경 없음');
    process.exitCode = r.results?.some((x) => !x.ok) ? 1 : 0;
  }
  for (const l of out) console.log(l);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### @mskwon1 줄 규칙 (merge-base 대비)\n\n${out.map((l) => `- ${l}`).join('\n')}\n\n`);
}
