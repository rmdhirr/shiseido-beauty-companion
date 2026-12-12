let THREE=null, GLTFLoader=null, VRMLoaderPlugin=null, clock=null;
try {
  const [threeModule, loaderModule, vrmModule] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'), import('@pixiv/three-vrm')
  ]);
  THREE=threeModule; GLTFLoader=loaderModule.GLTFLoader; VRMLoaderPlugin=vrmModule.VRMLoaderPlugin; clock=new THREE.Clock();
} catch (error) {
  console.warn('3D libraries could not be loaded. The rest of the companion remains available.', error);
}

const main = document.getElementById('main');
const navEl = document.getElementById('topNav');
const xpEl = document.getElementById('topXp');
const toastEl = document.getElementById('toast');
const CATALOGUE = window.BEAUTY_CATALOGUE || [];
const MAKER_ORIGIN = 'https://avatars.somanyrooms.com';
const STORAGE_KEY = 'shiseidoBeautyCompanion.v2';
const DB_NAME = 'beauty-companion-local';
const DB_STORE = 'assets';

const defaults = {
  name: '', onboarded: false, avatarSetupDone: false, journey: 'both', page: 'home', xp: 0,
  answers: {}, quizDone: false, quizIndex: 0, avatarName: '', avatarSaved: false,
  look: 'harmony', palette: {h: 18, s: 37, l: 56, a: 100}, palettes: [], savedProducts: [],
  badges: [], visited: [], createdAt: new Date().toISOString()
};
let state = loadState();
let quizIndex = Number(state.quizIndex || 0);
let quizDraft = {...state.answers};
let productFilter = 'all';
let productSearch = '';
let currentVRM = null;
let savedAvatarFile = null;
let scene = null, renderer = null, camera = null, avatarGroup = null;
let renderLoop = null;
let popupMaker = null;
let toastTimer = null;

function loadState(){
  try { return {...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')}; }
  catch { return {...defaults}; }
}
function persist(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  updateTopbar();
}
function toast(message){
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toastEl.classList.remove('show'), 2700);
}
function esc(str=''){ return String(str).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function money(n){ return new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n); }
function setPage(page){
  state.page = page;
  if(!state.visited.includes(page)) state.visited.push(page);
  persist(); render();
  window.scrollTo({top:0,behavior:'smooth'});
}
function addXP(amount, reason){
  state.xp += amount;
  const badgeMap = [
    ['avatar','Muse Maker','🎭'],['quiz','Oracle Unlocked','🔮'],['palette','Colour Alchemist','🎨'],
    ['products','Curious Collector','🪞'],['share','Storyteller','✦']
  ];
  const key = reason === 'avatar' ? 'avatar' : reason === 'quiz' ? 'quiz' : reason === 'palette' ? 'palette' : reason === 'products' ? 'products' : reason === 'share' ? 'share' : '';
  if(key){ const badge=badgeMap.find(x=>x[0]===key); if(badge && !state.badges.includes(badge[1])) state.badges.push(badge[1]); }
  persist();
}
function updateTopbar(){
  xpEl.textContent = `✦ ${state.xp} XP`;
  const nav = [
    ['home','⌂','Home'],['avatar','♙','Avatar'],['quiz','✧','Fortune Quiz'],
    ['looks','◈','Lookbook'],['palette','◉','Palette Lab'],['products','▧','Product Cabinet'],['passport','✦','Passport']
  ];
  navEl.innerHTML = state.onboarded ? nav.map(([id,ico,label])=>`<button class="nav-btn ${state.page===id?'active':''}" data-page="${id}"><span class="ico">${ico}</span>${label}</button>`).join('') : '';
}
function header(title,desc,eyebrow='YOUR BEAUTY JOURNEY'){
  return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${desc}</p></div><span class="pill">✦ ${state.xp} BEAUTY POINTS</span></div>`;
}
function onboard(){
  return `<section class="page onboard-shell">
    <div class="onboard-copy"><div class="eyebrow">SHISEIDO BEAUTY COMPANION · #CantikGakHarusSama</div>
      <h1 class="serif">Your beauty.<br>In your own<br>orbit.</h1>
      <p>A playful little universe for exploring skincare, makeup, colour and self-expression — without being told to look like anyone else.</p>
      <div class="onboard-orbit"></div><div class="onboard-mini"><span>✦ No face scan</span><span>✦ No login</span><span>✦ Saved on this device</span></div>
    </div>
    <div class="panel onboard-form"><span class="onboard-step">01 / 03 · LET'S MEET</span><h2 class="section-title">What should we call you?</h2><p class="section-copy">Your name becomes part of your Beauty Passport. A nickname is perfect.</p>
      <form id="nameForm"><div class="field"><label for="displayName">Your name or nickname</label><input id="displayName" name="displayName" maxlength="24" placeholder="e.g. Dira" autocomplete="given-name" required value="${esc(state.name)}"></div>
      <button class="btn primary" type="submit">Meet your companion <span>→</span></button></form>
      <div class="privacy-box" style="margin-top:22px">Your profile is stored locally in this browser. No account, no face photo, no facial analysis. You can clear it any time.</div>
    </div></section>`;
}
function chooseJourney(){
  return `<section class="page">${header(`Lovely to meet you, ${esc(state.name)}.`, 'First, shape your little digital companion. Then choose the kind of beauty adventure you feel like exploring.','02 / 03 · MAKE IT YOURS')}
    <div class="avatar-layout">
      <div class="avatar-stage"><div class="stage-orbit"><i></i><i></i><i></i></div><span class="stage-label">YOUR COMPANION</span><canvas id="avatarCanvas" aria-label="3D avatar preview"></canvas><span class="stage-drag">A tiny preview · rotate by dragging</span></div>
      <div class="avatar-panel"><div class="panel avatar-info"><div class="status">Ready for your personal touch</div><h2>Let's make your avatar.</h2><p class="mini-note">Create a fully customisable 3D companion: tweak face and body shape, skin tone, hair, styling, clothes and makeup. The creator gives you proper 3D controls; your finished avatar comes straight back here.</p>
       <div class="avatar-quick"><div><b>3D</b>Humanoid model</div><div><b>CC0</b>Base assets</div><div><b>Local</b>No account</div></div>
       <div class="avatar-actions"><button class="btn primary" id="openAvatarMaker">✦ Open 3D Avatar Studio</button><button class="btn secondary" id="skipAvatar">I'll do this later</button></div>
       <p class="mini-note">The external studio is open source. Use its manual sliders and parts; its optional photo-based helper is not needed for this experience.</p>
      </div></div>
    </div>
    <div class="panel pad" style="margin-top:20px"><span class="onboard-step">03 / 03 · CHOOSE YOUR ADVENTURE</span><h2 class="section-title">What are we exploring today?</h2><p class="section-copy">Pick one — you can change this later.</p>
      <div class="grid three" id="journeyChoices">
        <button class="journey-card ${state.journey==='skincare'?'selected':''}" data-journey="skincare"><span class="symbol">🫧</span><h3>Skin Rituals</h3><p>Build a routine that fits your skin, environment and actual everyday life.</p><span class="corner"></span></button>
        <button class="journey-card ${state.journey==='makeup'?'selected':''}" data-journey="makeup"><span class="symbol">💄</span><h3>Makeup Playground</h3><p>Explore finishes, colour moods, creative contrast and personal style.</p><span class="corner"></span></button>
        <button class="journey-card ${state.journey==='both'?'selected':''}" data-journey="both"><span class="symbol">🌙</span><h3>The Whole Universe</h3><p>Mix skincare and makeup into a wider beauty story. The full experience!</p><span class="corner"></span></button>
      </div><div class="actions" style="margin-top:18px"><button class="btn primary" id="enterWorld">Enter my beauty universe →</button></div>
    </div></section>`;
}
function home(){
  const done = state.quizDone;
  return `<section class="page">${header(`Welcome back, ${esc(state.name)}.`, 'Your little beauty universe is ready. Pick up where you left off, or wander somewhere new.','YOUR PERSONAL BEAUTY UNIVERSE')}
   <div class="grid two">
    <div class="onboard-copy" style="min-height:320px;border-radius:28px"><div class="eyebrow">TODAY'S LITTLE REMINDER</div><h2 class="serif" style="font-size:clamp(2.4rem,4vw,4rem);margin:18px 0">You do not have to become a different shade to become more yourself.</h2><p>Explore your preferences, play with colour, and make a beauty story that feels like yours.</p></div>
    <div class="panel pad"><div class="eyebrow">YOUR PROGRESS</div><h2 class="section-title">A universe in progress</h2><div class="grid three" style="margin:18px 0"><div class="stat"><b>${state.xp}</b><span>Beauty points</span></div><div class="stat"><b>${state.badges.length}</b><span>Badges earned</span></div><div class="stat"><b>${state.quizDone?'100%':'—'}</b><span>Fortune quiz</span></div></div><div class="progress"><i style="width:${Math.min(100,state.xp/3)}%"></i></div><p class="mini-note">Earn points by exploring the studio, completing your quiz, saving palettes and collecting your beauty passport.</p>
      <div class="actions" style="margin-top:18px"><button class="btn primary" data-go="quiz">${done?'Revisit':'Begin'} the Fortune Quiz</button><button class="btn secondary" data-go="passport">Open my Passport</button></div>
    </div>
   </div>
   <h2 class="section-title" style="margin-top:26px">Choose your next little adventure</h2><div class="grid three" style="margin-top:15px">
    ${[['avatar','🎭','Avatar Studio','Mould your 3D companion.'],['quiz','🔮','Fortune Quiz','Discover the beauty story in your answers.'],['looks','🪄','Lookbook','Try Harmony or Opposites Attract.'],['palette','🎨','Palette Lab','Spin, tint and save your own colour worlds.'],['products','🪞','Product Cabinet','Browse real Shiseido product photography.'],['passport','✦','Beauty Passport','Your signature, badges and shareable card.']].map(([id,ic,t,d])=>`<button class="journey-card" data-go="${id}"><span class="symbol">${ic}</span><h3>${t}</h3><p>${d}</p><span class="corner"></span></button>`).join('')}
   </div></section>`;
}

const questions = [
 {id:'skinFeel',group:'SKIN NOTES',title:'If your skin had a weather forecast, what would it be?',desc:'No right answers. Think about how it behaves most days, not how it looks in one mirror moment.',multi:false,when:['skincare','both'],opts:[['☀️','Mostly sunny','Comfortable, balanced and fairly predictable.'],['🏜️','Desert afternoon','Often feels tight, flaky or thirsty.'],['🌧️','Monsoon season','Gets shiny or oily through the day.'],['🌦️','Four seasons in one day','Some areas feel dry while others get oily.'],['🌫️','A little mysterious','Changes a lot or I am not quite sure.']]},
 {id:'skinMoments',group:'SKIN NOTES',title:'What has been showing up on your skin lately?',desc:'Choose every detail you want your routine to pay attention to. You can skip anything.',multi:true,when:['skincare','both'],opts:[['💧','Dehydration','Tightness or a thirsty feeling.'],['🫧','Breakouts','Occasional or frequent blemishes.'],['🌹','Redness','Flushes or visible sensitivity.'],['🪞','Texture','Uneven feel, bumps or rough patches.'],['🌙','Dark spots','Post-blemish marks or uneven-looking tone.'],['✨','Dull-looking days','I want a fresher-looking finish.'],['🧴','Nothing specific','I am here for consistency and care.']]},
 {id:'routineReality',group:'LIFE & RITUAL',title:'How much time does real life leave you for skincare?',desc:'Let us build around your actual routine, not a 12-step fantasy you abandon by Thursday.',multi:false,when:['skincare','both'],opts:[['⚡','Two minutes, please','Quick and uncomplicated.'],['☕','A slow morning','I enjoy a few thoughtful steps.'],['🌙','Night ritual person','I prefer doing more in the evening.'],['🧪','Let me experiment','I like exploring products and textures.']]},
 {id:'environment',group:'LIFE & RITUAL',title:'Where does your day usually happen?',desc:'Your environment can influence what feels comfortable. Select the closest fit.',multi:false,when:['skincare','both'],opts:[['🏙️','City life','Commutes, traffic, indoor air and AC.'],['🌿','Mostly outdoors','Sun, humidity, heat or lots of movement.'],['🖥️','Mostly indoors','Screens, air conditioning and long desk hours.'],['🧳','Always moving','A mix of places, weather and schedules.']]},
 {id:'suncare',group:'LIFE & RITUAL',title:'How often do you remember sun protection?',desc:'This is a routine check-in, not a judgement. Pick what actually happens.',multi:false,when:['skincare','both'],opts:[['🌞','Most days','Part of my usual routine.'],['🌤️','When I remember','I am trying to be more consistent.'],['☁️','Only on sunny days','Still learning the habit.'],['🫣','I forget a lot','A simple reminder would help.']]},
 {id:'skinGoal',group:'SKIN INTENTIONS',title:'What would you like your skincare routine to help you prioritise?',desc:'Choose the experience you want more of. This is preference matching, not a promise of clinical results.',multi:true,when:['skincare','both'],opts:[['💦','Comfort and hydration','A less tight, more comfortable feeling.'],['🌿','A calmer-feeling routine','Fewer steps and gentle-feeling textures.'],['☀️','Daily sun-care consistency','Make the everyday habit easier to remember.'],['🫧','A fresh, clean finish','A cleansing ritual that feels right.'],['✨','A more radiant-looking finish','A fresh-looking, cared-for appearance.'],['🪞','Keep it simple','I want a routine I can realistically repeat.']]},
 {id:'textureLove',group:'SKIN INTENTIONS',title:'Which product texture would you reach for first?',desc:'Texture can make a routine feel like a treat — or a chore. What do you naturally enjoy?',multi:false,when:['skincare','both'],opts:[['🫧','Light gel','Fresh and quick to settle.'],['🥛','Creamy and cushiony','Comforting, soft and moisturising-feeling.'],['💧','Watery essence','Fluid layers and a light touch.'],['🪶','Silky serum','A focused step with a smooth feel.'],['🌱','No strong preference','I care more about the routine fitting my day.']]},
 {id:'makeupFrequency',group:'MAKEUP PERSONALITY',title:'How often does makeup join your day?',desc:'This helps keep suggestions at the level you actually want to play with.',multi:false,when:['makeup','both'],opts:[['🌱','Almost never','I am curious but very new to it.'],['☕','A few days a week','I like a little routine.'],['✨','Most days','Makeup is part of how I get ready.'],['🎭','When the mood strikes','I like creative looks and special moments.']]},
 {id:'makeupFocus',group:'MAKEUP PERSONALITY',title:'Which part of a look do you love playing with most?',desc:'Pick the feature that tends to get your attention first.',multi:false,when:['makeup','both'],opts:[['🪞','Base and complexion','Skin-like finish, foundation and concealer.'],['🌸','Cheeks','Blush, colour and glow.'],['👁️','Eyes','Liner, shadow and definition.'],['💋','Lips','Colour, shape and finish.'],['🎨','The whole composition','I enjoy balancing all the details.']]},
 {id:'makeupMood',group:'MAKEUP PERSONALITY',title:'Your makeup mood walks into a room before you do…',desc:'Which energy feels the most like you right now?',multi:false,when:['makeup','both'],opts:[['🕊️','Quietly polished','Soft definition, fresh skin, easy elegance.'],['🔥','Main character energy','Bold, expressive and unapologetic.'],['🌸','Romantic daydream','Blush, softness, shimmer and warmth.'],['🪩','Creative chaos','Unexpected colour, texture and contrast.'],['🖤','Minimal but intentional','A few precise details, nothing extra.']]},
 {id:'finish',group:'MAKEUP PERSONALITY',title:'Choose the finish you want to see in the mirror.',desc:'This is about the effect you enjoy — not a rule for your skin.',multi:false,when:['makeup','both'],opts:[['💦','Dewy','Fresh, luminous, skin-like glow.'],['🧊','Soft matte','Diffused and velvety.'],['🪞','Radiant','A polished, light-catching finish.'],['🌫️','Satin','Somewhere between glow and matte.'],['🎭','It depends','I like changing it up.']]},
 {id:'colourStory',group:'COLOUR & EXPRESSION',title:'What kind of colour story makes you curious?',desc:'Choose the palette you would happily play with, even if it is outside your comfort zone.',multi:false,when:['makeup','both'],opts:[['🍑','Warm and sunlit','Peach, terracotta, bronze and honey.'],['🫐','Cool and dreamy','Berry, mauve, plum and soft blue.'],['🌱','Earthy and grounded','Olive, cocoa, muted rose and sand.'],['💎','High contrast','Electric accents, deep tones and opposites.'],['🌈','All of the above','My taste refuses to sit still.']]},
 {id:'beautyBoundary',group:'THE INNER MIRROR',title:'What do you wish beauty conversations would stop telling people?',desc:'This one is personal. Pick the message you would happily retire.',multi:false,when:['skincare','makeup','both'],opts:[['🤎','That lighter is automatically better','Skin tone should never be a beauty ranking.'],['📏','That there is one correct face','Features do not need to fit one template.'],['⏳','That everyone needs to look younger','Age is not a flaw to erase.'],['🛍️','That buying more makes you enough','Care is not measured by a shopping basket.'],['🪞','That other people get to define beauty','I want room to define it for myself.']]},
 {id:'confidence',group:'THE INNER MIRROR',title:'When do you feel most like yourself?',desc:'Pick the moment you want your Beauty Signature to celebrate.',multi:false,when:['skincare','makeup','both'],opts:[['🌻','When I feel comfortable','I am at ease in my own skin.'],['🎨','When I am experimenting','Play is part of my identity.'],['🧘','When things feel simple','Less pressure, more room to breathe.'],['✨','When I express something','My look tells a story.'],['🤝','When I feel understood','I can show up without performing.']]},
 {id:'signatureWord',group:'THE FINAL ORACLE',title:'Choose one word to seal your Beauty Signature.',desc:'Trust your instinct. The first word that feels right is often the most interesting.',multi:false,when:['skincare','makeup','both'],opts:[['🌊','Fluid','I get to change.'],['🌞','Radiant','I do not need permission to shine.'],['🌿','Grounded','I want beauty to feel like care.'],['⚡','Unscripted','I make my own combinations.'],['🌙','Softly powerful','Gentle does not mean small.']]}
];
function activeQuestions(){return questions.filter(q=>q.when.includes(state.journey));}
function renderQuiz(){
 const qs=activeQuestions(); const q=qs[quizIndex];
 if(!q) return renderFortune();
 const selected = quizDraft[q.id] || (q.multi?[]:'');
 const pct = Math.round((quizIndex/qs.length)*100);
 return `<section class="page">${header('A little fortune, written by you.', 'Answer a few playful questions. There is no diagnosis, beauty score or right result — the story comes from your own preferences.','THE BEAUTY ORACLE')}
  <div class="quiz-shell"><div class="quiz-main"><div class="quiz-head"><span class="pill">CARD ${quizIndex+1} OF ${qs.length}</span><div style="width:min(270px,55%)"><div class="progress"><i style="width:${pct}%"></i></div></div></div>
    <div class="quiz-card"><article class="quiz-face"><div class="quiz-kicker">✧ ${q.group}</div><h2>${q.title}</h2><p>${q.desc}</p><div class="answer-grid">${q.opts.map(([ic,label,sub])=>{const is=q.multi?selected.includes(label):selected===label;return `<button class="answer-tile ${is?'selected':''}" data-answer="${esc(label)}" data-multi="${q.multi}"><span class="answer-icon">${ic}</span><span><b>${label}</b><br><span class="small muted">${sub}</span></span></button>`}).join('')}</div>
      <div class="quiz-foot"><button class="btn ghost" id="quizBack" ${quizIndex===0?'disabled':''}>← Back</button><div class="actions"><span class="small muted">${q.multi?'Choose as many as you like.':'Choose one that feels closest.'}</span><button class="btn primary" id="quizNext" ${!selected || (Array.isArray(selected)&&!selected.length)?'disabled':''}>${quizIndex===qs.length-1?'Reveal my fortune':'Next card →'}</button></div></div>
    </article></div>
  </div><aside class="quiz-aside"><div class="oracle-side"><div class="eyebrow">THE ORACLE IS LISTENING</div><strong>Not a verdict.<br>A reflection.</strong><p>Your result is a playful style profile based on the answers you choose. Your skin tone is never scored, ranked or treated as something to fix.</p><div style="font-size:2rem;margin-top:12px">✦ ☾ ✧</div></div><div class="panel xp-box"><div class="xp-top"><span>QUEST PROGRESS</span><span>${quizIndex}/${qs.length}</span></div><div class="progress xp-bar"><i style="width:${pct}%"></i></div><p class="mini-note">Complete the cards to unlock your Beauty Signature and earn 120 points.</p></div><div class="quiz-micro">💌 Little note: your answers stay on this device. Skip anything that feels too personal.</div></aside></div></section>`;
}
function scoreSignature(){
 const a=quizDraft;
 if(a.makeupMood==='Creative chaos'||a.signatureWord==='Unscripted'||a.colourStory==='High contrast') return ['The Contrast Artist','You find joy in unexpected combinations. Your beauty language is expressive, curious and gloriously yours.','🎨'];
 if(a.makeupMood==='Romantic daydream'||a.signatureWord==='Softly powerful'||a.colourStory==='Cool and dreamy') return ['The Bold Romantic','You balance softness with intention. You enjoy warmth, story and expressive details without losing your own edge.','🌹'];
 if(a.makeupMood==='Quietly polished'||a.makeupMood==='Minimal but intentional') return ['The Timeless Minimalist','You like details that feel considered and effortless. Your signature is clarity, intention and a little quiet confidence.','🕊️'];
 if(a.skinFeel==='Desert afternoon'||a.routineReality==='A slow morning'||a.signatureWord==='Grounded') return ['The Dewy Explorer','You are drawn to comfort, care and discovery. You make room for little rituals that feel good in real life.','💧'];
 return ['The Soft Classic','You appreciate balance, flexibility and personal touches. Your beauty story can be gentle one day and unexpected the next.','✨'];
}
function renderFortune(){
 const [name,desc,icon]=scoreSignature();
 return `<section class="page">${header('The cards have been listening…', 'Your Beauty Signature is a reflection of your preferences — not a label you have to live up to.','THE FINAL ORACLE')}
  <div class="panel pad" style="text-align:center"><div class="eyebrow">✧ TAP TO TURN YOUR CARD ✧</div><div class="fortune-wrap"><div class="fortune-card" id="fortuneCard"><div class="fortune-face fortune-back"><div class="seal">✦</div><div class="eyebrow" style="color:#f2d7ca">YOUR BEAUTY SIGNATURE</div><h2 class="serif">A story is waiting.</h2><p>One little turn. Your own words. Your own orbit.</p></div><div class="fortune-face fortune-front"><div class="seal">${icon}</div><div class="eyebrow">YOUR BEAUTY SIGNATURE</div><div class="sig-name">${name}</div><p>${desc}</p><span class="pill">NOT A BEAUTY RANKING</span></div></div></div>
   <div class="actions" style="justify-content:center"><button class="btn primary" id="turnCard">Turn my card ✦</button><button class="btn secondary" id="acceptFortune">Save my signature →</button><button class="btn light" id="retakeQuiz">Retake quiz</button></div>
  </div></section>`;
}
function avatarPage(){
 return `<section class="page">${header('Your companion, your rules.', 'Customise a real 3D humanoid model in the external open-source studio. Bring the finished VRM back here to keep it in your browser.','AVATAR STUDIO')}
  <div class="avatar-layout"><div class="avatar-stage"><div class="stage-orbit"><i></i><i></i><i></i></div><span class="stage-label">${state.avatarSaved?'YOUR SAVED COMPANION':'3D PREVIEW'}</span><canvas id="avatarCanvas" aria-label="3D avatar preview"></canvas><span class="stage-drag">Drag to rotate · scroll to zoom</span></div>
   <div class="avatar-panel"><div class="panel avatar-info"><div class="status">${state.avatarSaved?'Your avatar is saved on this device':'Ready for the sculpting room'}</div><h2>${esc(state.avatarName||state.name+'\'s companion')}</h2><p class="mini-note">Shape facial features and body proportions, choose skin and eye colour, hair, brows, outfits and makeup. The model supports humanoid bones, expressions, blinking and hair sway.</p>
     <div class="avatar-quick"><div><b>CC0</b>Avatar assets</div><div><b>VRM</b>Portable model</div><div><b>Local</b>Private storage</div></div>
     <div class="avatar-actions"><button class="btn primary" id="openAvatarMaker">${state.avatarSaved?'✦ Edit my 3D avatar':'✦ Create my 3D avatar'}</button><button class="btn secondary" id="avatarSurprise">Surprise me with a style idea</button><button class="btn light" id="deleteAvatar" ${state.avatarSaved?'':'disabled'}>Remove saved avatar</button></div>
     <p class="mini-note">The external creator opens in a popup and returns the VRM directly through browser messaging. It has an optional photo helper; skip that feature and use manual controls to keep this experience photo-free.</p>
   </div><div class="panel pad"><h3 class="section-title">What is saved?</h3><p class="mini-note">Your profile, quiz, palettes and progress live in localStorage. The 3D avatar file lives in IndexedDB. Nothing is uploaded to a Beauty Companion server.</p></div></div></div></section>`;
}
function looksPage(){
 const h = state.look==='harmony';
 return `<section class="page">${header('Two moods. No rules.', 'Choose a look direction. Harmony builds a cohesive mood; Opposites Attract makes room for playful contrast. Neither is better.','THE LOOKBOOK')}
  <div class="look-grid"><article class="look-card ${h?'selected':''}" data-look="harmony"><div class="look-art"><div class="orb"></div><div class="ribbon"></div></div><h3>Harmony</h3><p>A cohesive colour story, related tones and gentle transitions. Think of it as a visual melody.</p><div class="color-chips"><i style="background:#9f6b48"></i><i style="background:#d4a27f"></i><i style="background:#884a60"></i><i style="background:#e8c5b8"></i></div></article>
  <article class="look-card ${!h?'selected':''}" data-look="contrast"><div class="look-art contrast"><div class="orb"></div><div class="ribbon"></div></div><h3>Opposites Attract</h3><p>Unexpected pairings, contrasting temperatures and brave colour play. A little visual plot twist.</p><div class="color-chips"><i style="background:#464678"></i><i style="background:#d34f7c"></i><i style="background:#1f4550"></i><i style="background:#d6c8ea"></i></div></article></div>
  <div class="panel pad" style="margin-top:19px"><h2 class="section-title">Your lookbook notes</h2><p class="section-copy">Based on your chosen direction and answers — not on a score for your complexion.</p><div class="grid two"><div class="soft-panel"><b>${h?'A connected colour story':'A delightful clash'}</b><p class="mini-note">${h?'Try related undertones, a balanced finish and one accent that ties the look together.':'Pair warm and cool notes, matte and sheen, or a soft base with one surprising feature.'}</p></div><div class="soft-panel"><b>Your palette is the playground</b><p class="mini-note">Open Palette Lab to adjust hue, saturation, lightness and transparency, then save the colour story.</p><button class="btn secondary" data-go="palette">Open Palette Lab →</button></div></div></div></section>`;
}
function hsl(h,s,l,a=1){return `hsla(${h},${s}%,${l}%,${a})`;}
function palettePage(){
 const p=state.palette; const color=hsl(p.h,p.s,p.l,p.a/100);
 const saved=state.palettes||[];
 return `<section class="page">${header('Spin your own colour universe.', 'Rotate hue, darken or lighten, pull saturation up or down, and control alpha. The colour is a creative tool — never a skin-tone correction.','PALETTE LAB')}
  <div class="palette-layout"><div class="panel wheel-card"><div class="eyebrow">YOUR CURRENT COLOUR</div><div class="color-wheel" id="colorWheel" style="background:conic-gradient(from ${p.h}deg,#ef4444,#eab308,#22c55e,#06b6d4,#3b82f6,#8b5cf6,#ec4899,#ef4444);animation-duration:${Math.max(8,40-p.s/3)}s"></div><div style="text-align:center"><b style="font:1.5rem Georgia;color:var(--wine)">${color.toUpperCase()}</b><p class="mini-note">HSL ${Math.round(p.h)}° · ${Math.round(p.s)}% · ${Math.round(p.l)}% · Alpha ${Math.round(p.a)}%</p></div><div class="palette-preview"><i style="background:${hsl(p.h,p.s,p.l,p.a/100)}"></i><i style="background:${hsl((p.h+28)%360,p.s,Math.min(90,p.l+13),p.a/100)}"></i><i style="background:${hsl((p.h+180)%360,p.s,Math.max(10,p.l-12),p.a/100)}"></i><i style="background:${hsl((p.h+330)%360,Math.min(100,p.s+12),Math.min(90,p.l+5),p.a/100)}"></i></div><div class="actions"><button class="btn primary" id="rotatePalette">↻ Rotate colour +30°</button><button class="btn secondary" id="randomPalette">Surprise palette ✦</button></div></div>
   <div class="panel palette-sliders"><div class="eyebrow">FINE-TUNE THE FORMULA</div><h2 class="section-title">Make it yours.</h2><p class="section-copy">Four controls, endless little variations.</p>
    ${[['h','Hue / rotation',0,359,'°'],['s','Saturation',0,100,'%'],['l','Lightness',0,100,'%'],['a','Alpha / opacity',0,100,'%']].map(([k,l,min,max,u])=>`<label class="range-row"><span>${l}</span><input type="range" min="${min}" max="${max}" value="${p[k]}" data-palette="${k}"><output>${p[k]}${u}</output></label>`).join('')}
    <div class="actions" style="margin-top:22px"><button class="btn primary" id="savePalette">Save this colour story</button><button class="btn light" id="resetPalette">Reset</button></div>
    <div style="margin-top:22px"><b class="small">Saved colour stories</b><div style="margin-top:8px">${saved.length?saved.map((x,i)=>`<button class="saved-palette" data-saved-palette="${i}"><i style="background:${hsl(x.h,x.s,x.l,x.a/100)}"></i>${esc(x.name||'Palette '+(i+1))}</button>`).join(''):'<span class="mini-note">No saved palettes yet. Save one you love.</span>'}</div></div>
   </div></div></section>`;
}
function productCards(items=null){
 let list=items ? [...items] : CATALOGUE.filter(p=> productFilter==='all'||p.category===productFilter);
 if(productSearch) list=list.filter(p=>`${p.name} ${p.description} ${p.tags.join(' ')}`.toLowerCase().includes(productSearch.toLowerCase()));
 return list.map(p=>`<article class="product-card"><div class="product-image"><img src="${esc(p.image)}" alt="${esc(p.name)} product photography" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"><div class="img-missing">${esc(p.name)}</div><span class="pill" style="position:absolute;left:8px;top:8px">${p.category==='makeup'?'MAKEUP':'SKINCARE'}</span></div><h3>${esc(p.name)}</h3><div class="meta">${esc(p.size||'')} ${p.shades?`· ${p.shades} shades listed`:''}</div><div class="price">${money(p.price)}</div><p class="mini-note">${esc(p.description)}</p><div class="actions"><a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">View product ↗</a><button class="btn secondary" data-save-product="${p.id}">${state.savedProducts.includes(p.id)?'Saved ✓':'♡ Save'}</button></div><a class="source-link" href="${esc(p.imageSource)}" target="_blank" rel="noopener">Photo source ↗</a></article>`).join('');
}
function recommendProducts(){
 const a=state.answers||{}; const scored=CATALOGUE.map(p=>{let score=0;const tags=p.tags||[];
  const add=(tag,n=3)=>{if(tags.includes(tag))score+=n;};
  if(a.skinFeel==='Desert afternoon'||(a.skinMoments||[]).includes('Dehydration'))add('hydration',5);
  if(a.suncare&&a.suncare!=='Most days')add('sun-care',6);
  if(a.skinGoal?.includes('Daily sun-care consistency'))add('sun-care',5);
  if(a.skinGoal?.includes('Comfort and hydration'))add('hydration',4);
  if(a.skinGoal?.includes('A fresh, clean finish'))add('cleanse',4);
  if(a.textureLove==='Watery essence')add('essence',4);
  if(a.textureLove==='Silky serum')add('serum',4);
  if(a.textureLove==='Creamy and cushiony')add('hydration',3);
  if(a.routineReality==='Two minutes, please'){add('sun-care',2);add('cleanse',2);}
  if(a.finish==='Dewy')add('glow',5);
  if(a.finish==='Soft matte')add('matte',5);
  if(a.finish==='Radiant')add('radiant',5);
  if(a.colourStory==='High contrast')add('contrast',5);
  if(a.makeupMood==='Creative chaos')add('contrast',4);
  if(a.makeupFocus==='Lips')add('lips',6);
  if(a.makeupFocus==='Cheeks')add('cheek',6);
  if(a.makeupFocus==='Base and complexion'){add('foundation',5);add('base',4);}
  if(a.makeupFocus==='Eyes')add('makeup',1);
  if(p.category==='skincare'&&['skincare','both'].includes(state.journey))score+=1;
  if(p.category==='makeup'&&['makeup','both'].includes(state.journey))score+=1;
  return {p,score};}).sort((x,y)=>y.score-x.score);
 return scored.slice(0,4).map(x=>x.p);
}
function productsPage(){
 return `<section class="page">${header('A cabinet of curious things.', 'Browse products in the retailer snapshot and open the original listing for details. Prices are snapshots, not live stock or official Shiseido inventory.','PRODUCT CABINET')}
   <div class="privacy-box">Product photos are real product-packshot images linked to their source pages. The photos come from Shiseido regional sites and third-party retailers; they are not represented as brand-approved campaign assets.</div>
   ${state.quizDone?`<div class="panel pad" style="margin-top:18px"><div class="eyebrow">MATCHED FROM YOUR ANSWERS · RULE-BASED</div><h2 class="section-title">A few things to explore</h2><p class="section-copy">These are catalogue matches based on preferences you selected — not a skin diagnosis, ingredient-safety check or shade recommendation.</p><div class="product-grid">${productCards(recommendProducts())}</div></div>`:`<div class="panel pad" style="margin-top:18px"><h2 class="section-title">Want suggestions based on your preferences?</h2><p class="section-copy">Take the Fortune Quiz first. Its transparent rule-based matching uses your selected routine and style preferences.</p><button class="btn secondary" data-go="quiz">Open the Fortune Quiz →</button></div>`}
   <div class="catalogue-bar"><div class="filter-tabs"><button class="filter-tab ${productFilter==='all'?'active':''}" data-filter="all">All</button><button class="filter-tab ${productFilter==='skincare'?'active':''}" data-filter="skincare">Skincare</button><button class="filter-tab ${productFilter==='makeup'?'active':''}" data-filter="makeup">Makeup</button></div><input class="searchbox" id="productSearch" placeholder="Search the cabinet…" value="${esc(productSearch)}"></div>
   <div class="product-grid" id="productGrid">${productCards()}</div>
   <p class="mini-note" style="margin-top:18px">Retailer catalogue reference: Sephora Indonesia Shiseido listing. Direct image sources are credited on each card. Confirm current price, availability and usage rights before any public/commercial launch.</p>
  </section>`;
}
function passportPage(){
 const [sig,desc,icon]=scoreSignature();
 const earned=['Muse Maker','Oracle Unlocked','Colour Alchemist','Curious Collector','Storyteller'];
 return `<section class="page">${header('Your Beauty Passport.', 'A little record of the choices you made, the things you explored and the story you want to tell.','YOUR PERSONAL PASSPORT')}
  <div class="passport-grid"><div class="passport-art" id="passportCard"><span class="passport-stamp">SHISEIDO BEAUTY COMPANION</span><h2 class="serif">${esc(state.name)}'s<br>Beauty Universe</h2><div class="passport-avatar"><canvas id="passportCanvas"></canvas></div><div style="position:relative;z-index:2"><div class="eyebrow" style="color:#f2d4ca">YOUR SIGNATURE</div><h2 style="margin:5px 0">${state.quizDone?sig:'Your story is still unfolding'}</h2><p>${state.quizDone?desc:'Try the Fortune Quiz to reveal a playful Beauty Signature built from your own answers.'}</p><span class="passport-stamp">#CantikGakHarusSama</span></div></div>
   <div class="panel passport-info"><div class="eyebrow">YOUR PROGRESS</div><h3>${state.quizDone?icon+' '+sig:'A blank page, full of possibility'}</h3><p class="mini-note">${state.quizDone?'Your signature is a reflection of your preferences, not a label or a beauty standard.':'Your Beauty Passport becomes more personal as you explore.'}</p><div class="grid three" style="margin:16px 0"><div class="stat"><b>${state.xp}</b><span>Beauty points</span></div><div class="stat"><b>${state.badges.length}</b><span>Badges</span></div><div class="stat"><b>${state.savedProducts.length}</b><span>Saved picks</span></div></div><b class="small">Achievements</b><div class="badge-row">${earned.map((b,i)=>`<span class="achievement ${state.badges.includes(b)?'':'locked'}">${state.badges.includes(b)?'✦':'◇'} ${b}</span>`).join('')}</div>
   <div class="actions" style="margin-top:18px"><button class="btn primary" id="downloadCard">Download PNG card</button><button class="btn secondary" id="downloadVideo">Create short video</button></div><p class="mini-note">PNG is a static share card. The short video export is WebM where supported by your browser (not MP4). It is generated locally and not uploaded.</p>
   <div class="privacy-box" style="margin-top:18px"><b>Local-first privacy.</b> Your profile, answers, saved picks and palettes are kept in this browser. The avatar file is kept in IndexedDB. Do not clear site data if you want to keep them. The clear-data button removes this local profile and saved avatar.</div><div class="actions" style="margin-top:18px"><button class="btn light" id="clearData">Clear all my local data</button></div>
   </div></div></section>`;
}
function render(){
 updateTopbar();
 if(!state.name){ main.innerHTML=onboard(); }
 else if(!state.avatarSetupDone){ main.innerHTML=chooseJourney(); initScene('avatarCanvas'); }
 else {
   const page=state.page||'home';
   const map={home,avatar:avatarPage,quiz:()=>state.quizDone && quizIndex>=activeQuestions().length ? renderFortune() : renderQuiz(),looks:looksPage,palette:palettePage,products:productsPage,passport:passportPage};
   main.innerHTML=(map[page]||home)();
   if(page==='avatar') initScene('avatarCanvas');
   if(page==='passport') initScene('passportCanvas',true);
 }
}

// -- 3D companion preview ----------------------------------------------------------------------
function initScene(canvasId, compact=false){
 const canvas=document.getElementById(canvasId); if(!canvas) return;
 if(!THREE){canvas.outerHTML='<div class="mini-note" style="padding:45px;text-align:center">The 3D preview needs an internet connection to load its rendering library. You can still explore the menus and open the Avatar Studio.</div>';return;}
 if(renderer){ try{renderer.dispose();}catch{} renderer=null; }
 try{
   renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
   renderer.setSize(canvas.clientWidth||360,canvas.clientHeight||360,false);
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   scene=new THREE.Scene();
   camera=new THREE.PerspectiveCamera(32,(canvas.clientWidth||360)/(canvas.clientHeight||360),.1,100);
   camera.position.set(0,1.25,4.2);
   scene.add(new THREE.HemisphereLight(0xfff1e9,0x604050,2.0));
   const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(2,4,3);scene.add(key);
   const fill=new THREE.DirectionalLight(0xe8b8b2,1.0);fill.position.set(-3,2,-2);scene.add(fill);
   avatarGroup=new THREE.Group();scene.add(avatarGroup);
   if(savedAvatarFile){ loadVRMIntoScene(savedAvatarFile).catch(e=>console.warn('Could not restore 3D avatar',e)); }
   else drawPlaceholder(avatarGroup);
   let down=false,lastX=0;
   canvas.addEventListener('pointerdown',e=>{down=true;lastX=e.clientX;canvas.setPointerCapture?.(e.pointerId)});
   canvas.addEventListener('pointerup',()=>down=false);
   canvas.addEventListener('pointermove',e=>{if(down&&avatarGroup){avatarGroup.rotation.y+=(e.clientX-lastX)*.012;lastX=e.clientX;}});
   canvas.addEventListener('wheel',e=>{if(camera){camera.position.z=Math.max(2.8,Math.min(6,camera.position.z+e.deltaY*.002));}},{passive:true});
   const resize=()=>{if(!renderer||!camera||!canvas.isConnected)return;const w=canvas.clientWidth||360,h=canvas.clientHeight||360;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
   const ro=new ResizeObserver(resize);ro.observe(canvas);
   if(renderLoop) cancelAnimationFrame(renderLoop);
   const tick=()=>{if(!renderer||!canvas.isConnected)return;const dt=clock.getDelta();if(currentVRM&&currentVRM.update)currentVRM.update(dt);if(avatarGroup&&!down){avatarGroup.rotation.y+=.0018;}renderer.render(scene,camera);renderLoop=requestAnimationFrame(tick);};tick();
 }catch(e){console.warn('3D preview unavailable',e);canvas.outerHTML='<div class="mini-note" style="padding:45px;text-align:center">3D preview needs WebGL. You can still open the Avatar Studio and save your model.</div>';}
}
function drawPlaceholder(group){
 // Stylised 3D mannequin while the user has not imported her own VRM model.
 const skin=new THREE.MeshStandardMaterial({color:0xb87962,roughness:.72});
 const dark=new THREE.MeshStandardMaterial({color:0x38252a,roughness:.65});
 const blush=new THREE.MeshStandardMaterial({color:0xc77b78,roughness:.8});
 const dress=new THREE.MeshStandardMaterial({color:0x7d4058,roughness:.65});
 const sphere=(r,x,y,z,mat,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,32,24),mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);group.add(m);return m;};
 sphere(.39,0,1.52,0,skin,1,.92,.8);sphere(.35,0,1.72,-.06,dark,1.05,.65,.8); // hair cap
 sphere(.06,-.14,1.56,.31,dark,.7,1,1);sphere(.06,.14,1.56,.31,dark,.7,1,1);
 sphere(.035,-.13,1.58,.37,new THREE.MeshStandardMaterial({color:0x3c2730}));sphere(.035,.13,1.58,.37,new THREE.MeshStandardMaterial({color:0x3c2730}));
 sphere(.08,-.25,1.43,.25,blush,.6,.55,.35);sphere(.08,.25,1.43,.25,blush,.6,.55,.35);
 sphere(.43,0,.9,0,dress,1,.95,.62);sphere(.16,0,1.22,0,skin,.75,1.1,.75);
 sphere(.12,-.53,.95,0,skin,.65,2.2,.7);sphere(.12,.53,.95,0,skin,.65,2.2,.7);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(1.2,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22}));floor.rotation.x=-Math.PI/2;floor.position.y=.03;group.add(floor);
 group.position.y=-.15;
}
async function loadVRMIntoScene(file){
 if(!THREE||!GLTFLoader||!VRMLoaderPlugin||!scene||!avatarGroup)return;
 const loader=new GLTFLoader();loader.register(parser=>new VRMLoaderPlugin(parser));
 const buffer=file instanceof Blob?await file.arrayBuffer():file;
 const gltf=await loader.parseAsync(buffer,'');
 const vrm=gltf.userData.vrm;
 if(!vrm) throw new Error('This file is not a VRM avatar.');
 if(avatarGroup) scene.remove(avatarGroup);
 avatarGroup=vrm.scene;scene.add(avatarGroup);currentVRM=vrm;
 avatarGroup.position.set(0,-.95,0);
 const box=new THREE.Box3().setFromObject(avatarGroup);const size=box.getSize(new THREE.Vector3());
 const scale=2.25/Math.max(size.y,1);avatarGroup.scale.setScalar(scale);
 const center=box.getCenter(new THREE.Vector3());avatarGroup.position.x=-center.x*scale;avatarGroup.position.y=-box.min.y*scale-.05;avatarGroup.position.z=-center.z*scale;
 camera.position.set(0,size.y*scale*.57,Math.max(3.2,size.y*scale*2.0));camera.lookAt(0,size.y*scale*.48,0);
}

// -- VRM avatar editor integration -------------------------------------------------------------
function openMaker(){
 const url=`${MAKER_ORIGIN}/editor/?host=${encodeURIComponent(location.origin)}`;
 popupMaker=window.open(url,'beauty-companion-avatar-maker','width=1280,height=850');
 if(!popupMaker){toast('Please allow pop-ups to open the 3D Avatar Studio.');return;}
 const startHandler=async e=>{
   if(e.origin!==MAKER_ORIGIN||e.source!==popupMaker)return;
   const msg=e.data||{};
   if(msg.type==='avatar-handoff:ready'){
     const start={type:'avatar-handoff:start',version:1,label:'Beauty Companion',name:state.avatarName||state.name};
     try { const old=await getAvatarBlob(); if(old){start.vrm=await old.arrayBuffer();popupMaker.postMessage(start,MAKER_ORIGIN,[start.vrm]);} else popupMaker.postMessage(start,MAKER_ORIGIN); }
     catch { popupMaker.postMessage(start,MAKER_ORIGIN); }
   }
   if(msg.type==='avatar-handoff:avatar'&&msg.vrm){
     const blob=new Blob([msg.vrm],{type:'model/gltf-binary'});
     await putAvatarBlob(blob);
     savedAvatarFile=blob; currentVRM=null;
     state.avatarSaved=true;state.avatarName=msg.name||`${state.name}'s companion`;addXP(25,'avatar');persist();
     popupMaker?.postMessage({type:'avatar-handoff:received',version:1,ok:true},MAKER_ORIGIN);
     toast('Your 3D companion is saved on this device ✦');
     try { if(state.page==='avatar'||!state.avatarSetupDone){render();} } catch(err){console.warn(err)}
   }
   if(msg.type==='avatar-handoff:closed') window.removeEventListener('message',startHandler);
 };
 window.addEventListener('message',startHandler);
}
function openMakerFromButton(){openMaker();}
function requestMaker(){openMakerFromButton();}

// -- IndexedDB: binary avatar is kept separately from profile JSON --------------------------------
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE);};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function putAvatarBlob(blob){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).put(blob,'avatar.vrm');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
async function getAvatarBlob(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,'readonly');const req=tx.objectStore(DB_STORE).get('avatar.vrm');req.onsuccess=()=>{db.close();resolve(req.result||null);};req.onerror=()=>{db.close();reject(req.error);};});}
async function deleteAvatarBlob(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).delete('avatar.vrm');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
async function restoreAvatar(){try{const blob=await getAvatarBlob();if(blob){savedAvatarFile=blob;state.avatarSaved=true;}}catch(e){console.warn('Avatar restore skipped',e);}}

// -- Share outputs ----------------------------------------------------------------------------
function makeShareCanvas(){
 const c=document.createElement('canvas');c.width=1200;c.height=1500;const ctx=c.getContext('2d');
 const grad=ctx.createLinearGradient(0,0,1200,1500);grad.addColorStop(0,'#542035');grad.addColorStop(.58,'#8a4c60');grad.addColorStop(1,'#d7aaa1');ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
 for(let i=0;i<12;i++){ctx.beginPath();ctx.arc(100+(i*197)%1000,100+(i*263)%1300,24+(i%4)*17,0,Math.PI*2);ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=2;ctx.stroke();}
 ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(600,550,315,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(600,550,360,0,Math.PI*2);ctx.stroke();
 ctx.fillStyle='#f6e7e0';ctx.font='bold 28px Arial';ctx.textAlign='center';ctx.fillText('SHISEIDO BEAUTY COMPANION',600,105);
 ctx.fillStyle='#fff';ctx.font='64px Georgia';ctx.fillText(`${state.name}'s`,600,220);ctx.font='76px Georgia';ctx.fillText('Beauty Universe',600,310);
 ctx.fillStyle='rgba(255,255,255,.94)';ctx.beginPath();ctx.arc(600,570,210,0,Math.PI*2);ctx.fill();
 const portrait=document.getElementById('passportCanvas')||document.getElementById('avatarCanvas');
 if(portrait){try{ctx.save();ctx.beginPath();ctx.arc(600,570,202,0,Math.PI*2);ctx.clip();ctx.drawImage(portrait,390,360,420,430);ctx.restore();}catch{ctx.fillStyle='#6b354b';ctx.font='bold 145px Georgia';ctx.fillText(state.quizDone?scoreSignature()[2]:'✦',600,625);}}else{ctx.fillStyle='#6b354b';ctx.font='bold 145px Georgia';ctx.fillText(state.quizDone?scoreSignature()[2]:'✦',600,625);}
 ctx.fillStyle='#f5d8cd';ctx.font='bold 27px Arial';ctx.fillText('YOUR BEAUTY SIGNATURE',600,885);
 ctx.fillStyle='#fff';ctx.font='66px Georgia';ctx.fillText(state.quizDone?scoreSignature()[0]:'A story in progress',600,980);
 ctx.fillStyle='#f5e7df';ctx.font='28px Arial';wrapText(ctx,state.quizDone?scoreSignature()[1]:'Explore skincare, makeup, colour and self-expression — on your own terms.',600,1050,850,42);
 ctx.fillStyle='#fff';ctx.font='bold 35px Arial';ctx.fillText('#CantikGakHarusSama',600,1330);
 ctx.fillStyle='#f4d9d0';ctx.font='20px Arial';ctx.fillText('BEDA WAJAH, SAMA BERHARGANYA.',600,1380);
 return c;
}
function wrapText(ctx,text,x,y,maxWidth,lineHeight){let words=String(text).split(' '),line='',yy=y;for(let n=0;n<words.length;n++){const test=line+words[n]+' ';if(ctx.measureText(test).width>maxWidth&&n>0){ctx.fillText(line.trim(),x,yy);line=words[n]+' ';yy+=lineHeight;}else line=test;}ctx.fillText(line.trim(),x,yy);}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2500);}
function downloadPNG(){const c=makeShareCanvas();c.toBlob(blob=>{if(blob){downloadBlob(blob,'beauty-passport.png');addXP(10,'share');toast('Your share card is ready ✦');}},'image/png');}
async function downloadWebM(){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){toast('This browser does not support local video export. Download the PNG card instead.');return;}
 const c=makeShareCanvas(),ctx=c.getContext('2d');const stream=c.captureStream(30);let mime='video/webm;codecs=vp9';if(!MediaRecorder.isTypeSupported(mime))mime='video/webm';
 let recorder;try{recorder=new MediaRecorder(stream,{mimeType:mime});}catch{toast('WebM export is unavailable in this browser.');return;}
 const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{downloadBlob(new Blob(chunks,{type:'video/webm'}),'beauty-passport.webm');stream.getTracks().forEach(t=>t.stop());addXP(15,'share');toast('Your short video is ready ✦');};
 recorder.start();let t=0;const start=performance.now();const animate=()=>{t=(performance.now()-start)/1000;ctx.save();const pulse=1+Math.sin(t*2.4)*.015;ctx.translate(600,570);ctx.scale(pulse,pulse);ctx.translate(-600,-570);ctx.beginPath();ctx.arc(600,570,210+Math.sin(t*2)*9,0,Math.PI*2);ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=5;ctx.stroke();ctx.restore();if(t<5.5)requestAnimationFrame(animate);else if(recorder.state!=='inactive')recorder.stop();};animate();
}

// -- Event delegation -------------------------------------------------------------------------
document.addEventListener('click', async e=>{
 const pageBtn=e.target.closest('[data-page]');if(pageBtn){setPage(pageBtn.dataset.page);return;}
 const go=e.target.closest('[data-go]');if(go){setPage(go.dataset.go);return;}
 const journey=e.target.closest('[data-journey]');if(journey){state.journey=journey.dataset.journey;persist();render();return;}
 const look=e.target.closest('[data-look]');if(look){state.look=look.dataset.look;persist();render();toast(state.look==='harmony'?'Harmony selected ✦':'Opposites Attract selected ✦');return;}
 const answer=e.target.closest('[data-answer]');if(answer){const q=activeQuestions()[quizIndex];const val=answer.dataset.answer;if(q.multi){const arr=quizDraft[q.id]||[];quizDraft[q.id]=arr.includes(val)?arr.filter(x=>x!==val):[...arr,val];}else quizDraft[q.id]=val;state.answers={...quizDraft};state.quizIndex=quizIndex;persist();render();return;}
 const filter=e.target.closest('[data-filter]');if(filter){productFilter=filter.dataset.filter;render();return;}
 const saveProd=e.target.closest('[data-save-product]');if(saveProd){const id=saveProd.dataset.saveProduct;const removing=state.savedProducts.includes(id);state.savedProducts=removing?state.savedProducts.filter(x=>x!==id):[...state.savedProducts,id];if(!removing)addXP(5,'products');persist();render();toast('Product cabinet updated');return;}
 const savedPal=e.target.closest('[data-saved-palette]');if(savedPal){state.palette={...state.palettes[Number(savedPal.dataset.savedPalette)]};persist();render();return;}
 const maker=e.target.closest('#openAvatarMaker');if(maker){requestMaker();return;}
 if(e.target.closest('#skipAvatar')){state.avatarSetupDone=true;state.onboarded=true;setPage('home');return;}
 if(e.target.closest('#enterWorld')){state.avatarSetupDone=true;state.onboarded=true;state.page='home';addXP(10,'');persist();render();toast(`Welcome to your universe, ${state.name} ✦`);return;}
 if(e.target.closest('#avatarSurprise')){toast('Try a bold hairstyle, a colour you rarely wear, and an outfit that feels playful.');return;}
 if(e.target.closest('#deleteAvatar')){if(confirm('Remove the saved 3D avatar from this browser?')){await deleteAvatarBlob();state.avatarSaved=false;currentVRM=null;savedAvatarFile=null;persist();render();toast('Saved avatar removed.');}return;}
 if(e.target.closest('#quizBack')){quizIndex=Math.max(0,quizIndex-1);state.quizIndex=quizIndex;persist();render();return;}
 if(e.target.closest('#quizNext')){const qs=activeQuestions();const q=qs[quizIndex];const a=quizDraft[q.id];if(!a||(Array.isArray(a)&&!a.length))return;if(quizIndex<qs.length-1){quizIndex++;state.quizIndex=quizIndex;persist();render();}else{state.answers={...quizDraft};const firstCompletion=!state.quizDone;state.quizDone=true;quizIndex=qs.length;state.quizIndex=quizIndex;if(firstCompletion)addXP(120,'quiz');else persist();render();}return;}
 if(e.target.closest('#turnCard')){document.getElementById('fortuneCard')?.classList.add('revealed');return;}
 if(e.target.closest('#retakeQuiz')){quizIndex=0;state.quizIndex=0;quizDraft={...state.answers};setPage('quiz');return;}
 if(e.target.closest('#fortuneCard')){document.getElementById('fortuneCard')?.classList.toggle('revealed');return;}
 if(e.target.closest('#acceptFortune')){state.answers={...quizDraft};state.quizDone=true;persist();setPage('passport');toast('Your Beauty Signature has been saved.');return;}
 if(e.target.closest('#rotatePalette')){state.palette.h=(state.palette.h+30)%360;persist();render();return;}
 if(e.target.closest('#randomPalette')){state.palette={h:Math.floor(Math.random()*360),s:35+Math.floor(Math.random()*65),l:25+Math.floor(Math.random()*55),a:65+Math.floor(Math.random()*36)};persist();render();return;}
 if(e.target.closest('#savePalette')){state.palettes.push({...state.palette,name:`Colour story ${state.palettes.length+1}`});addXP(10,'palette');persist();render();toast('Colour story saved ✦');return;}
 if(e.target.closest('#resetPalette')){state.palette={...defaults.palette};persist();render();return;}
 if(e.target.closest('#downloadCard')){downloadPNG();return;}
 if(e.target.closest('#downloadVideo')){downloadWebM();return;}
 if(e.target.closest('#clearData')){if(confirm('Clear your profile, quiz answers, palettes, saved products and avatar from this browser? This cannot be undone.')){localStorage.removeItem(STORAGE_KEY);await deleteAvatarBlob().catch(()=>{});state={...defaults};currentVRM=null;savedAvatarFile=null;quizDraft={};quizIndex=0;render();toast('Your local data has been cleared.');}return;}
});

document.addEventListener('submit',e=>{
 if(e.target.id==='nameForm'){e.preventDefault();const input=e.target.displayName;const name=input.value.trim();if(!name){input.focus();return;}state.name=name.slice(0,24);state.avatarSetupDone=false;state.onboarded=false;persist();addXP(5,'');render();return;}
});
document.addEventListener('input',e=>{
 if(e.target.id==='productSearch'){productSearch=e.target.value;const grid=document.getElementById('productGrid');if(grid)grid.innerHTML=productCards();return;}
 const key=e.target.dataset.palette;if(key){state.palette[key]=Number(e.target.value);const out=e.target.parentElement.querySelector('output');if(out)out.textContent=e.target.value+(key==='h'?'°':'%');const p=state.palette;const wheel=document.getElementById('colorWheel');if(wheel)wheel.style.background=`conic-gradient(from ${p.h}deg,#ef4444,#eab308,#22c55e,#06b6d4,#3b82f6,#8b5cf6,#ec4899,#ef4444)`;const preview=document.querySelector('.palette-preview');if(preview)preview.innerHTML=[p.h,(p.h+28)%360,(p.h+180)%360,(p.h+330)%360].map((h,i)=>`<i style="background:${hsl(h,p.s,i===2?Math.max(10,p.l-12):i===1?Math.min(90,p.l+13):p.l,p.a/100)}"></i>`).join('');const title=document.querySelector('.wheel-card b');if(title)title.textContent=hsl(p.h,p.s,p.l,p.a/100).toUpperCase();persist();}
});

// Startup: restore VRM locally before rendering the current route.
await restoreAvatar();
if(!state.onboarded) state.page='home';
render();
