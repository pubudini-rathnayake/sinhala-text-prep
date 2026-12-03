import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [template, css, core, app]=await Promise.all(['src/index.html','src/style.css','src/prep-core.js','src/app.js'].map(p=>readFile(resolve(root,p),'utf8')));
const replacements={'/* STP_STYLES */':css,'/* STP_CORE */':core.replace(/<\/script/gi,'<\\/script'),'/* STP_APP */':app.replace(/<\/script/gi,'<\\/script')};
let html=template;
for(const [marker,value] of Object.entries(replacements)) {
 if(html.split(marker).length!==2)throw new Error('Expected one template marker: '+marker);
 html=html.replace(marker,()=>value);
}
if(/\b(?:src|href)\s*=\s*["']https?:\/\//i.test(html))throw new Error('An external asset URL would break the offline build.');
await mkdir(resolve(root,'dist'),{recursive:true});
await writeFile(resolve(root,'dist/index.html'),html,'utf8');
await writeFile(resolve(root,'dist/sinhala-text-prep.html'),html,'utf8');
console.log('Built standalone offline HTML: '+Buffer.byteLength(html)+' bytes');
