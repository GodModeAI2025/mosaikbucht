// Intentionally no bundler or network. A deterministic, portable document.
import {readFileSync, writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const text=file=>read(file).toString('utf8').trim();
const join=xs=>xs.map(name=>text('src/'+name+'.js')).join('\n\n');
const snippets={
  favicon:read('assets/zeichen.svg').toString('base64'),
  bay:text('assets/bucht.svg'), icons:text('assets/zeichenliste.svg'),
  css:text('src/style.css').replace('%%font%%',read('vendor/fraunces-latin.woff2').toString('base64')),
  credits:text('THIRD_PARTY.txt'), relay:gzipSync(read('docs/RELAY-NOTICES.txt'),{level:9}).toString('base64'),
  vendor:text('vendor/transport.js'), rules:join(['rules']), advisor:join(['advisor']),
  game:join(['wire','table','shelf','session','effects','app','landing','board','controls','info','main'])
    .replace('%%github%%',()=>text('assets/github.svg'))
};
const html=text('src/index.in.html').replace(/%%([a-z]+)%%/g,(_match,k)=>{
  if(!snippets[k]||/<\/script\b/i.test(snippets[k]))throw Error('Fehlender oder ungültiger Abschnitt '+k);
  return snippets[k];
})+'\n';
const target=new URL('../index.html',import.meta.url);
if(process.argv.includes('--check')){
  if(readFileSync(target,'utf8')!==html)throw Error('Bitte index.html erneut erstellen.');
} else writeFileSync(target,html);
