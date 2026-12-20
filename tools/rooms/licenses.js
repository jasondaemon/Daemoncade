import fs from 'node:fs';
const packages = new Set(Object.keys(JSON.parse(fs.readFileSync('modules.json')).inputs)
  .map(path=>path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)?.[1]).filter(Boolean));
const notices = [...packages].map(dir=>{
  const {name,version,license}=JSON.parse(fs.readFileSync(dir+'/package.json'));
  const file=fs.readdirSync(dir).find(f=>/^licen[cs]e(\.\w+)?$/i.test(f));
  return name+' '+version+' ('+license+')\n'+(file?fs.readFileSync(dir+'/'+file,'utf8'):fs.readFileSync('MIT.txt','utf8'));
});
fs.writeFileSync('../../arcade/rooms/NOTICE.txt',notices.join('\n\n'));
fs.unlinkSync('modules.json');
