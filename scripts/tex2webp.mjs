import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const root='public/assets/textures'; let before=0, after=0;
for (const id of fs.readdirSync(root)) for (const f of fs.readdirSync(path.join(root,id))) {
  if(!f.endsWith('.jpg')) continue; const p=path.join(root,id,f); before+=fs.statSync(p).size;
  const q = f.startsWith('nor')?90:84; const out=p.replace('.jpg','.webp');
  await sharp(p).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).webp({quality:q}).toFile(out);
  after+=fs.statSync(out).size; fs.mkdirSync('_raw/textures/'+id,{recursive:true}); fs.renameSync(p,'_raw/textures/'+id+'/'+f);
}
console.log(before/1e6, after/1e6);
