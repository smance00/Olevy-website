const roles={"Account Executive": ["Expand enterprise revenue", "Enterprise discovery", "Pipeline ownership", "Forecasting discipline", "Complex negotiations", "Executive stakeholder management"], "Software Engineer": ["Improve platform reliability and scalability", "System design", "Code quality", "Technical problem-solving", "Cross-functional collaboration", "Operational reliability"], "Customer Success Manager": ["Strengthen customer retention and expansion", "Customer relationships", "Adoption strategy", "Risk identification", "Commercial awareness", "Stakeholder communication"]};const titles={"": "Home", "how-it-works": "How it works", "who-its-for": "Who it\u2019s for", "about": "We\u2019re Olevy", "insights": "Insights", "newsletter": "The Olevy Brief", "events": "Events", "research/hiring-alignment-study": "Hiring Alignment Study", "design-partners": "Design partners", "contact": "Contact us", "faq": "FAQs", "privacy": "Privacy Policy", "terms": "Terms of Service"};let tab='Overview',extra=false;function filterItems(el,id){document.querySelectorAll('#'+id+' [data-item]').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(el.value.toLowerCase()))}
const examples={
 'Software Engineer':['Sketched a queue for peak traffic.','Identified an error in a code review.','Traced a slow query to a missing index.','Explained how they coordinated a release with support.','A customer reports an outage. What do you check first, and how do you keep them informed?','How did you work with another team on a release?'],
 'Account Executive':['Mapped the buyer’s approval process.','Described how they built a prospect list.','Explained why a deal slipped.','Traded a pricing concession for a longer contract.','How did you win support from an executive who opposed a purchase?','Walk us through a negotiation where the buyer asked for a discount.'],
 'Customer Success Manager':['Set up regular sponsor check-ins.','Designed a customer onboarding plan.','Caught a decline in product use.','Linked a renewal proposal to the customer’s cost savings.','How did you explain an adoption problem to the customer’s leadership team?','How did you show a customer the value of renewing?']
};
function dashboard(){
 const el=document.getElementById('dash');
 if(!el)return;
 const role=document.getElementById('role').value;
 const [goal,...criteria]=roles[role], notes=examples[role], count=extra?4:3;
 const box=el.parentElement;
 box.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===tab));
 let content='';
 if(tab==='Overview'){
   content='<p><strong>'+count+' of 5</strong> skills covered in the notes</p><progress max="5" value="'+count+'" aria-label="Skills covered"></progress>'+
   criteria.map((skill,i)=>'<div class="skill"><span>'+skill+'</span><b>'+(i<count?'Covered':'Open')+'</b></div>').join('');
 }else if(tab==='Evidence'){
   content=criteria.slice(0,count).map((skill,i)=>'<p><strong>'+skill+'</strong><br>'+notes[i]+'</p>').join('');
 }else{
   content='<p>Ask the same follow-up questions across candidates. An open item means the notes lack evidence.</p>'+
    criteria.slice(count).map((skill,i)=>'<p><strong>'+skill+'</strong><br>'+(skill===criteria[4]?notes[4]:notes[5])+'</p>').join('');
 }
 el.innerHTML='<h3>'+goal+'</h3>'+content;
 let toggle=box.querySelector('.add-note');
 if(!toggle){
   toggle=document.createElement('label');toggle.className='add-note';
   toggle.innerHTML='<input type="checkbox"><span></span>';
   toggle.firstChild.onchange=e=>{extra=e.target.checked;dashboard()};
   el.after(toggle);
 }
 toggle.firstChild.checked=extra;
 toggle.lastChild.textContent='Include an extra note on '+criteria[3].toLowerCase();
}
dashboard();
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
      const page=location.pathname.replace(/index\.html$/, '');
      const action = /^\/insights\/[a-z0-9-]+\/$/.test(page)?'newsletter_request':submissionEvents[page];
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
  '/newsletter/':'newsletter_request','/newsletter/inaugural-edition/':'newsletter_request',
  '/events/':'newsletter_request','/insights/':'newsletter_request'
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

(()=>{
 const nav=document.querySelector('header.global nav'), menu=document.querySelector('.mobiletoggle');
 if(!nav)return;
 const groups=[...nav.querySelectorAll('details')];
 function close(){
   groups.forEach(g=>g.open=false);
   nav.classList.remove('open');
   menu?.setAttribute('aria-expanded','false');
 }
 nav.querySelectorAll('a').forEach(a=>{if(a.pathname===location.pathname&&!a.hash)a.setAttribute('aria-current','page')});
 document.addEventListener('click',e=>{
   if(menu?.contains(e.target)){if(!nav.classList.contains('open'))close();return}
   if(!nav.contains(e.target)||e.target.closest('a'))return close();
   groups.forEach(g=>{if(!g.contains(e.target))g.open=false});
 });
 document.addEventListener('keydown',e=>{
   if(e.key!=='Escape')return;
   const group=groups.find(g=>g.open);
   if(group){group.open=false;group.querySelector('summary').focus()}
   else if(nav.classList.contains('open')){close();menu.focus()}
 });
 nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget)&&e.relatedTarget!==menu)close()});
 const main=document.querySelector('main');
 if(main?.id){
   const skip=document.createElement('a');skip.className='skip-content';skip.href='#'+main.id;skip.textContent='Skip to content';main.tabIndex=-1;document.body.prepend(skip);
 }
})();