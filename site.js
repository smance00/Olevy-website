const roles={"Account Executive": ["Expand enterprise revenue", "Enterprise discovery", "Pipeline ownership", "Forecasting discipline", "Complex negotiations", "Executive stakeholder management"], "Software Engineer": ["Improve platform reliability and scalability", "System design", "Code quality", "Technical problem-solving", "Cross-functional collaboration", "Operational reliability"], "Customer Success Manager": ["Strengthen customer retention and expansion", "Customer relationships", "Adoption strategy", "Risk identification", "Commercial awareness", "Stakeholder communication"]};const titles={"": "Home", "how-it-works": "How it works", "who-its-for": "Who it\u2019s for", "about": "We\u2019re Olevy", "insights": "Insights", "newsletter": "The Olevy Brief", "events": "Events", "research/hiring-alignment-study": "Hiring Alignment Study", "design-partners": "Design partners", "contact": "Contact us", "faq": "FAQs", "privacy": "Privacy Policy", "terms": "Terms of Service"};let tab='Overview',extra=false;function filterItems(el,id){document.querySelectorAll('#'+id+' [data-item]').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(el.value.toLowerCase()))}function dashboard(){let el=document.getElementById('dash');if(!el)return;let r=roles[document.getElementById('role').value],c=r.slice(1);let list=c.map((x,i)=>'<p>'+x+' — '+(i<3||(i===3&&extra)?'Documented':'Open')+'</p>').join('');el.innerHTML='<h3>'+r[0]+'</h3>'+ (tab==='Define'?c.map(x=>'<p>'+x+'</p>').join(''):tab==='Learn'?'<p>Product vision: review performance milestones, gather feedback and revisit evaluation criteria.</p>':tab==='Decide'||tab==='Decision log'?'<p>Review unresolved criteria: '+c.filter((x,i)=>i===4||(i===3&&!extra)).join(', ')+'. Hiring decision pending human review.</p>':'<div class="metrics"><div><strong>5</strong>Criteria</div><div><strong>'+(extra?4:3)+'</strong>Documented</div><div><strong>'+(extra?1:2)+'</strong>Open</div></div>'+list+'<label class="choice"><input type="checkbox" '+(extra?'checked':'')+' onchange="extra=this.checked;dashboard()">Simulate additional evidence</label>')}dashboard();
let faqCat='All questions';function setFaq(b){faqCat=b.textContent;document.querySelectorAll('.faqfilters button').forEach(x=>x.setAttribute('aria-pressed',x===b));filterFaq()}function filterFaq(){let q=document.getElementById('faq-search').value.toLowerCase();document.querySelectorAll('#faq-list details').forEach(d=>d.hidden=!(d.textContent.toLowerCase().includes(q)&&(faqCat==='All questions'||d.dataset.category===faqCat)))}
document.addEventListener('change',e=>{if(e.target.name==='q13'&&document.querySelectorAll('input[name=q13]:checked').length>3)e.target.checked=false});

async function previewSubmit(e){
  e.preventDefault();
  const form=e.target,out=form.querySelector('output'),btn=form.querySelector('button:not([type=button])'),fields=[];
  form.querySelectorAll('input:not([name=olevy_url]),select,textarea').forEach(el=>{
    if((el.type==='checkbox'||el.type==='radio')&&!el.checked)return;
    const label=el.closest('label')||(el.id&&form.querySelector('label[for="'+el.id+'"]'));
    const question=el.closest('fieldset')?.querySelector('legend')?.textContent;
    fields.push([(question||label?.textContent||el.name||el.type).trim().slice(0,200),el.type==='checkbox'?(label?.textContent.trim()||'Yes'):el.type==='radio'?(label?.textContent.trim()||el.value):el.value]);
  });
  if(btn)btn.disabled=true;
  out.textContent='Sending…';
  try{
    const r=await fetch('/send.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:location.pathname,fields,trap:form.elements.olevy_url?.value||""})});
    const d=await r.json();
    if(!r.ok||!d.ok){out.textContent=d.message||'That didn’t send. Please try again later.';btn.disabled=false;return;}
    if (d.recorded === true) {
      const action = submissionEvents[location.pathname.replace(/index\.html$/, '')];
      if (action) measure(action);
    }
    form.reset();out.textContent=d.message||'Thank you. We received it.';
  }catch{out.textContent='That didn’t send. Please try again later.';}
  if(btn)btn.disabled=false;
}

// Only fixed event names and content labels. No answers, emails or confirmation URLs.
const submissionEvents = {
  '/design-partners/':'generate_lead',
  '/events/hiring-expectations/':'roundtable_registration',
  '/research/hiring-alignment-study/':'study_complete',
  '/contact/':'contact_request',
  ...Object.fromEntries(['/insights/they-interviewed-well/','/insights/best-people-analytics-tools-2027/','/insights/this-month-in-hiring-december-2026/','/newsletter/','/newsletter/inaugural-edition/','/events/','/insights/','/insights/the-most-expensive-hiring-mistakes/'].map(p=>[p,'newsletter_request']))
};
function measure(name, details = {}) {
  try {
    window.dataLayer = window.dataLayer || [];
    function tag(){ window.dataLayer.push(arguments); }
    tag('event',name,{...details,send_to:'G-GP9TZ4B1DM'});
  } catch (_) { /* Analytics must never affect form delivery. */ }
}
document.addEventListener('click', e=>{
  if (e.target.closest('a[href="https://calendly.com/talent-talentcp/30min"]')) measure('booking_click');
});
if (document.querySelector('meta[property="og:type"][content="article"]')) {
  let activeSeconds=0;
  const timer=setInterval(()=>{
    if(document.visibilityState==='visible') activeSeconds++;
    if(activeSeconds>=30 && window.scrollY+innerHeight>=document.documentElement.scrollHeight*0.5){
      clearInterval(timer);
      measure('article_engaged');
    }
  },1000);
}

document.addEventListener('click', e=>{
  const link=e.target.closest('.reading-paths a, .blog-grid a, .read-next a[data-next-read]');
  if(!link) return;
  const destination=new URL(link.href).pathname;
  if(!/^\/insights\/[a-z0-9-]+\/$/.test(destination))return;
  if(link.hasAttribute('data-next-read')) measure('next_article_click',{next_article:destination});
  else if(link.dataset.reader) measure('reader_path_click',{reader_type:link.dataset.reader,next_article:destination});
  else measure('article_card_click',{next_article:destination});
});
