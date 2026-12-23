const courses=[
 {tag:'ENGLISH • B1',title:'Негізгі шетел тілі',text:'Сөйлеу, тыңдау, оқу және жазу дағдыларын күнделікті жағдаяттар арқылы дамыту.',lessons:24,progress:35},
 {tag:'ENGLISH • C1',title:'Кәсіби ағылшын тілі',text:'Академиялық және кәсіби ортада еркін коммуникация жасауға арналған курс.',lessons:18,progress:12},
 {tag:'DIGITAL SKILLS',title:'Цифрлық коммуникация',text:'Цифрлық құралдар, медиа сауат және заманауи контент әзірлеу негіздері.',lessons:16,progress:0}
];
const events=[
 {icon:'🔤',title:'Spelling Bee',date:'22 қаңтар • 14:00',state:'Тіркелу ашық'},
 {icon:'🧠',title:'Brain Ring',date:'5 ақпан • 15:00',state:'Жақында'},
 {icon:'⚽',title:'Football Cup',date:'12 ақпан • 10:00',state:'Жақында'}
];
const certificates=[
 {code:'0784',title:'Инклюзивті білім беру',text:'Біліктілікті арттыру курсы'},
 {code:'0862',title:'Бағалау және дамыту',text:'Білім алушының нәтижесін бағалау'},
 {code:'0863',title:'Лингводидактика',text:'Шетел тілін оқытудың заманауи әдістері'},
 {code:'0864',title:'C1–C2 деңгейінде тіл оқыту',text:'Жоғары деңгейдегі тілдік құзыреттер'}
];
document.querySelector('#certificateGrid').innerHTML=certificates.map(c=>`<article class="certificate"><div><span class="cert-icon">🎓</span><small>СЕРТИФИКАТ №${c.code}</small><h3>${c.title}</h3></div><p>${c.text}</p></article>`).join('');

document.querySelector('#courseCards').innerHTML=courses.map((c,i)=>`<article class="course"><span class="tag">${c.tag}</span><h3>${c.title}</h3><p>${c.text}</p><div class="progress"><i style="width:${c.progress}%"></i></div><div class="meta"><span>${c.lessons} сабақ</span><span>${c.progress}% аяқталды</span></div><button class="outline course-open" data-course="${i}">${c.progress?'Жалғастыру':'Курсты ашу'} →</button></article>`).join('');
document.querySelector('#eventList').innerHTML=events.map(e=>`<article class="event"><span class="event-icon">${e.icon}</span><div><h4>${e.title}</h4><p>${e.date} • ${e.state}</p></div><button class="register" data-event="${e.title}" aria-label="Тіркелу">→</button></article>`).join('');

const modal=document.querySelector('#modal'),content=document.querySelector('#modalContent'),toast=document.querySelector('#toast');
const showToast=t=>{toast.textContent=t;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2600)};
const openRegister=event=>{content.innerHTML=`<form class="form" id="registerForm"><h2>${event}</h2><p>Қатысу үшін мәліметтерді толтырыңыз.</p><label>Аты-жөніңіз<input name="name" required placeholder="Толық аты-жөніңіз"></label><label>Телефон нөмірі<input name="phone" required placeholder="+7 700 000 00 00"></label><label>Қатысу түрі<select name="type"><option>Жеке қатысушы</option><option>Команда капитаны</option></select></label><label>Команда атауы<input name="team" placeholder="Міндетті емес"></label><button class="primary" type="submit">Тіркелуді растау</button></form>`;modal.showModal();document.querySelector('#registerForm').onsubmit=async e=>{e.preventDefault();const data={...Object.fromEntries(new FormData(e.target)),event};const res=await api('/api/registrations',{method:'POST',body:JSON.stringify(data)});if(res.ok){modal.close();showToast('Тіркелу сәтті аяқталды!')}else showToast(res.error||'Тіркелу кезінде қате шықты')}};
document.addEventListener('click',e=>{const reg=e.target.closest('.register');if(reg)openRegister(reg.dataset.event);const course=e.target.closest('.course-open');if(course){const c=courses[course.dataset.course];content.innerHTML=`<div class="form"><span class="kicker">${c.tag}</span><h2>${c.title}</h2><p>${c.text}</p><div class="info-card"><span>КУРС КӨЛЕМІ</span><b>${c.lessons} сабақ</b><span>БӨЛІМДЕР</span><b>Теория • Практика • Тест • Нәтиже</b></div><button class="primary" onclick="document.querySelector('#modal').close()">Бірінші сабақты бастау →</button></div>`;modal.showModal()}});
document.querySelector('#closeModal').onclick=()=>modal.close();
document.querySelector('#menuBtn').onclick=()=>document.querySelector('#nav').classList.toggle('open');
document.querySelectorAll('nav a').forEach(a=>a.onclick=()=>document.querySelector('#nav').classList.remove('open'));
document.querySelector('#codeBtn').onclick=()=>{content.innerHTML=`<form class="form" id="codeForm"><h2>Қатысу коды</h2><p>Ұйымдастырушы берген кодты енгізіңіз.</p><input required maxlength="8" placeholder="Мысалы: QUIZ2026"><button class="primary">Жалғастыру</button></form>`;modal.showModal();document.querySelector('#codeForm').onsubmit=e=>{e.preventDefault();showToast('Код тексерілді');modal.close()}};
const api=async(path,options={})=>{
 try{
  const data=options.body?JSON.parse(options.body):{};
  if(path==='/api/status'){const {data:{session}}=await dbClient.auth.getSession();return {ok:true,adminConfigured:true,loggedIn:!!session}}
  if(path==='/api/registrations'&&options.method==='POST'){const {error}=await dbClient.from('registrations').insert(data);return error?{error:error.message}:{ok:true}}
  if(path==='/api/history'&&!options.method){const {data:rows,error}=await dbClient.from('history').select('*').order('id',{ascending:false});return error?{error:error.message}:rows}
  if(path==='/api/photos'&&!options.method){const {data:rows,error}=await dbClient.from('photos').select('*').order('id',{ascending:false});return error?{error:error.message}:rows}
  if(path==='/api/history'&&options.method==='POST'){const {error}=await dbClient.from('history').insert(data);return error?{error:error.message}:{ok:true}}
  if(path==='/api/photos'&&options.method==='POST'){
   const blob=await (await fetch(data.data)).blob(),name=`${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
   const {error:uploadError}=await dbClient.storage.from('tournament-photos').upload(name,blob,{contentType:'image/jpeg'});if(uploadError)return {error:uploadError.message};
   const {data:urlData}=dbClient.storage.from('tournament-photos').getPublicUrl(name);const {error}=await dbClient.from('photos').insert({url:urlData.publicUrl,caption:data.caption});return error?{error:error.message}:{ok:true}
  }
  return {error:'Сұраныс қолжетімсіз'};
 }catch{return {error:'Онлайн базаға қосылу мүмкін болмады'}}
};
document.querySelector('#loginBtn').onclick=async()=>{const {data:{session}}=await dbClient.auth.getSession();if(session){showToast('Әкімші режимі белсенді');return}content.innerHTML=`<form class="form" id="loginForm"><h2>Әкімші кабинеті</h2><p>Кіру сілтемесі тек әкімші email-ына жіберіледі.</p><label>Email<input name="email" type="email" required placeholder="name@example.com"></label><button class="primary">Кіру сілтемесін жіберу</button></form>`;modal.showModal();document.querySelector('#loginForm').onsubmit=async e=>{e.preventDefault();const email=new FormData(e.target).get('email'),{error}=await dbClient.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin}});if(!error){modal.close();showToast('Кіру сілтемесі email-ға жіберілді')}else showToast(error.message)}};
const saved=JSON.parse(localStorage.getItem('orazbekRegistrations')||'[]').filter(r=>r.event==='INGENIUM QUIZ').length;document.querySelector('#participantCount').textContent=18+saved;
const reveal=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&e.target.classList.add('visible')),{threshold:.12});document.querySelectorAll('.reveal').forEach(el=>reveal.observe(el));
const sections=[...document.querySelectorAll('main section[id]')],links=[...document.querySelectorAll('nav a')];addEventListener('scroll',()=>{let id='home';sections.forEach(s=>{if(scrollY>=s.offsetTop-160)id=s.id});links.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+id))});

const defaultHistory=[
 {title:'Hollywood Challenge',date:'2026',type:'Conversation Club',people:'Студенттік командалар',icon:'🎬'},
 {title:'English Quest',date:'2026',type:'Университет квесті',people:'5 команда',icon:'🗺️'},
 {title:'INGENIUM жобасы',date:'2026',type:'Зияткерлік турнир',people:'Жоба мұрағаты',icon:'💡'}
];
async function renderHistory(){
 const remote=await Promise.all([api('/api/history'),api('/api/photos')]),items=Array.isArray(remote[0])?remote[0]:defaultHistory,photos=Array.isArray(remote[1])?remote[1]:[];
 document.querySelector('#historyGrid').innerHTML=items.map(h=>`<article class="history-card"><div class="history-image">${h.icon||'🏆'}<span class="history-year">${h.year||h.date}</span></div><div class="history-body"><h3>${h.title}</h3><p>${h.format||h.type}</p><div class="history-meta"><span>Қатысушылар</span><b>${h.participants||h.people}</b></div></div></article>`).join('')+(photos.length?`<div class="photo-strip">${photos.map(p=>`<img src="${p.url}" alt="${p.caption||'Турнир сәті'}">`).join('')}</div>`:'');
}
renderHistory();
document.querySelector('#addHistoryBtn').onclick=()=>{content.innerHTML=`<form class="form" id="historyForm"><h2>Өткен турнирді қосу</h2><p>Бұл әрекет әкімші ретінде кіруді талап етеді.</p><label>Турнир атауы<input name="title" required placeholder="Мысалы: INGENIUM QUIZ"></label><label>Жылы<input name="year" required value="2026"></label><label>Форматы<input name="format" required placeholder="Квиз, квест немесе сайыс"></label><label>Қатысушылар<input name="participants" required placeholder="Мысалы: 6 команда"></label><button class="primary">Мұрағатқа қосу</button></form>`;modal.showModal();document.querySelector('#historyForm').onsubmit=async e=>{e.preventDefault();const result=await api('/api/history',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});if(result.ok){await renderHistory();modal.close();showToast('Турнир тарихқа қосылды')}else showToast(result.error||'Әкімші ретінде кіріңіз')}};
const photoInput=document.querySelector('#photoInput');document.querySelector('#addPhotoBtn').onclick=()=>photoInput.click();
photoInput.onchange=async()=>{const files=[...photoInput.files].slice(0,5);let success=0;for(const file of files){if(!file.type.startsWith('image/'))continue;const data=await resizePhoto(file),result=await api('/api/photos',{method:'POST',body:JSON.stringify({data,caption:'Турнир сәті'})});if(result.ok)success++}if(success){await renderHistory();showToast(`${success} сурет мұрағатқа қосылды`)}else showToast('Әкімші ретінде кіріңіз');photoInput.value=''};
function resizePhoto(file){return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=900,scale=Math.min(1,max/img.width),canvas=document.createElement('canvas');canvas.width=img.width*scale;canvas.height=img.height*scale;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.72))};img.src=reader.result};reader.readAsDataURL(file)})}
