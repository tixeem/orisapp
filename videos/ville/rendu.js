// node rendu.js a b sortie.mp4   |   node rendu.js --stills t1,t2,... dossier
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
(async()=>{const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>{console.error(e);process.exit(1)});
 await p.goto('file://'+path.join(__dirname,'scene.html'));await p.evaluate(j=>{TL=j},JSON.parse(fs.readFileSync(path.join(__dirname,'timeline.json'))));
 const img=async(t,q)=>Buffer.from((await p.evaluate(([t,q])=>{render(t);return cv.toDataURL('image/jpeg',q)},[t,q])).split(',')[1],'base64');
 const[,,a,c,o]=process.argv;
 if(a=='--stills'){for(const t of c.split(','))fs.writeFileSync(`${o}/s_${(+t).toFixed(2).padStart(5,'0')}.jpg`,await img(+t,.8))}
 else{const f=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset','fast','-crf','19','-threads','2','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',o],{stdio:['pipe','inherit','inherit']});
  for(let i=+a;i<+c;i++)if(!f.stdin.write(await img(i/60,.95)))await new Promise(r=>f.stdin.once('drain',r));
  f.stdin.end();await new Promise(r=>f.on('close',r))}
 await b.close()})();
