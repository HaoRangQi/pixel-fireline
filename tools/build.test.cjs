const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
test('offline build carries the project license and both original MIT notices',()=>{
 const text=execFileSync('python3',['-c','import sys;sys.path.insert(0,"tools");import build;html=build.render_html();print(html.split(\'<script type="text/plain" id="license-notices">\',1)[1].split("</script>",1)[0])'],{cwd:ROOT,encoding:'utf8'});
 assert.match(text,/PolyForm Noncommercial License 1\.0\.0/);
 assert.match(text,/Copyright \(c\) 2026 kevintngo/);
 assert.match(text,/three\.js authors/);
 assert.doesNotMatch(text,/<\/script/i);
});
