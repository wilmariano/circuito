// Este comando prepara a pasta de publicação. O envio ao GitHub é separado.
const fs=require('node:fs'),path=require('node:path');
const {minify}=require('terser');
const read=file=>fs.readFileSync(path.join('dist',file),'utf8');
(async()=>{
  const html=read('index.html');
  const scripts=[...html.matchAll(/<script defer src="\.\/([\w.-]+\.js)(?:\?[^"]*)?"><\/script>/g)];
  if (!scripts.length || scripts.at(-1)[1]!=='app.js')throw new Error('Confira a ordem dos scripts.');
  const files=scripts.map(m=>m[1]);
  const source=files.map(file=>read(file)).join('\n;\n');
  const {code}=await minify(source,{compress:true,mangle:{toplevel:true},sourceMap:false,format:{comments:/^!/}});
  if (!code)throw new Error('Falha ao gerar a aplicação.');
  new Function(code);
  fs.mkdirSync('docs',{recursive:true});
  for(const file of ['style.css','logo.svg','vendor'])fs.cpSync('dist/'+file,'docs/'+file,{recursive:true});
  let page=html;
  for(const [i,m] of scripts.entries())page=page.replace(m[0],i?'':'<script defer src="./circuito.min.js"></script>');
  fs.writeFileSync('docs/index.html',page);
  fs.writeFileSync('docs/circuito.min.js',code+'\n');
  fs.writeFileSync('docs/.nojekyll','');
  fs.writeFileSync('docs/CNAME','circuito.oficinaiot.com.br\n');
  console.log('CircuITO pronto em docs. '+files.length+' scripts em um arquivo.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
