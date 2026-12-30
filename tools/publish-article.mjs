// Run from the repository root. Only create a new article; never overwrite an existing URL.
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const input=JSON.parse(process.env.POST);
function check(ok,message){if(!ok)throw Error(message)}
const {title,summary,body,role,related}=input;
const audiences={all:'All hiring teams',recruiter:'Recruiters',interviewer:'Hiring managers',talent:'Talent leaders',leader:'Business leaders'};
for(const value of [title,summary,body,role,related])check(typeof value==='string'&&value.trim(),'Missing post fields');
check(Object.hasOwn(audiences,role)&&title.length<=160&&summary.length<=300,'Invalid audience or text length');
const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const path='/insights/'+slug+'/', url='https://www.olevy.ai'+path;
check(slug&&!existsSync('.'+path),'Choose a unique title');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const replace=(s,pattern,value)=>{
 const out=s.replace(pattern,()=>value);
 check(out!==s,'Template or metadata mismatch: '+pattern);
 return out;
};
const index='insights/index.html', editor='tools/new-post.html';
const blog=read(index), tool=read(editor);
check(/^\/insights\/[a-z0-9-]+\/$/.test(related)&&existsSync('.'+related+'index.html'),'Missing related post');
const next=blog.match(new RegExp('<h3><a href="'+related+'">([^<]+)</a></h3>'));
check(next,'Select a published article');
const now=new Date();
const date=now.toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
const display=now.toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'});
const minutes=Math.max(1,Math.round(body.trim().split(/\s+/).length/240));
const meta='<div class="read-meta">'+minutes+' min read · <time datetime="'+date+'">'+display+'</time></div>';
const html=body.trim().split(/\r?\n\s*\n/).map(s=>s.startsWith('## ')?'<h2>'+escape(s.slice(3))+'</h2>':'<p>'+escape(s)+'</p>').join('\n');
const article='<article class="wrap reading"><small>OLEVY INSIGHTS / '+audiences[role]+'</small><h1>'+escape(title)+'</h1>'+meta+html+'</article>';
let page=read('insights/hiring-data-and-hiring-decisions/index.html');
page=replace(page,/<article class="wrap reading">[\s\S]*?<\/article>/,article);
page=replace(page,/<aside class="read-next wrap"[\s\S]*?<\/aside>/,'<aside class="read-next wrap" aria-label="Next article"><small>Read next</small><h2><a data-next-read href="'+related+'">'+next[1]+'</a></h2><a href="/insights/">All articles</a></aside>');
// Do not inherit the previous article's specific sharing artwork.
const shareImage='https://www.olevy.ai/assets/olevy-insights-social.png';
const shareAlt='Olevy Insights: Understand what makes a good hire. Improve what makes the next one better.';
const schema=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
Object.assign(schema,{datePublished:date,dateModified:date,url,name:title,headline:title,description:summary,mainEntityOfPage:url,timeRequired:'PT'+minutes+'M',image:shareImage});
page=replace(page,/<script type="application\/ld\+json">.*?<\/script>/,'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>');
page=page.replace(/<title>.*?<\/title>/,()=>'<title>'+escape(title)+' | Olevy</title>')
 .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,(_,p)=>p+escape(summary))
 .replace(/(<meta property="og:title" content=")[^"]*/,(_,p)=>p+escape(title)+' | Olevy')
 .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g,(_,p)=>p+url)
 .replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*/g,(_,p)=>p+shareImage)
 .replace(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*/g,(_,p)=>p+escape(shareAlt));
check(page.includes('rel="canonical" href="'+url+'"')&&page.includes('<form data-olevy-newsletter '),'Check template');
const card='<article data-roles="'+role+'"><small>'+audiences[role]+'</small>'+meta+'<h3><a href="'+path+'">'+escape(title)+'</a></h3><p>'+escape(summary)+'</p><span aria-hidden="true">Read article</span></article>\n';
const grid='<div class="blog-grid">';
const updated=replace(blog,grid,grid+card);
const sitemap=replace(read('sitemap.xml'),'</urlset>','  <url><loc>'+url+'</loc></url>\n</urlset>');
const edit=replace(tool,'<select id="related">','<select id="related"><option value="'+path+'">'+escape(title)+'</option>');
mkdirSync('.'+path);
writeFileSync('.'+path+'index.html',page,{flag:'wx'});
writeFileSync(index,updated);
writeFileSync(editor,edit);
writeFileSync('sitemap.xml',sitemap);
console.log(url);
