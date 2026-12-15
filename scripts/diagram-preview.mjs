// Run from the repository root after npm ci. Only this isolated preview needs Mermaid.
// MERMAID_DIST=/path/to/mermaid/dist/mermaid.min.js node scripts/diagram-preview.mjs preview.html
import {build} from 'esbuild';
import {existsSync} from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const engine=process.env.MERMAID_DIST||fileURLToPath(new URL('../node_modules/mermaid/dist/mermaid.min.js',import.meta.url));
if(!existsSync(engine))throw Error('Set MERMAID_DIST to the full path of mermaid.min.js or run npm install');
const license=await readFile(join(dirname(engine),'../LICENSE'),'utf8');
const meta=JSON.parse(await readFile(join(dirname(engine),'../package.json'),'utf8'));
if(meta.name!=='mermaid'||meta.version!=='12.4.1')throw Error('This preview targets mermaid@12.4.1');
const js=await readFile(engine,'utf8');
const optionalCssPath=fileURLToPath(new URL('../mermaid.css',import.meta.url));
const optionalCss=existsSync(optionalCssPath)?await readFile(optionalCssPath,'utf8'):'';
const {outputFiles}=await build({absWorkingDir:fileURLToPath(new URL('../demo/diagrams/',import.meta.url)),entryPoints:['main.tsx'],bundle:true,platform:'browser',format:'iife',jsx:'automatic',target:'es2022',outdir:'dist',write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const get=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text;
const inline=script=>script.replace(/<\/script/gi,'<\\/script');
const styles=`${optionalCss?optionalCss+'\n':''}${get('.css')}`;
await writeFile(process.argv[2]||'diagrams.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>simple-intelligent-ui · Mermaid 图示</title><style>${styles}</style></head><body><div id="root"></div><!-- Mermaid ${meta.version}\n${license} -->\n<script id="siu-mermaid-bundle">${inline(js)}</script>\n<script>${inline(get('.js'))}</script></body></html>`);
