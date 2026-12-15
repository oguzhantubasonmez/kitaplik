import sharp from 'sharp';
for (const id of ['leather_red_02','leather_red_03','fabric_pattern_05','fabric_pattern_07']) {
  const f = await (await fetch('https://api.polyhaven.com/files/'+id)).json();
  const k = Object.keys(f).filter((x)=>/^(coll|col_)/i.test(x)).sort()[0]; const e = f[k]['1k'].jpg; const url = e.url; console.log(id, k, url);
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  await sharp(buf).resize(1024,1024,{fit:'inside'}).webp({quality:84}).toFile('public/assets/textures/'+id+'/diff.webp');
}
