const Y=2027,MN=['January','February','March','April','May','June','July','August','September','October','November','December'],DN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const TABS=[['cover','Home','#eecb80'],['today','Today','#e9bcb4'],['year','My Year','#eab39a'],['goals','Goals','#f4cf7e'],['calendar','Calendar','#c5cf9a'],['month','Monthly','#b4c7a0'],['week','Weekly','#a9c4b4'],['day','Journal','#e3a090'],['memories','Memories','#eecb80'],['firsts','Firsts','#c5cf9a'],['recap','Recap','#b4c7a0'],['search','Search','#a9c4b4'],['habits','Habits','#c9b6c9'],['skincare','Skincare','#e9bcb4'],['health','Health','#edb0a0'],['spirit','Spiritual','#d3bccb'],['money','Money','#c6d8b0'],['lists','Lists','#f0d3a4'],['review','Year Review','#f2b8a2']];
const GROUPS=[['Start',['cover','today','search']],['Plan',['year','goals','calendar','month','week']],['Write',['day','memories','firsts']],['Wellbeing',['habits','skincare','health','spirit']],['Keep track',['money','lists']],['Look back',['recap','review']]];
const ABOUT={today:'A one-minute check-in: mood, habits, water',search:'Find anything you have written',year:'Your letter, vision and big goals',goals:'One page for each part of life',calendar:'Note plans on any date',month:'Focus, goals and wins for the month',week:'Priorities and a plan for each day',day:'A full page for every day of 2027',memories:'All your photos in one place',firsts:'Things you did for the first time',habits:'Tick off habits and build streaks',skincare:'Routines, products and skin notes',health:'Movement, meals, sleep and check-ups',spirit:'Whatever keeps you grounded',money:'Spending and savings, month by month',lists:'Books, places, gifts and ideas',recap:'Each month gathered for you',review:'Look back in December'};
const AREAS=[['work','Work','Take one step towards work I love'],['health','Health','Move my body 4 days a week'],['skincare','Skincare','Sunscreen every single morning'],['life','Life','Plan one trip with people I love'],['spirit','Spiritual','Sit quietly for 10 minutes a day'],['learn','Learning','Finish one course properly'],['money','Money','Save a fixed amount each month'],['people','Relationships','Call home more often']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.toISOString().slice(0,10);
const utc=(y,m,d)=>new Date(Date.UTC(y,m,d));
const nice=(d,o)=>d.toLocaleDateString('en-GB',{timeZone:'UTC',...o});
let now=new Date();
const dateOf=now=>`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
let today=dateOf(now),inYear=now.getFullYear()===Y;
const W0=Date.UTC(2026,11,28);
let month=inYear?now.getMonth():0,day=inYear?today:'2027-01-01',week=inYear?Math.floor((Date.parse(today)-W0)/6048e5):0,area='work';

let cache={},dirty={},ready=false,busy=false,timer,saves=0;
const get=(k,f,d='')=>dirty[k]&&f in dirty[k]?dirty[k][f]:cache[k]&&f in cache[k]?cache[k][f]:d;
const status=t=>document.getElementById('status').textContent=t;
function put(k,f,v){(dirty[k]??={})[f]=v;backend.keepDraft(dirty);status(ready?'Saving…':'Connecting… your writing is kept');clearTimeout(timer);timer=setTimeout(flush,700)}
async function flush(){
 if(busy||!ready)return;
 busy=true;clearTimeout(timer);
 try{
  for(const k of Object.keys(dirty)){
   const sent={...dirty[k]};saves++;
   cache[k]=await backend.save(k,sent);saves++;
   for(const f in sent)if(dirty[k]&&dirty[k][f]===sent[f])delete dirty[k][f];
   if(dirty[k]&&!Object.keys(dirty[k]).length)delete dirty[k];
   backend.keepDraft(dirty);
  }
  status('Saved ✓');busy=false;
  if(Object.keys(dirty).length)flush();
 }catch(e){busy=false;status(navigator.onLine?'Could not save yet. Retrying…':'Offline. Your writing is kept on this device.');timer=setTimeout(flush,6000)}
}
// Fetches the latest pages, so writing from another device shows up here.
let pulling=false;
async function pull(){
 if(pulling)return;pulling=true;
 try{
  const at=saves,pages=await backend.load();
  if(at===saves){cache=pages;const first=!ready;ready=true;refresh();if(first)status('Saved ✓')}
  if(Object.keys(dirty).length)flush();
 }catch(e){if(!ready){status('Could not reach your diary. Retrying… your writing is kept');setTimeout(pull,6000)}}
 finally{pulling=false}
}

const A=(k,f,d)=>`data-k="${k}" data-f="${f}"${d!==undefined?` data-d="${esc(d)}"`:''}`;
const tx=(k,f,ph='',d,label)=>`<input type="text" ${A(k,f,d)} placeholder="${esc(ph)}" aria-label="${esc(label||ph||f)}" value="${esc(get(k,f,d))}">`;
const ta=(k,f,rows=3,ph='',label)=>`<textarea ${A(k,f)} rows="${rows}" placeholder="${esc(ph)}" aria-label="${esc(label||ph||f)}">${esc(get(k,f))}</textarea>`;
const cb=(k,f,label)=>`<input type="checkbox" ${A(k,f)} aria-label="${esc(label)}" ${get(k,f,false)?'checked':''}>`;
const goals=(k,n,ph='',p='g')=>Array.from({length:n},(_,i)=>`<div class="goal">${cb(k,p+'c'+i,'Done '+(i+1))}${tx(k,p+i,i?'':ph,undefined,'Item '+(i+1))}</div>`).join('');
const sec=(t,body)=>`<section><h3>${t}</h3>${body}</section>`;
const head=(t,s)=>`<h2>${t}</h2><p class="sub">${s}</p>`;
const monthPick=()=>`<div class="row">${MN.map((m,i)=>`<button data-month="${i}" aria-pressed="${i===month}">${m.slice(0,3)}</button>`).join('')}</div>`;
const days=m=>utc(Y,m+1,0).getUTCDate();

const HAB=['Wake up on time','Drink 2L water','Move / workout','Read 10 pages','Learn for 30 minutes','Meditate / pray','AM skincare','PM skincare','Journal','Sleep by 11:30','',''];
const AM=['Cleanser','Serum','Moisturiser','Sunscreen','',''],PM=['Cleanser','Treatment','Moisturiser','Lip balm','',''];

const race=()=>get('me','skin')==='race';
const wheel=(size,c)=>`<svg width="${size}" height="${size}" viewBox="-20 -20 40 40" aria-hidden="true"><circle r="18" fill="#111216" stroke="#777b85" stroke-width="1"/><circle r="13" fill="none" stroke="${c}" stroke-width="3.5"/><circle r="7" fill="#c9ccd2"/></svg>`;
const flower=(size,c,mid='#f2c14e')=>race()?wheel(size,c):`<svg width="${size}" height="${size}" viewBox="-20 -20 40 40" aria-hidden="true">${[0,60,120,180,240,300].map(r=>`<ellipse cy="-10" rx="6" ry="9.5" fill="${c}" transform="rotate(${r})"/>`).join('')}<circle r="5.5" fill="${mid}"/></svg>`;
const bunch=()=>`<div class="bouquet">${flower(34,'#e3a090')}${flower(52,'#d99a3d','#7a3b26')}${flower(72,'#fbe8c4','#b4613f')}${flower(52,'#a9b98a')}${flower(34,'#e3a090')}</div>`;
const vine=()=>`<div class="vine"><i></i>${flower(18,'#e3a090')}${flower(28,'var(--season2)','#7a3b26')}${flower(18,'var(--season)')}<i></i></div>`;
const PROMPTS=['What made you smile today?','If today were a flower, which would it be and why?','What is quietly growing in your life right now?','Write about a small thing you would hate to forget.','What did you do just for the joy of it?','Who felt like sunshine lately?','What would make tomorrow feel soft?','Describe your perfect slow morning.','What are you proud of, even if nobody saw it?','Which song felt like today?','What deserves more water from you?','What weed can you pull from your week?','Where do you feel most at home?','Write a tiny thank-you note to yourself.','What made you curious today?','What colour was today, and why?','What would you tell yourself from last January?','List five lovely things within reach.','What are you daydreaming about?','What can wait until next season?','What did your body ask for today?'];
const RPROMPTS={1:'If today were a race, how did it go?',2:'What is quietly getting faster in your life right now?',10:'What deserves more track time?',11:'What drag can you cut from your week?'};
const MOODS=[['😄','🌻 Radiant'],['🙂','🌷 Happy'],['😐','🌿 Okay'],['😔','🍂 Low'],['😫','🌧️ Stormy']];
const RMOODS=[['😄','🏆 Podium'],['🙂','🏎️ Full throttle'],['😐','⏱️ Steady pace'],['😔','🔧 Pit stop'],['😫','🚩 Red flag']];
const moods=()=>race()?RMOODS:MOODS;
const moodName=l=>l.slice(l.indexOf(' ')+1);
const STICKERS=['🌸','🌼','🦋','🐝','🍄','🌙','☀️','🌈','🍓','☕','📚','🎶','✨','💌','🧿','🪴'];
const MOODCOL={'😄':'#e8a317','🙂':'#e3708a','😐':'#7f9a5a','😔':'#b5713f','😫':'#6f7fb0'};
const RMOODCOL={'😄':'#d6a100','🙂':'#2a9d4a','😐':'#6f7f95','😔':'#dd7a22','😫':'#d5202a'};
const moodCol=v=>(race()?RMOODCOL:MOODCOL)[v];
const SAY={garden:{'':'Pick a mood and watch the blossoms change.','😄':'Full sun today. Everything is wide open.','🙂':'Tulips up, breeze in. A lovely sort of day.','😐':'Quiet and green. Still growing.','😔':'Some days the petals drop. Rest is part of growing.','😫':'Let it rain. You only need to get through today.'},
race:{'':'Pick a mood and watch the track change.','😄':'Top step today. Enjoy the confetti.','🙂':'Green flag, clear track, foot down.','😐':'Good rhythm. Consistent laps win seasons.','😔':'Box, box. Pit stops are part of the race.','😫':'Session stopped. Stay in the garage, the race can wait.'}};
const SCENE={'':'none','😄':'great','🙂':'good','😐':'okay','😔':'low','😫':'storm'};
const written=k=>['pic0','pic1','pic2','pic3','entry','mood','prompt','bloom','seed','weed','stk','stks','thanks0','thanks1','thanks2','g0','g1','g2','learned','sleep'].some(f=>get(k,f));
const garden=()=>`<div class="legend">${moods().map(([v,l])=>`<span><b style="color:${moodCol(v)}">✿</b> ${moodName(l)}</span>`).join('')}<span><b style="color:var(--soft)">✿</b> No mood picked</span></div><div class="garden">${MN.map((m,i)=>`<span>${m.slice(0,3)}</span><div>${Array.from({length:days(i)},(_,j)=>{const d=`${Y}-${pad(i+1)}-${pad(j+1)}`,k='day-'+d,on=written(k),mood=get(k,'mood');return `<a href="#day" data-day="${d}" title="${j+1} ${m}" aria-label="${j+1} ${m}${on?', written':''}" style="color:${moodCol(mood)||'var(--soft)'}">${on?'✿':'·'}</a>`}).join('')}</div>`).join('')}</div>`;
let uploading='',armed='';
// Photos arrive locked, so each one is fetched and unlocked when it comes near the screen.
const src=id=>(backend.photoUrl(id)||'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==')+'" data-photo="'+esc(id);
const seen=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const img=e.target;seen.unobserve(img);if(!backend.photoUrl(img.dataset.photo))backend.loadPhoto(img.dataset.photo).then(u=>{img.src=u},()=>{img.alt='This photo could not be loaded'})}),{rootMargin:'400px'});
new MutationObserver(()=>document.querySelectorAll('#page img[data-photo]').forEach(i=>seen.observe(i))).observe(document.getElementById('page'),{childList:true,subtree:true});
function photos(k){let h='',free=-1;for(let i=0;i<4;i++){const id=get(k,'pic'+i);if(!id){if(free<0)free=i;continue}
 h+=`<figure class="polaroid" style="margin:0"><img src="${src(id)}" alt="${esc(get(k,'cap'+i)||'Memory photo')}">${tx(k,'cap'+i,'write a caption…',undefined,'Photo caption')}<button data-remove="${i}">${armed===k+i?'Tap again to delete for good':'Remove'}</button></figure>`}
 if(free>=0)h+=uploading===k?'<div class="add" role="status">Pressing your photo into the page…</div>':`<label class="add">${flower(44,'#e3a090')}<span>Add a memory photo</span><input type="file" accept="image/*" data-slot="${free}"></label>`;
 return (h?`<div class="photos">${h}</div>`:'')+'<p class="sub" id="picmsg" role="status">Up to 4 photos a day.</p>'}
async function shrink(file){const img=await createImageBitmap(file),r=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*r);c.height=Math.round(img.height*r);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(),'image/jpeg',.85))}
async function addPhoto(k,i,file){
 if(uploading)return;uploading=k;render();let msg='';
 try{const id=await backend.addPhoto(await shrink(file));let n=+i;while(n<4&&get(k,'pic'+n))n++;if(n<4){put(k,'pic'+n,id);put(k,'cap'+n,'')}}
 catch(e){msg=navigator.onLine?'That photo could not be added. Try a JPG or PNG.':'You are offline. Add the photo when you are back online.'}
 uploading='';render();if(msg&&$('picmsg'))$('picmsg').textContent=msg}
async function removePhoto(i){const k='day-'+day;if(armed!==k+i){armed=k+i;render();return}armed='';const id=get(k,'pic'+i);try{await backend.removePhoto(id)}catch(e){if($('picmsg'))$('picmsg').textContent='Could not remove it. Please try again.';return}put(k,'pic'+i,'');put(k,'cap'+i,'');render()}
const memories=()=>{const all=[];for(let t=Date.UTC(Y,0,1);t<Date.UTC(Y+1,0,1);t+=864e5){const d=iso(new Date(t)),k='day-'+d;for(let i=0;i<4;i++){const id=get(k,'pic'+i);if(id)all.push(`<figure class="polaroid" style="margin:0"><img src="${src(id)}" alt="${esc(get(k,'cap'+i)||'Memory photo')}"><figcaption style="font:21px Caveat,cursive">${esc(get(k,'cap'+i))}</figcaption><a href="#day" data-day="${d}">${nice(new Date(t),{day:'numeric',month:'long'})}: open page</a></figure>`)}}
 return all.length?`<div class="photos">${all.join('')}</div>`:'<p class="note">No photos yet. Add one on any journal page and it will appear here. <a href="#day">Open today\'s page</a></p>'};

let extra=0;
function firsts(){let last=-1;for(let i=0;i<200;i++)if(['what','date','feel'].some(f=>get('firsts',f+i)))last=i;
 const n=Math.min(200,Math.max(3,last+1)+extra);
 return Array.from({length:n},(_,i)=>`<div class="note"><div class="goal">${flower(26,['#e3808f','#e09a2d','#b98ac4','#d9664a'][i%4])}${tx('firsts','what'+i,'For the first time ever, I…',undefined,'First number '+(i+1))}<input type="date" ${A('firsts','date'+i)} value="${esc(get('firsts','date'+i))}" aria-label="Date of first number ${i+1}"></div>${ta('firsts','feel'+i,2,'How it felt, who was there, would I do it again?','Memory of first number '+(i+1))}</div>`).join('')+'<div class="row"><button data-more="1">🌱 Plant another first</button></div>'}

const T=()=>inYear?today:now.getFullYear()>Y?'2027-12-31':'2027-01-01';
const habitName=r=>get('habits','n'+r,HAB[r]);
const ticked=(r,d)=>!!get('hab-'+d.slice(5,7),`h${r}-${+d.slice(8)}`,false);
// Current run ends today (or yesterday, if today is not ticked yet). Before 2027 starts it ends at the last ticked day.
function streak(r){let t=Date.parse(T()),n=0;const start=Date.UTC(Y,0,1);
 if(today<`${Y}-01-01`){t=Date.UTC(Y,11,31);while(t>=start&&!ticked(r,iso(new Date(t))))t-=864e5}
 else if(!ticked(r,iso(new Date(t))))t-=864e5;
 for(;t>=start&&ticked(r,iso(new Date(t)));t-=864e5)n++;return n}
function bestStreak(r){let best=0,n=0;for(let t=Date.UTC(Y,0,1);t<Date.UTC(Y+1,0,1);t+=864e5){n=ticked(r,iso(new Date(t)))?n+1:0;if(n>best)best=n}return best}
const streakText=r=>{if(!habitName(r))return '';const n=streak(r),b=bestStreak(r);return b?`${race()?'🔥':'🌻'} ${n}-day streak · best ${b}`:'No streak yet'};
const moodRow=k=>{const cur=get(k,'mood');return `<div class="moods" role="group" aria-label="Mood">${moods().map(([v,l])=>`<button data-mood="${v}" aria-pressed="${cur===v}" style="--m:${moodCol(v)}"><i>${l.split(' ')[0]}</i>${moodName(l)}</button>`).join('')}</div>${scene(cur)}`};
const bloomSvg=(c,mid,n=8)=>`<svg viewBox="-20 -50 40 90" aria-hidden="true"><path d="M0 40V-24M0 22q-14-2-15-14 13 0 15 14M0 14q14-2 15-14-13 0-15 14" fill="#6f8a4c" stroke="#5f7a40" stroke-width="2.5"/><g class="bh">${mid?Array.from({length:n},(_,i)=>`<ellipse cx="0" cy="-37" rx="5" ry="9" fill="${c}" transform="rotate(${i*360/n} 0 -28)"/>`).join('')+`<circle cy="-28" r="6" fill="${mid}"/>`:`<path d="M-10-24q-3-16-1-22l6 7 5-9 5 9 6-7q2 6-1 22-10 9-20 0" fill="${c}"/>`}</g></svg>`;
const PLANTS={none:[['#c5cf9a',''],['#b9c78b','']],great:[['#f0ad1c','#6b3a1f',12],['#f6c945','#7a3b26',12]],good:[['#e3708a',''],['#ef9a6b',''],['#d95f7c','']],okay:[['#a9c07c',''],['#fdf6e9','#e8b21f']],low:[['#c98a55','#7a3b26'],['#b5713f','']],storm:[['#8f8fc0','#e6dcc0'],['#7b88b8','']]};
const plant=(m,i,x,h)=>{const p=PLANTS[m];return `<span class="pl" style="left:${x}%;height:${h}px;--d:${-(i%5)*.6}s">${bloomSvg(...p[i%p.length])}</span>`};
const bits=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
let planted=0,game=0,lightsOut=0,timers=[];
function scene(v){const m=SCENE[v]||'none',R=race();planted=0;stopGame();
 const rain=m==='storm'?bits(26,i=>`<b class="rain" style="left:${i*4}%;--d:${-(i*37%100)/100}s"></b>`):'';
 const inside=R?`<span class="stand"></span><span class="road"></span>${m==='great'?bits(24,i=>`<b class="conf" style="left:${i*4.2}%;background:${['#f2c200','#fff','#e4262f','#2a9d4a'][i%4]};--d:${-(i*53%100)/25}s"></b>`):''}${m==='low'?'<span class="board">PIT</span>':m==='none'?'':`<span class="flag" style="--m:${moodCol(v)}"></span>`}<span class="racer">${document.querySelector('.l1 svg').outerHTML}</span>${rain}<span class="lights">${'<b></b>'.repeat(5)}</span>`
 :`<span class="sun"></span><span class="cloud c1"></span><span class="cloud c2"></span><span class="hill"></span>${[12,28,44,60,76,90].map((x,i)=>plant(m,i,x,[70,92,80,100,74,88][i])).join('')}${m==='low'?bits(9,i=>`<b class="leaf" style="left:${8+i*10}%;--d:${-(i*41%100)/20}s"></b>`):''}${rain}`;
 return `<button class="scene ${R?'rs':'gs'} m-${m}" data-play="1" aria-label="${R?'Play the lights out reaction game':'Plant a blossom'}">${inside}</button><p class="say"><span id="say" role="status">${SAY[R?'race':'garden'][v]||''}</span> <span class="sub">${R?`Tap the track to play Lights Out.${get('me','react')?' Best: '+get('me','react')+' s':''}`:'Tap the scene to plant a blossom.'}</span></p>`}
function stopGame(){timers.forEach(clearTimeout);timers=[];game=0}
function play(el,e){
 const say=t=>$('say').textContent=t;
 if(!race()){const b=el.getBoundingClientRect(),x=e.detail?(e.clientX-b.left)/b.width*100:8+Math.random()*84,m=el.className.match(/m-(\w+)/)[1];
  if(planted>=30){say('Every spot is in blossom. Pick a mood to start afresh.');return}
  el.insertAdjacentHTML('beforeend',plant(m,planted++,Math.min(96,Math.max(4,x)).toFixed(1),60+Math.round(Math.random()*45)));el.lastElementChild.classList.add('new');
  say(planted===1?'You planted a blossom.':`You planted ${planted} blossoms.`);return}
 const L=[...el.querySelectorAll('.lights b')],reset=()=>{stopGame();L.forEach(l=>l.className='');el.classList.remove('grid')};
 if(game===1){reset();say('Jump start! Wait until all five lights go out. Tap to try again.');return}
 if(game===2){const t=((performance.now()-lightsOut)/1000).toFixed(3),best=+get('me','react',0);reset();el.classList.remove('go');void el.offsetWidth;el.classList.add('go');
  if(!best||+t<best)put('me','react',t);say(`${t} s. ${!best||+t<best?'New personal best!':t<.3?'Lightning start!':'Clean getaway.'} Tap to race again.`);return}
 el.classList.remove('go');el.classList.add('grid');game=1;say('Wait for the lights to go out, then tap…');
 L.forEach((l,i)=>timers.push(setTimeout(()=>l.className='on',500+i*600)));
 timers.push(setTimeout(()=>{L.forEach(l=>l.className='');game=2;lightsOut=performance.now();say('GO! Tap now!')},3500+Math.random()*2200))}
const drops=k=>{const w=+get(k,'water',0)||0;return `<div class="row drops">${[1,2,3,4,5,6,7,8].map(i=>`<button data-water="${i}" aria-pressed="${i<=w}" aria-label="${i} glasses">💧</button>`).join('')}</div>`};
function todayPage(){day=T();const d=new Date(day),k='day-'+day,mm=day.slice(5,7),dn=+day.slice(8);
 const habits=HAB.map((h,r)=>{const name=habitName(r);return name?`<div class="hrow">${cb('hab-'+mm,`h${r}-${dn}`,name)}<span>${esc(name)}</span><em class="streak" data-streak="${r}">${streakText(r)}</em></div>`:''}).join('');
 return head('Today, '+nice(d,{day:'numeric',month:'long'}),inYear?'Your one-minute check-in.':'2027 has not started yet, so this shows 1 January.')+moodRow(k)+`<div class="two">${sec('Habits',`<div class="habit">${habits}</div>`)}<div>${sec('Top 3 today',goals(k,3))}${sec('Water',drops(k))}</div></div>`+sec('Journal',ta(k,'entry',7,'A few lines about today…','Diary entry'))+'<div class="row"><a class="btn" href="#day" data-day="'+day+'">Open the full page: photos, stickers and prompts</a></div>'}

let armedSeal=false;
function capsule(){const sealed=get('capsule','sealed',false),open=today>=`${Y}-12-31`;
 if(!sealed)return `<p class="sub">Write to yourself, then seal it. It stays hidden on this page until 31 December 2027, and sealing cannot be undone here.</p>${ta('capsule','text',7,'Dear future me…','Time capsule letter')}<div class="row"><button data-seal="1">${armedSeal?'Tap again to seal it':'💌 Seal my letter'}</button></div>`;
 return open?`<div class="note"><b>💌 Your letter from earlier this year</b><p style="font:21px/30px Caveat,cursive;white-space:pre-wrap">${esc(get('capsule','text'))}</p></div>`:'<div class="note"><div class="envelope">💌</div><p style="text-align:center">Sealed. See you on 31 December 2027.</p></div>'}

function recap(){const mm=pad(month+1),n=days(month);let count=0,water=0,wd=0;const tally={},pics=[];
 for(let i=1;i<=n;i++){const k=`day-${Y}-${mm}-${pad(i)}`;if(written(k))count++;const m=get(k,'mood');if(m)tally[m]=(tally[m]||0)+1;const w=+get(k,'water',0)||0;if(w){water+=w;wd++}for(let p=0;p<4;p++){const id=get(k,'pic'+p);if(id)pics.push(`<figure class="polaroid" style="margin:0"><img src="${src(id)}" alt="${esc(get(k,'cap'+p)||'Memory photo')}"><figcaption style="font:20px Caveat,cursive">${esc(get(k,'cap'+p))}</figcaption></figure>`)}}
 const top=HAB.map((h,r)=>({name:habitName(r),c:Array.from({length:n},(_,i)=>get('hab-'+mm,`h${r}-${i+1}`,false)).filter(Boolean).length})).filter(x=>x.name&&x.c).sort((a,b)=>b.c-a.c).slice(0,5);
 const first=[];for(let i=0;i<200;i++)if(String(get('firsts','date'+i)).startsWith(`${Y}-${mm}`)&&get('firsts','what'+i))first.push(`<p>✿ ${esc(get('firsts','what'+i))}</p>`);
 const none='<p class="sub">Nothing yet.</p>',wins=get('m-'+mm,'wins');
 return head(MN[month]+' in bloom','Gathered from your pages.')+monthPick()+`<div class="two">${sec('Days written',`<p style="font-size:34px;margin:0">${count} of ${n}</p>`)}${sec('Average water',wd?`<p style="font-size:34px;margin:0">${(water/wd).toFixed(1)} glasses</p>`:none)}${sec('Moods',moods().filter(([v])=>tally[v]).map(([v,l])=>`<p><b style="color:${moodCol(v)}">✿</b> ${moodName(l)}: ${tally[v]} day${tally[v]>1?'s':''}</p>`).join('')||none)}${sec('Best habits',top.map(x=>`<p>✿ ${esc(x.name)}: ${x.c} of ${n}</p>`).join('')||none)}${sec('Firsts',first.join('')||none)}${sec('Wins',wins?`<p style="white-space:pre-wrap">${esc(wins)}</p>`:none)}</div>`+sec('Photos',pics.length?`<div class="photos">${pics.join('')}</div>`:none)}

let q='';
function where(k,f){
 if(k.startsWith('day-'))return{tab:'day',day:k.slice(4),label:nice(new Date(k.slice(4)),{day:'numeric',month:'long'})+', journal'};
 if(k.startsWith('w-'))return{tab:'week',week:+k.slice(2)-1,label:'Week '+ +k.slice(2)};
 if(k.startsWith('money-'))return{tab:'money',month:+k.slice(6)-1,label:MN[+k.slice(6)-1]+', money'};
 if(k.startsWith('m-')){const m=+k.slice(2)-1,ev=f.startsWith('ev');return{tab:ev?'calendar':'month',month:m,label:ev?f.slice(2)+' '+MN[m]+', calendar':MN[m]+' plan'}}
 if(k.startsWith('goal-')){const a=AREAS.find(a=>a[0]===k.slice(5));return{tab:'goals',area:k.slice(5),label:'Goals: '+(a?a[1]:'')}}
 if(k.startsWith('list-'))return{tab:'lists',label:'Lists'};
 const tab={money:'money',year:'year',capsule:'year',firsts:'firsts',health:'health',skin:'skincare',spirit:'spirit',review:'review',habits:'habits',lists:'lists',me:'cover'}[k];
 const m=(f.match(k==='skin'?/^note(\d+)$/:/^n(\d+)$/)||[])[1],mon=['skin','health','spirit'].includes(k)&&m?{month:+m}:{};
 return tab?{tab,...mon,label:TABS.find(t=>t[0]===tab)[1]+(mon.month>=0?', '+MN[mon.month]:'')}:null}
function results(){const t=q.trim().toLowerCase();if(t.length<2)return '<p class="sub">Type at least two letters.</p>';
 const out=[],keys=[...new Set([...Object.keys(cache),...Object.keys(dirty)])].sort();
 for(const k of keys){if(k==='capsule'&&get(k,'sealed',false)&&today<`${Y}-12-31`)continue;
  for(const f of Object.keys({...cache[k],...dirty[k]})){const v=get(k,f);if(typeof v!=='string'||/^(pic\d|mood|stk|water)/.test(f))continue;const i=v.toLowerCase().indexOf(t);if(i<0)continue;const w=where(k,f);if(!w)continue;
   out.push(`<a href="#${w.tab}" class="note result" data-go="${esc(JSON.stringify(w))}"><b>${esc(w.label)}</b>${i>40?'…':''}${esc(v.slice(Math.max(0,i-40),i+80))}</a>`)}}
 return out.slice(0,60).join('')||'<p class="sub">Nothing found.</p>'}

const WORDS=[['the blossom journal of','the race logbook of'],['bloom at your own pace 🌼','one lap at a time 🏁'],['Plant my goals','Set my targets'],['Dear diary, here is what bloomed…','Race notes from today…'],["Today's little prompt:","Today's radio check:"],['Seed: my intention','Target: my intention'],['Bloom: best moment','Fastest lap: best moment'],['Weed: what I am letting go','Drag: what I am letting go'],['Water the blossoms','Refuel: water'],['My mood blossoms','My season map'],['Every day you write grows a flower in the colour of its mood.','Every day you write raises a flag in the colour of its mood.'],['flowers in bloom. Tap a bud when a habit is done.','laps completed. Tap a tyre when a habit is done.'],['🌱 Plant another first','🏁 Add another first'],[' in bloom',' race report'],['A quiet corner for whatever grounds you.','Your cool-down lap.']];
function reword(){if(!race())return;const w=document.createTreeWalker($('page'),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.parentElement.closest('h2,h3,.sub,.cover p,.btn,button[data-more],.note>b'))continue;for(const [a,b] of WORDS)if(n.nodeValue.includes(a))n.nodeValue=n.nodeValue.replace(a,b)}
 $('page').querySelectorAll('.garden a,.legend b,.two p>b').forEach(e=>{if(e.textContent==='✿')e.textContent='⚑'})}
function paint(){const nm=String(get('me','name')).trim();$('brand').textContent=(nm?nm+(/s$/i.test(nm)?'’ ':'’s '):'My ')+Y+(nm?'':' Diary');document.documentElement.dataset.skin=race()?'race':'garden';document.querySelectorAll('[data-skinpick]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.skinpick==='race')===race()));const off=get('me','cars')==='off';document.documentElement.classList.toggle('parked',off);$('cars').textContent=off?'▶ Start cars':'⏸ Pause cars'}
function menu(open){$('side').classList.toggle('open',open);$('menu').setAttribute('aria-expanded',open)}

function home(){let w=0,p=0;for(let t=Date.UTC(Y,0,1);t<Date.UTC(Y+1,0,1);t+=864e5){const k='day-'+iso(new Date(t));if(written(k))w++;for(let i=0;i<4;i++)if(get(k,'pic'+i))p++}
 const n=Math.round((Date.parse(today)-Date.UTC(Y,0,1))/864e5),best=Math.max(...HAB.map((h,i)=>habitName(i)?bestStreak(i):0)),s=(a,b)=>`<div><b>${a}</b>${b}</div>`;
 return `<div class="home"><h2>Your year so far</h2><div class="stats">${n<0?s(-n,(n===-1?'day':'days')+' until 2027 begins'):n<365?s(n+1,'of 365 days'):s(365,'days, all done')}${s(w,(w===1?'day':'days')+' written')}${s(best,'day best habit streak')}${s(p,(p===1?'photo':'photos')+' saved')}</div><div class="dir">${GROUPS.map(([g,ids])=>`<section><h3>${g}</h3>${ids.filter(id=>id!=='cover').map(id=>`<a href="#${id}"><b>${TABS.find(t=>t[0]===id)[1]}</b><span>${ABOUT[id]}</span></a>`).join('')}</section>`).join('')}</div></div>`}

// Stickers: saved as [{e:emoji, a:block on the page, x, y:place inside that block}], so they stay beside the same text on any screen. No "a" means still in the tray.
const stickers=k=>{const v=get(k,'stks');if(v)try{const a=JSON.parse(v);if(Array.isArray(a))return a.filter(s=>s&&typeof s.e==='string')}catch(e){}return [...new Intl.Segmenter().segment(String(get(k,'stk')))].map(s=>({e:s.segment}))};
function saveStickers(k,a){put(k,'stks',a.length?JSON.stringify(a):'');if(get(k,'stk'))put(k,'stk','')}
const trayText=n=>n?'Drag a sticker anywhere on the page. Tap it to remove it.':'Tap a sticker to add it, then drag it anywhere on the page.';
let picked=-1,drag=null;
const blocks=()=>[...$('page').querySelectorAll(':scope>:not(.two):not(.stickers),section')];
function placeStickers(){
 if(drag||view()!=='day')return;
 const page=$('page'),k='day-'+day,list=stickers(k),P=page.getBoundingClientRect(),B=blocks(),tray=page.querySelector('.tray');if(!tray)return;
 const per=Math.max(1,Math.floor(tray.clientWidth/50)),loose=list.filter(s=>!B[s.a]).length;tray.style.height=Math.max(1,Math.ceil(loose/per))*52+4+'px';
 let layer=page.querySelector('.stickers');if(!layer){layer=document.createElement('div');layer.className='stickers';page.append(layer)}
 const T0=tray.getBoundingClientRect(),focus=layer.contains(document.activeElement)?document.activeElement.dataset.st:null;let n=0;layer.textContent='';
 list.forEach((s,i)=>{let x,y;const b=B[s.a]?.getBoundingClientRect();
  if(b){x=b.left-P.left+(+s.x||0)*b.width;y=b.top-P.top+(+s.y||0)*b.height}else{x=T0.left-P.left+26+(n%per)*50;y=T0.top-P.top+28+Math.floor(n/per)*52;n++}
  x=Math.min(P.width-24,Math.max(24,x));y=Math.min(P.height-24,Math.max(24,y));
  const el=document.createElement('button');el.className='st'+(i===picked?' sel':'');el.dataset.st=i;el.textContent=s.e;el.style.left=x+'px';el.style.top=y+'px';el.setAttribute('aria-label',`Sticker ${s.e}. Drag or use the arrow keys to move it, Delete to remove it.`);layer.append(el);
  if(i===picked){const r=document.createElement('button');r.className='unst';r.dataset.unst=i;r.textContent='✕';r.setAttribute('aria-label','Remove sticker '+s.e);r.style.left=Math.min(x,P.width-46)+'px';r.style.top=Math.max(y,48)+'px';layer.append(r)}
 });
 if(focus!==null)layer.querySelector(`[data-st="${focus}"]`)?.focus({preventScroll:true})}
function dropSticker(i,x,y){const k='day-'+day,list=stickers(k),P=$('page').getBoundingClientRect(),cx=P.left+x,cy=P.top+y;let best=-1,near=1/0;
 blocks().forEach((e,j)=>{const b=e.getBoundingClientRect();if(!b.width||!b.height)return;const d=Math.hypot(Math.max(b.left-cx,0,cx-b.right),Math.max(b.top-cy,0,cy-b.bottom));if(d<near){near=d;best=j}});
 const b=blocks()[best].getBoundingClientRect();list[i]={e:list[i].e,a:best,x:+((cx-b.left)/b.width).toFixed(4),y:+((cy-b.top)/b.height).toFixed(4)};saveStickers(k,list)}
function removeSticker(i){const k='day-'+day,list=stickers(k);list.splice(i,1);saveStickers(k,list);picked=-1;render()}
function moveDrag(){const P=$('page').getBoundingClientRect();drag.x=Math.min(P.width-24,Math.max(24,drag.cx-drag.dx-P.left));drag.y=Math.min(P.height-24,Math.max(24,drag.cy-drag.dy-P.top));drag.el.style.left=drag.x+'px';drag.el.style.top=drag.y+'px'}
function edgeScroll(){if(!drag||!drag.on)return;const m=70,v=drag.cy<m?drag.cy-m:drag.cy>innerHeight-m?drag.cy-innerHeight+m:0;if(v){scrollBy(0,v/5);moveDrag()}requestAnimationFrame(edgeScroll)}
document.addEventListener('pointerdown',e=>{const el=e.target.closest('.st');if(!el||e.button||drag)return;const r=el.getBoundingClientRect();drag={el,id:e.pointerId,i:+el.dataset.st,sx:e.clientX,sy:e.clientY,cx:e.clientX,cy:e.clientY,dx:e.clientX-r.left-r.width/2,dy:e.clientY-r.top-r.height/2,on:false};el.setPointerCapture(e.pointerId)});
document.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;drag.cx=e.clientX;drag.cy=e.clientY;if(!drag.on){if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;drag.on=true;drag.el.classList.add('drag');$('page').querySelector('.unst')?.remove();edgeScroll()}moveDrag()});
let justDragged=false;
function endDrag(e){if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(d.on&&e.type==='pointerup'){dropSticker(d.i,d.x,d.y);picked=-1;justDragged=true;setTimeout(()=>justDragged=false,60)}if(d.on)placeStickers()}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
document.addEventListener('keydown',e=>{const el=e.target.closest?.('.st');if(!el)return;const i=+el.dataset.st,m={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];
 if(m){e.preventDefault();const P=$('page').getBoundingClientRect();dropSticker(i,Math.min(P.width-24,Math.max(24,parseFloat(el.style.left)+m[0])),Math.min(P.height-24,Math.max(24,parseFloat(el.style.top)+m[1])));placeStickers()}
 else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSticker(i)}});

function linkSkincare(k,f,on){for(const [r,p] of [[6,'am'],[7,'pm']]){if(habitName(r)!==HAB[r])continue;
 if(k.startsWith('day-')&&f===p)put('hab-'+k.slice(9,11),`h${r}-${+k.slice(12)}`,on);
 else if(k.startsWith('hab-')&&f.startsWith(`h${r}-`))put(`day-${Y}-${k.slice(4)}-${pad(+f.split('-')[1])}`,p,on)}}

const V={
today:todayPage,
recap,
search:()=>head('Search','Find anything you have written.')+`<input type="text" id="q" placeholder="pottery, birthday, exam…" aria-label="Search your diary" value="${esc(q)}"><div id="hits">${results()}</div>`,
firsts:()=>head('My Firsts','Everything I did for the very first time.')+firsts(),
memories:()=>head('Memories','Your year in little snapshots.')+memories(),
cover:()=>`<div class="cover">${bunch()}<p>the blossom journal of</p>${tx('me','name','your name',undefined,'Your name')}<h1>2027</h1><p>bloom at your own pace 🌼</p>${tx('me','word',race()?'my one word for the year':'the seed word for my year')}<div class="row" style="justify-content:center;margin-top:24px"><a class="btn" href="#today">Open today</a><a class="btn" href="#year">Plant my goals</a></div></div>`+home(),
year:()=>head('My Year','Set this up once, then come back when you need reminding.')+sec('Time capsule',capsule())+sec('Letter to myself',ta('year','letter',6,'Dear me, by December 2027…'))+`<div class="two">${sec('Vision board in words',ta('year','vision',7,'What I want this year to look and feel like'))}${sec('Leaving behind in 2026',ta('year','leave',7))}${sec('Top 5 goals of 2027',goals('year',5,'The one that matters most'))}${sec('Birthdays and important dates',ta('year','dates',7,'12 March: …'))}</div>`,
goals:()=>{const [id,name,ph]=AREAS.find(a=>a[0]===area),k='goal-'+id;return head('Goals','One page for each part of life.')+`<div class="row">${AREAS.map(a=>`<button data-area="${a[0]}" aria-pressed="${a[0]===area}">${a[1]}</button>`).join('')}</div>`+sec(name+': why it matters to me',ta(k,'why',2))+sec('Goals and deadlines',Array.from({length:6},(_,i)=>`<div class="goal">${cb(k,'gc'+i,'Done')}${tx(k,'g'+i,i?'':'e.g. '+ph,undefined,'Goal '+(i+1))}<input type="date" ${A(k,'d'+i)} value="${esc(get(k,'d'+i))}" aria-label="Deadline ${i+1}"></div>`).join(''))+`<div class="two">${[1,2,3,4].map(q=>sec(['Jan to Mar','Apr to Jun','Jul to Sep','Oct to Dec'][q-1],ta(k,'q'+q,4,'Milestones'))).join('')}</div>`+sec('Small next steps',goals(k,5,'Something I can do this week','s'))},
calendar:()=>{const off=(utc(Y,month,1).getUTCDay()+6)%7;let c=DN.map(d=>`<b>${d}</b>`).join('')+'<div class="blank"></div>'.repeat(off);for(let d=1;d<=days(month);d++){const s=`${Y}-${pad(month+1)}-${pad(d)}`;c+=`<div class="cell${s===today?' now':''}"><a href="#day" data-day="${s}">${d} <small>${DN[(off+d-1)%7]}</small></a>${ta('m-'+pad(month+1),'ev'+d,2,'','Plans for '+d+' '+MN[month])}</div>`}return head(MN[month]+' '+Y,'Note plans in any box. Tap a date to open its diary page.')+monthPick()+`<div class="cal">${c}</div>`},
month:()=>{const k='m-'+pad(month+1);return head(MN[month]+' plan','Goals at the start, review at the end.')+monthPick()+sec('Focus of the month',tx(k,'focus','One theme'))+`<div class="two">${sec('Work',goals(k,3,'','w'))}${sec('Health and skincare',goals(k,3,'','h'))}${sec('Life and people',goals(k,3,'','l'))}${sec('Spiritual growth',goals(k,3,'','s'))}</div>`+sec('Deadlines and events',ta(k,'events',4))+`<div class="two">${sec('Wins this month',ta(k,'wins',5))}${sec('What I will change next month',ta(k,'change',5))}</div>`},
week:()=>{const s=W0+week*6048e5,d=i=>new Date(s+i*864e5),k='w-'+pad(week+1);return head('Week '+(week+1),nice(d(0),{day:'numeric',month:'short',year:'numeric'})+' to '+nice(d(6),{day:'numeric',month:'short',year:'numeric'}))+`<div class="row"><button data-week="-1">← Last week</button><button data-week="1">Next week →</button></div><div class="two">${sec('Top 3 priorities',goals(k,3,'Must happen','p'))}${sec('Weekly goals',goals(k,6,'Would be great'))}</div><div class="two">${DN.map((n,i)=>`<div class="card"><h3>${n} ${nice(d(i),{day:'numeric',month:'short'})}</h3>${ta(k,'day'+i,3,'',n+' plan')}</div>`).join('')}</div>`+sec('Weekly review: what went well, what did not',ta(k,'review',5))},
day:()=>{const d=new Date(day),k='day-'+day,n=Math.round((d-Date.UTC(Y,0,1))/864e5),water=+get(k,'water',0)||0;return head(nice(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),'Dear diary, here is what bloomed…')+`<div class="row"><button data-step="-1">← Yesterday</button><input type="date" id="jump" min="2027-01-01" max="2027-12-31" value="${day}" aria-label="Go to date"><button data-step="1">Tomorrow →</button></div>${moodRow(k)}<div class="note"><b>🌱 Today's little prompt:</b> ${race()&&RPROMPTS[n%PROMPTS.length]||PROMPTS[n%PROMPTS.length]}${ta(k,'prompt',3,'','Answer to prompt')}</div>`+sec('A memory from today',photos(k))+sec('My journal space',ta(k,'entry',14,'Spill it all here…','Diary entry'))+sec('Decorate the page',`<div class="row pick">${(race()?['🏁','🏎️','🏆','🚦','🔧','⛽','🔥','⚡','🥇','🍾','⏱️','🎧','☕','📚','✨','💌']:STICKERS).map(x=>`<button data-sticker="${x}" aria-label="Add sticker ${x}">${x}</button>`).join('')}</div><div class="tray"></div><div class="row"><span class="sub" style="font-size:14px;margin:0">${trayText(stickers(k).length)}</span>${stickers(k).length?'<button data-unstick="1">Undo last sticker</button>':''}</div>`)+`<div class="two">${sec('Seed: my intention',ta(k,'seed',3))}${sec('Bloom: best moment',ta(k,'bloom',3))}${sec('Weed: what I am letting go',ta(k,'weed',3))}${sec('Three little gratitudes',[0,1,2].map(i=>tx(k,'thanks'+i,'',undefined,'Gratitude '+(i+1))).join(''))}${sec('Top 3 today',goals(k,3))}${sec('One thing I learned',ta(k,'learned',3))}</div>`+sec('Water the blossoms',`<div class="row drops">${[1,2,3,4,5,6,7,8].map(i=>`<button data-water="${i}" aria-pressed="${i<=water}" aria-label="${i} glasses">💧</button>`).join('')}</div>`)+sec('Self care',`<div class="row"><label>${cb(k,'am','AM skincare')} AM skincare</label><label>${cb(k,'pm','PM skincare')} PM skincare</label></div>Sleep (hours)${tx(k,'sleep')}`)+sec('My mood blossoms',`<p class="sub">Every day you write grows a flower in the colour of its mood. Tap any day to visit it.</p>`+garden())},
habits:()=>{const k='hab-'+pad(month+1),n=days(month);let done=0;const rows=HAB.map((h,r)=>{const name=get('habits','n'+r,h);return `<tr><td>${tx('habits','n'+r,'add a habit',h,'Habit '+(r+1))}<em class="streak" data-streak="${r}">${streakText(r)}</em></td>${Array.from({length:n},(_,i)=>{const on=get(k,`h${r}-${i+1}`,false);if(on)done++;return `<td>${cb(k,`h${r}-${i+1}`,(name||'habit')+' day '+(i+1))}</td>`}).join('')}</tr>`}).join('');return head('Habit tracker',`${MN[month]}: <b id="count">${done}</b> flowers in bloom. Tap a bud when a habit is done. Each habit shows its current streak and its best one.`)+monthPick()+`<div class="scroll"><table class="habit"><tr><th>Habit</th>${Array.from({length:n},(_,i)=>`<th>${i+1}</th>`).join('')}</tr>${rows}</table></div>`},
skincare:()=>{const n=days(month),r=(p,l)=>l.map((x,i)=>tx('skin',p+i,'add a step',x,p+' step '+(i+1))).join('');return head('Skincare','Your routine, products and how your skin is doing.')+`<div class="two">${sec('Morning routine',r('am',AM))}${sec('Night routine',r('pm',PM))}${sec('Weekly care (exfoliate, masks, hair)',ta('skin','weekly',5))}${sec('Products: opened, finished, to buy',ta('skin','products',5))}</div>`+sec('Routine tracker',monthPick()+`<div class="scroll"><table><tr><th>${MN[month]}</th>${Array.from({length:n},(_,i)=>`<th>${i+1}</th>`).join('')}</tr>${['am','pm'].map(t=>`<tr><td>${t.toUpperCase()} routine</td>${Array.from({length:n},(_,i)=>`<td>${cb(`day-${Y}-${pad(month+1)}-${pad(i+1)}`,t,t+' day '+(i+1))}</td>`).join('')}</tr>`).join('')}</table></div>`)+sec('Skin notes for the month',ta('skin','note'+month,4,'Breakouts, reactions, what is working'))},
health:()=>head('Health','Movement, food, sleep and check-ups.')+`<div class="two">${sec('Weekly workout plan',DN.map((d,i)=>`<div class="goal"><b style="width:38px">${d}</b>${tx('health','wo'+i,'',undefined,d+' workout')}</div>`).join(''))}${sec('Meals I enjoy and want more of',ta('health','meals',7))}${sec('Appointments and check-ups',goals('health',5))}${sec('Sleep and energy notes',ta('health','sleep',5))}</div>`+monthPick()+sec(MN[month]+' health notes',ta('health','n'+month,5)),
spirit:()=>head('Spiritual','A quiet corner for whatever grounds you.')+sec('What brings me peace',ta('spirit','peace',3))+sec('My practices',goals('spirit',5,'Meditation, prayer, a walk, silence'))+`<div class="two">${sec('Intentions and affirmations',ta('spirit','affirm',8))}${sec('Things to let go of',ta('spirit','release',8))}</div>`+monthPick()+sec(MN[month]+' reflection',ta('spirit','n'+month,6,'Where did I feel most like myself?')),
money:()=>{const k='money-'+pad(month+1);return head('Money','A simple monthly record, in ₹.')+monthPick()+sec('Money in and saving target',`<div class="two"><div>Money in${tx(k,'in')}</div><div>I want to save${tx(k,'save')}</div></div>`)+sec('Spending',Array.from({length:10},(_,i)=>`<div class="goal">${tx(k,'what'+i,i?'':'What')}<input type="number" ${A(k,'amt'+i)} value="${esc(get(k,'amt'+i))}" placeholder="₹" aria-label="Amount ${i+1}" style="max-width:130px"></div>`).join(''))+`<p><b>Total spent: ₹<span id="total">${total(k)}</span></b></p>`+sec('Wishlist',goals('money',5))},
lists:()=>head('Lists','Everything you want to remember.')+`<div class="two">${[['books','Books to read'],['watch','To watch'],['places','Places to go'],['bucket','2027 bucket list'],['skills','Skills and projects'],['gifts','Gift ideas']].map(([k,t])=>sec(t,goals('list-'+k,8))).join('')}</div>`+sec('Loose pages',ta('lists','notes',12,'Anything at all')),
review:()=>head('Year Review','Open this in December.')+['My proudest moments','What was hard, and what got me through','What I learned about myself','People I am thankful for','Goals I reached','What I carry into 2028'].map((q,i)=>sec(q,ta('review','q'+i,5))).join('')
};
function total(k){let t=0;for(let i=0;i<10;i++)t+=Number(get(k,'amt'+i,0))||0;return t.toLocaleString('en-IN')}

const view=()=>V[location.hash.slice(1)]?location.hash.slice(1):inYear&&!location.hash?'today':'cover';
const SEASON=['winter','spring','spring','summer','summer','summer','monsoon','monsoon','monsoon','autumn','autumn','winter'];
const $=i=>document.getElementById(i);
function render(){
 const v=view(),x=document.querySelector('.scroll')?.scrollLeft||0;
 if(!$('tabs').children.length)$('tabs').innerHTML=GROUPS.map(([g,ids])=>`<div><h4>${g}</h4>${ids.map(id=>{const [,n,c]=TABS.find(t=>t[0]===id);return `<a href="#${id}" style="--t:${c}">${n}</a>`}).join('')}</div>`).join('');
 $('tabs').querySelectorAll('a').forEach(a=>a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('menu').innerHTML=`<span>${TABS.find(t=>t[0]===v)[1]}</span><span>☰ All pages</span>`;
 paint();const body=V[v](),m=['day','today'].includes(v)?+day.slice(5,7)-1:['month','calendar','habits','recap','skincare','health','spirit','money'].includes(v)?month:now.getMonth(),season=SEASON[m];
 document.documentElement.dataset.season=season;document.documentElement.dataset.view=v;
 $('page').innerHTML=(v==='cover'?'':vine()+`<p class="season">${race()?'lap '+(m+1)+' of 12':season+' blossom'}</p>`)+body;
 reword();placeStickers();
 const nav=$('tabs'),cur=nav.querySelector('[aria-current]');if(cur){const a=cur.getBoundingClientRect(),b=nav.getBoundingClientRect();if(a.top<b.top)nav.scrollTop+=a.top-b.top-30;else if(a.bottom>b.bottom)nav.scrollTop+=a.bottom-b.bottom+10}
 const s=document.querySelector('.scroll');if(s)s.scrollLeft=x;
}
// If the diary stays open past midnight, move on to the new day, but never while someone is typing.
function newDay(){const n=new Date();if(dateOf(n)===today||drag||document.activeElement?.dataset?.k)return;now=n;today=dateOf(n);inYear=n.getFullYear()===Y;render()}
setInterval(newDay,30000);document.addEventListener('visibilitychange',newDay);
function refresh(){
 if(drag)return;
 if(document.documentElement.dataset.skin!==(race()?'race':'garden'))render();else paint();
 const a=document.activeElement;
 document.querySelectorAll('[data-k]').forEach(e=>{if(e===a)return;const {k,f,d}=e.dataset;if(e.type==='checkbox')e.checked=!!get(k,f,false);else e.value=get(k,f,d??'')});
 if(!a||!a.dataset.k){const v=view();if(['cover','day','today','memories','recap','year','search'].includes(v))render();if(v==='habits'&&$('count'))$('count').textContent=document.querySelectorAll('.habit input:checked').length}
}
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
document.addEventListener('input',e=>{const t=e.target,{k,f}=t.dataset;if(t.id==='q'){q=t.value;$('hits').innerHTML=results();return}if(!k)return;put(k,f,t.type==='checkbox'?t.checked:t.value);if(t.type==='checkbox')linkSkincare(k,f,t.checked);
 if($('total')&&k.startsWith('money-'))$('total').textContent=total(k);
 if($('count')&&k.startsWith('hab-')&&t.type==='checkbox'){$('count').textContent=+$('count').textContent+(t.checked?1:-1);t.classList.toggle('pop',t.checked)}
 if(k==='habits'||k.startsWith('hab-')){if(k!=='habits')t.classList.toggle('pop',t.checked);document.querySelectorAll('[data-streak]').forEach(e=>e.textContent=streakText(+e.dataset.streak))}});
document.addEventListener('change',e=>{const slot=e.target.dataset.slot;if(slot!==undefined&&e.target.files[0])addPhoto('day-'+day,slot,e.target.files[0]);
 if(e.target.id==='jump'&&e.target.value.startsWith('2027-')){day=e.target.value;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('side').classList.contains('open')){menu(false);$('menu').focus()}});
document.addEventListener('click',e=>{
 if(e.target.closest('#menu')){menu(!$('side').classList.contains('open'));return}
 if(!e.target.closest('#tabs')||e.target.closest('a'))menu(false);
 if(e.target.closest('#cars')){put('me','cars',get('me','cars')==='off'?'on':'off');paint();return}
 if(picked>=0&&!e.target.closest('.st,.unst')){picked=-1;placeStickers()}
 const t=e.target.closest('button,a');if(!t)return;const d=t.dataset;
 if(d.day){day=d.day;picked=-1;if(view()==='day')render()}
 else if(t.getAttribute('href')==='#day'){day=inYear?today:'2027-01-01'}
 else if(d.month){month=+d.month;render()}
 else if(d.area){area=d.area;render()}
 else if(d.week){week=Math.min(52,Math.max(0,week+ +d.week));render()}
 else if(d.step){const n=iso(new Date(Date.parse(day)+d.step*864e5));if(n.startsWith('2027')){day=n;render()}}
 else if(d.remove!==undefined){removePhoto(d.remove)}
 else if(d.go){const w=JSON.parse(d.go);if(w.day)day=w.day;if(w.week!==undefined)week=w.week;if(w.month!==undefined)month=w.month;if(w.area)area=w.area}
 else if(d.seal){if(!String(get('capsule','text')).trim())return;if(!armedSeal){armedSeal=true;render()}else{armedSeal=false;put('capsule','sealed',true);render()}}
 else if(d.skinpick){put('me','skin',d.skinpick);render()}
 else if(d.more){extra++;render()}
 else if(d.sticker){const k='day-'+day,a=stickers(k);if(a.length<80){a.push({e:d.sticker});saveStickers(k,a);picked=-1;render()}}
 else if(d.unstick)removeSticker(stickers('day-'+day).length-1);
 else if(d.unst)removeSticker(+d.unst);
 else if(d.st){if(!justDragged){picked=picked===+d.st?-1:+d.st;placeStickers()}}
 else if(d.water){const w=+get('day-'+day,'water',0)||0;put('day-'+day,'water',String(w===+d.water?w-1:+d.water));render()}
 else if(d.play)play(t,e);
 else if(d.mood){const k='day-'+day;put(k,'mood',get(k,'mood')===d.mood?'':d.mood);render();const b=document.querySelector(`[data-mood="${d.mood}"]`);b.focus({preventScroll:true});b.classList.add('hit');document.querySelector('.scene').classList.add('fresh')}
});
render();
new ResizeObserver(()=>placeStickers()).observe($('page'));

// Copies of the diary
const everything=()=>{const all={...cache};for(const k in dirty)all[k]={...all[k],...dirty[k]};return all};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
$('export').onclick=()=>{const all=everything();download('diary-2027.txt',Object.keys(all).filter(k=>!(k==='capsule'&&all[k].sealed&&today<'2027-12-31')).sort().map(k=>'== '+k+' ==\n'+Object.entries(all[k]).filter(([f,v])=>v!==''&&v!==false&&!/^pic\d/.test(f)).map(([f,v])=>f==='stks'?'stickers: '+JSON.parse(v).map(s=>s.e).join(' '):f+': '+v).join('\n')).join('\n\n')||'Nothing written yet.','text/plain')};
$('backup').onclick=()=>download('diary-2027-backup.json',JSON.stringify({diary:2027,pages:everything()},null,1),'application/json');
$('restore').onclick=()=>{$('acc').close();$('restore-file').click()};
$('restore-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
 let pages;try{const d=JSON.parse(await file.text());if(d.diary!==2027||typeof d.pages!=='object')throw 0;pages=Object.entries(d.pages).filter(([k,b])=>/^[a-z0-9-]{1,64}$/.test(k)&&b&&typeof b==='object')}catch(x){status('That file is not a diary backup.');return}
 if(!confirm(`Restore ${pages.length} pages? Where a page already has writing in the same box, the backup replaces it.`))return;
 for(const [k,b] of pages)for(const [f,v] of Object.entries(b))if(['string','boolean','number'].includes(typeof v)&&!(/^pic\d/.test(f)&&v&&!String(v).startsWith(backend.uid+'/')))put(k,f,v);
 render()};
// Account
const accSay=t=>{$('acc-msg').textContent=t};
$('account').onclick=()=>{accSay('');$('acc-code').textContent='';$('acc').showModal()};
$('acc-close').onclick=()=>$('acc').close();
$('acc').addEventListener('close',()=>{$('acc').querySelectorAll('form').forEach(f=>f.reset());$('acc').querySelectorAll('details').forEach(d=>d.open=false);$('acc-code').textContent=''});
$('acc').addEventListener('submit',async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button'),v=n=>f.elements[n].value;b.disabled=true;accSay('One moment…');
 try{
  if(f.dataset.acc==='password'){if(v('next')!==v('again')){accSay('The two new passwords are not the same.');return}await backend.changePassword(v('current'),v('next'));f.reset();accSay('Password changed ✓')}
  else if(f.dataset.acc==='recovery'){const c=await backend.newRecoveryCode(v('current'));f.reset();$('acc-code').textContent=c;backend.saveCode(c);accSay('Your new code is above and was downloaded. Keep it safe.')}
  else{if(v('sure').trim().toUpperCase()!=='DELETE'){accSay('Type DELETE to confirm.');return}await backend.deleteAccount(v('current'))}
 }catch(x){console.warn(x);accSay(x.code==='invalid_credentials'?'That is not your current password.':backend.friendly(x))}finally{b.disabled=false}});
$('out').onclick=async()=>{await flush();if(Object.keys(dirty).length&&!confirm('Some writing is not saved online yet. It will stay on this device until you sign in here again. Sign out anyway?'))return;await backend.signOut()};

Object.assign(dirty,backend.draft);
if(Object.keys(dirty).length)render();
pull();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});
addEventListener('online',()=>{pull();flush()});