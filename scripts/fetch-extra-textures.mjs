import fs from 'node:fs/promises'; import path from 'node:path'; import sharp from 'sharp';
const ids = process.argv.slice(2);
const OUT='public/assets'; const man = JSON.parse(await fs.readFile(OUT+'/ASSETS.json','utf8'));
const j = async (u) => (await fetch(u)).json();
for (const id of ids) {
  const [files, info] = await Promise.all([j('https://api.polyhaven.com/files/'+id), j('https://api.polyhaven.com/info/'+id)]);
  const dir = path.join(OUT,'textures',id); await fs.mkdir(dir,{recursive:true}); const maps=[];
  for (const [key, short] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm']]) {
    const f = files[key]?.['1k']?.jpg; if(!f) continue;
    const buf = Buffer.from(await (await fetch(f.url)).arrayBuffer());
    await sharp(buf).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).webp({quality: short==='nor'?90:84}).toFile(path.join(dir,short+'.webp')); maps.push(short);
  }
  man.textures = man.textures.filter(t=>t.id!==id);
  man.textures.push({id, name:info.name, authors:Object.keys(info.authors), license:'CC0', url:'https://polyhaven.com/a/'+id, maps, path:'assets/textures/'+id+'/'});
  console.log(id, maps.join(','));
}
man.textures.sort((a,b)=>a.id.localeCompare(b.id));
await fs.writeFile(OUT+'/ASSETS.json', JSON.stringify(man,null,2));
