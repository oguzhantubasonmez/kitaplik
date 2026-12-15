import sharp from 'sharp'; import fs from 'node:fs';
const svg = fs.readFileSync('public/icons/icon.svg');
await sharp(svg).resize(192,192).png().toFile('public/icons/icon-192.png');
await sharp(svg).resize(512,512).png().toFile('public/icons/icon-512.png');
// maskable: içerik güvenli alanda (%80) kalacak şekilde küçült
const inner = await sharp(svg).resize(400,400).png().toBuffer();
await sharp({create:{width:512,height:512,channels:4,background:'#140d08'}}).composite([{input:inner,left:56,top:56}]).png().toFile('public/icons/icon-maskable-512.png');
