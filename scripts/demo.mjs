import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, basename } from 'node:path';

const base = new URL('../',import.meta.url);
const read = path => readFile(new URL(path,base),'utf8');
const modules = new Map([
  ['lib/domain.mjs','domainModule'],
  ['lib/demo.mjs','demoSeedModule'],
  ['lib/demo-storage.mjs','demoStorageModule'],
  ['components/icons.mjs','iconsModule'],
  ['components/views.mjs','viewsModule'],
  ['app/app.mjs',null]
]);
const names = new Map([...modules].map(([path,name])=>[basename(path),name]));

async function packageModule(path,name) {
  const raw = await read(path);
  const imports = raw.replace(/^import (.+) from ['"]([^'"]+)['"];$/gm,(_,binding,dependency) => {
    const target=names.get(basename(dependency));
    if(!target) throw new Error('Módulo ausente no HTML: '+dependency);
    return `const ${binding.replace(/^\* as /,'')} = ${target};`;
  }).replace("(await import('../lib/demo-storage.mjs')).createDemoStore()", 'demoStorageModule.createDemoStore()');
  const exports = [];
  const source=imports.replace(/^export (const|function) (\w+)/gm,(_,kind,exported) => {
    exports.push(exported);
    return kind+' '+exported;
  });
  if(/^\s*(?:import|export)\b/m.test(source)) throw new Error('Sintaxe de módulo sem suporte no empacotador: '+path);
  return name ? `const ${name} = (()=>{\n${source}\nreturn { ${exports.join(', ')} };\n})();` : source;
}

export async function buildDemo() {
  const [index,styles,photo,...bundled] = await Promise.all([
    read('app/index.html'),read('app/styles.css'),readFile(new URL('public/rio.webp',base)),
    ...[...modules].map(([path,name])=>packageModule(path,name))
  ]);
  const css=styles.replaceAll('/rio.webp','data:image/webp;base64,'+photo.toString('base64'));
  const javascript=`(async()=>{\n'use strict';\n${bundled.join('\n')}\n})();`;
  const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";
  return index
    .replace('<link rel="stylesheet" href="/styles.css">',()=>`<meta name="mileradar-edition" content="demo"><meta http-equiv="Content-Security-Policy" content="${policy}"><style>${css}</style>`)
    .replace('<script type="module" src="/app/app.mjs"></script>','')
    .replace('</body>',()=>`  <script id="demo-script">\n${javascript.replace(/<\/script/gi,'<\\/script')}\n</script>\n</body>`);
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const out=resolve(process.argv[2] || 'dist/mileradar-demo.html');
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,await buildDemo());
  console.log(out);
}
