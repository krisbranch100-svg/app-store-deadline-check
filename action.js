// Runs the same rules engine as the website over a checked-out project. Reads files only.
const fs = require('node:fs'), path = require('node:path');
const { check, openBuild } = new Function(fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8') + ';return{check,openBuild}')();

const input = (name, fallback = '') => (process.env[`INPUT_${name.toUpperCase()}`] || '').trim() || fallback;
const say = (kind, title, text) => {
  const esc = s => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.log(`::${kind} title=${esc(title).replace(/:/g, '%3A').replace(/,/g, '%2C')}::${esc(text)}`);
};
const html = s => String(s).replace(/[&<>"'|`\\*_[\]]/g, c => `&#${c.charCodeAt()};`).replace(/\s+/g, ' ');
const append = (file, text) => file && fs.appendFileSync(file, text);
const list = dir => { try { return fs.readdirSync(dir); } catch { return []; } };

function projectFiles(root) {
  const names = ['package.json', 'app.json', 'eas.json'];
  for (const dir of ['', 'android/', 'app/', 'android/app/'])
    names.push(...['build.gradle', 'build.gradle.kts', 'gradle.properties'].map(f => dir + f));
  names.push('gradle/libs.versions.toml', 'android/gradle/libs.versions.toml', 'ios/Podfile', 'Podfile');
  for (const dir of ['', 'ios/']) for (const d of list(path.join(root, dir))) {
    if (d.endsWith('.xcodeproj')) names.push(`${dir}${d}/project.pbxproj`);
    else if (d === 'PrivacyInfo.xcprivacy') names.push(dir + d);
    else if (d !== 'Pods' && d !== 'node_modules') names.push(`${dir}${d}/PrivacyInfo.xcprivacy`);
  }
  return [...new Set(names)].filter(n => fs.statSync(path.join(root, n), { throwIfNoEntry: false })?.isFile())
    .map(name => ({ name, text: fs.readFileSync(path.join(root, name), 'utf8') }));
}

async function main() {
  const failOn = input('fail-on', 'in-force');
  if (!['in-force', 'upcoming', 'never'].includes(failOn)) throw Error(`fail-on must be in-force, upcoming or never, not "${failOn}".`);
  const root = path.resolve(input('path', '.')), files = projectFiles(root);
  for (const b of input('build').split('\n').map(s => s.trim()).filter(Boolean)) {
    if (!fs.existsSync(b)) throw Error(`Build file not found: ${b}`);
    try { files.push({ name: path.basename(b), build: await openBuild(await fs.openAsBlob(b)) }); }
    catch (e) { throw Error(`Could not read ${b}: ${e.message}`); }
  }
  const { items, facts } = check(files);
  if (!items.length) throw Error(`No app was found in ${root}. Set "path" to the folder that holds package.json or build.gradle.`);
  for (const f of facts.bad) say('warning', 'File skipped', `${f} is not valid JSON, so it was not checked.`);

  const today = new Date().toISOString().slice(0, 10), bad = items.filter(i => i.state === 'bad');
  const now = bad.filter(i => i.date <= today), later = bad.filter(i => i.date > today);
  const fails = failOn === 'never' ? [] : failOn === 'upcoming' ? bad : now;
  for (const i of bad) say(fails.includes(i) ? 'error' : 'warning', `${i.title} (${i.store}, ${i.date})`, `${i.why} ${i.fix} ${i.src[1]}`);

  const groups = [['Blocking updates now', now], ['Will block updates later', later], ['Check these yourself', items.filter(i => i.state === 'ask')], ['Passed', items.filter(i => i.state === 'ok')]];
  let md = `## App store deadline check\n\n${now.length} blocking now, ${later.length} upcoming.\n`;
  for (const [head, rows] of groups) if (rows.length) {
    console.log(`\n${head}`);
    md += `\n### ${head}\n\n| Rule | Store | Date | Result |\n| --- | --- | --- | --- |\n`;
    for (const i of rows) {
      console.log(`  ${i.date}  ${i.title}. ${i.why} ${i.fix}`.trimEnd().replace(/[\r\n]+/g, ' '));
      md += `| [${html(i.title)}](${i.src[1]}) | ${i.store} | ${i.date} | ${html(`${i.why} ${i.fix}`.trim())} |\n`;
    }
  }
  append(process.env.GITHUB_STEP_SUMMARY, md);
  append(process.env.GITHUB_OUTPUT, `blocked=${now.length}\nupcoming=${later.length}\n`);
  if (fails.length) process.exitCode = 1;
}
main().catch(e => { say('error', 'App store deadline check', e.message); process.exitCode = 1; });
