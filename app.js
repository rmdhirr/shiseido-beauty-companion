let THREE = null;
try { THREE = await import('three'); }
catch (error) { console.warn('Three.js did not load; the editor will show its lightweight fallback.', error); }

const main = document.getElementById('main');
const nav = document.getElementById('topNav');
const toastEl = document.getElementById('toast');
const CATALOGUE = window.BEAUTY_CATALOGUE || [];
const STORAGE_KEY = 'shiseidoBeautyCompanion.v3';
const OLD_KEY = 'shiseidoBeautyCompanion.v2';
const DEFAULT_AVATAR = {
  skin: '#b9785e', hair: '#35262d', eyes: '#4a3029', outfit: '#87546c', lip: '#a94e64', blush: '#ce777c',
  hairStyle: 'bob', face: 1, head: 1, body: 1, eyesize: 1, makeup: 0.35, glasses: false, earrings: true
};
const DEFAULT_STATE = {
  profile: { name: '', age: '', city: '', lifestyle: '' },
  avatar: { ...DEFAULT_AVATAR },
  skincare: { answers: {}, done: false },
  makeup: { answers: {}, done: false },
  pipelineStep: 0, completed: false, page: 'home', language: 'id', theme: 'light',
  xp: 0, badges: [], savedProducts: [], palette: { h: 338, s: 38, l: 63, a: 100 }, palettes: [],
  createdAt: new Date().toISOString()
};
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function loadState() {
  try {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (current) return mergeState(current);
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    if (old) {
      const migrated = clone(DEFAULT_STATE);
      migrated.profile.name = old.name || '';
      migrated.xp = Number(old.xp || 0);
      migrated.language = old.language === 'en' ? 'en' : 'id';
      migrated.theme = old.theme || 'light';
      migrated.page = 'home';
      return migrated;
    }
  } catch (e) { console.warn('Could not restore local profile.', e); }
  return clone(DEFAULT_STATE);
}
function mergeState(raw) {
  const s = clone(DEFAULT_STATE);
  s.profile = { ...s.profile, ...(raw.profile || {}) };
  s.avatar = { ...s.avatar, ...(raw.avatar || {}) };
  s.skincare = { ...s.skincare, ...(raw.skincare || {}) };
  s.makeup = { ...s.makeup, ...(raw.makeup || {}) };
  for (const k of Object.keys(s)) if (!['profile','avatar','skincare','makeup'].includes(k) && raw[k] !== undefined) s[k] = raw[k];
  if (!s.profile.name && raw.name) s.profile.name = raw.name;
  return s;
}
let state = loadState();
let toastTimer = null;
let quizKind = 'skincare';
let quizIndex = 0;
let quizReturnToPipeline = false;
let bioIndex = 0;
let bioEditing = false;
let productFilter = 'all';
let productSearch = '';
let avatarRuntime = null;
let avatarBuildQueued = false;
let avatarBuildTimer = null;

const TEXT = {
  id: {
    navHome:'Beranda', navProfile:'Profil', navAvatar:'Avatar', navSkin:'Skincare', navMakeup:'Makeup', navPalette:'Palet', navProducts:'Produk', navPassport:'Paspor',
    save:'TERSIMPAN DI PERANGKAT INI', points:'POIN KECANTIKAN', footer:'KONSEP KAMPANYE INDEPENDEN · BUKAN SITUS RESMI SHISEIDO · #CantikGakHarusSama',
    next:'Lanjut', back:'Kembali', skip:'Lewati dulu', saveContinue:'Simpan & lanjut', start:'Mulai perjalanan', complete:'Selesaikan perjalanan',
    introEyebrow:'SHISEIDO BEAUTY COMPANION · #CantikGakHarusSama', introTitle:'Kecantikanmu.\nDengan caramu.', introCopy:'Perjalanan personal untuk mengenal preferensi skincare, bermain dengan makeup, warna, dan ekspresi diri. Tidak perlu menyerupai siapa pun.', privacy:'Tanpa login · Tersimpan di perangkat ini · Tanpa unggah wajah',
    bioStep:'LANGKAH AWAL', nameTitle:'Kita mulai dari namamu.', nameCopy:'Nama atau panggilan yang ingin kami gunakan di Beauty Passport-mu?', nameLabel:'Nama / panggilan', namePlaceholder:'Contoh: Dira',
    ageTitle:'Berapa usiamu?', ageCopy:'Kami menggunakan rentang usia untuk menyesuaikan konteks rekomendasi dan pengalaman. Bukan untuk menilai penampilan.', ageLabel:'Usia', agePlaceholder:'Pilih rentang usia',
    cityTitle:'Kamu tinggal di mana?', cityCopy:'Kota atau wilayah membantu kami memahami konteks cuaca dan aktivitas. Pertanyaan ini boleh dilewati.', cityLabel:'Kota / wilayah (opsional)', cityPlaceholder:'Contoh: Bandung',
    lifeTitle:'Seperti apa keseharianmu?', lifeCopy:'Pilih yang paling mendekati. Ini membantu menyesuaikan rutinitas dengan kehidupan nyata.', lifeLabel:'Aktivitas sehari-hari',
    biodata:'Data dirimu', biodataCopy:'Kamu dapat mengubah data ini kapan saja. Hindari memasukkan informasi sensitif.',
    avatarTitle:'Sekarang, buat teman digitalmu.', avatarCopy:'Bentuk wajah, ekspresi, rambut, aksesori, dan warna-warnanya. Model 3D dibuat langsung di halaman ini dan tersimpan di browser.', avatarHint:'Seret untuk memutar · scroll untuk zoom', avatarDone:'Simpan avatar & lanjut',
    skinTitle:'Kenali kebutuhan kulitmu.', skinCopy:'Jawab satu per satu. Pilih berdasarkan pengalamanmu sendiri; ini bukan diagnosis kulit.', makeupTitle:'Sekarang, ceritakan gaya makeup-mu.', makeupCopy:'Tidak ada gaya yang lebih benar. Pilih yang terasa paling kamu.',
    finishTitle:'Beauty Companion-mu siap!', finishCopy:'Profil, avatar, skincare, dan preferensi makeup sudah tersimpan di perangkat ini. Semua bagian bisa dibuka dan diubah lagi dari menu.',
    homeTitle:'Selamat datang kembali, {name}.', homeCopy:'Perjalananmu tersimpan. Kamu bebas mengubah pilihan kapan saja — tidak ada jawaban yang mengikat.',
    journeyProgress:'PROGRES PERJALANAN', stepProfile:'Data diri', stepAvatar:'Avatar 3D', stepSkin:'Profil skincare', stepMakeup:'Profil makeup', done:'Selesai', edit:'Ubah', open:'Buka', resume:'Lanjutkan langkah berikutnya',
    profileTitle:'Profil kecantikanmu', profileCopy:'Data dasar dan pilihan yang kamu simpan. Kamu selalu bisa mengubahnya.',
    avatarMenuTitle:'Avatar Studio', avatarMenuCopy:'Model 3D ringan dengan kontrol bentuk dan gaya. Semua perubahan tersimpan otomatis.',
    skinMenuTitle:'Profil Skincare', skinMenuCopy:'Preferensi rutinitas dan kebutuhan kulit yang kamu pilih sendiri.', makeupMenuTitle:'Profil Makeup', makeupMenuCopy:'Preferensi finish, gaya, warna, dan area yang ingin kamu ekspresikan.',
    paletteTitle:'Studio warna', paletteCopy:'Putar hue, ubah saturasi, terang-gelap, dan transparansi untuk membuat paletmu.', productTitle:'Product Cabinet', productCopy:'Katalog produk dengan foto produk asli dari sumber yang dicantumkan. Harga adalah snapshot retailer, bukan stok real-time.', passportTitle:'Beauty Passport', passportCopy:'Simpan dan bagikan potongan kecil dari perjalanan kecantikanmu.',
    choose:'Pilih satu', chooseMany:'Pilih semua yang sesuai', saved:'Tersimpan', savePick:'Simpan pilihan', search:'Cari produk…', all:'Semua', skin:'Skincare', makeup:'Makeup', showProducts:'Lihat rekomendasi',
    noAnswer:'Belum diisi', change:'Ubah jawaban', remove:'Hapus avatar', createCard:'Unduh kartu PNG', createVideo:'Buat video singkat', clear:'Hapus seluruh data lokal',
    matchNote:'Kecocokan berdasarkan preferensi yang kamu pilih. Ini bukan diagnosis, shade matching otomatis, atau pemeriksaan keamanan bahan.', photoNote:'Foto produk berasal dari halaman Shiseido regional dan retailer pihak ketiga. Foto belum tentu merupakan materi kampanye yang disetujui Shiseido.', localNote:'Data profil, jawaban, palet, dan konfigurasi avatar tersimpan di browser ini. Tidak ada akun atau backend. Menghapus data situs akan menghapus simpanan ini.',
    points:'Poin', earned:'Lencana', picks:'Produk tersimpan', hello:'Hai', startAgain:'Mulai lagi', selected:'Dipilih', maybeLater:'Nanti saja',
    finishSkincare:'Simpan profil skincare', finishMakeup:'Simpan profil makeup', editSkincare:'Ubah profil skincare', editMakeup:'Ubah profil makeup',
    questionOf:'Pertanyaan {n} dari {total}',
    quizDone:'Preferensi berhasil disimpan.', avatarSaved:'Avatar disimpan di perangkat ini.', profileSaved:'Profil berhasil diperbarui.', copied:'Kartu siap dibagikan!',
    chooseAge:'Pilih usia', age1:'18–24', age2:'25–34', age3:'35–44', age4:'45 atau lebih',
    life1:'Banyak di dalam ruangan', life2:'Sering di luar ruangan', life3:'Campuran indoor & outdoor', life4:'Aktif bergerak / olahraga', life5:'Jadwal berubah-ubah',
    hairBob:'Bob', hairLong:'Rambut panjang', hairPony:'Kuncir', hairCurly:'Keriting', hairBun:'Sanggul', hairHijab:'Hijab',
    face:'Bentuk wajah', head:'Ukuran kepala', body:'Proporsi tubuh', eyesize:'Ukuran mata',
    skinTone:'Warna kulit avatar', hairColor:'Warna rambut / hijab', eyeColor:'Warna mata', outfit:'Warna pakaian', lips:'Warna bibir', blush:'Warna blush',
    shapeFace:'Bentuk & proporsi', styling:'Warna & gaya', stylingHint:'Pilih bentuk rambut, warna, dan aksesori. Pilihan warna kulit hanya untuk tampilan avatar — tidak masuk ke penilaian atau rekomendasi.',
    editProfile:'Ubah biodata', dataOptional:'Opsional', noFace:'Tidak ada unggah foto, akses kamera, atau pemindaian wajah.',
    dark:'Mode gelap', light:'Mode terang', bahasa:'Bahasa Indonesia', english:'English',
    skinQ1:'Bagaimana biasanya kondisi kulitmu terasa?', skinQ1d:'Pilih kondisi yang paling sering kamu alami.', skinQ2:'Hal apa yang paling ingin kamu perhatikan?', skinQ2d:'Boleh pilih lebih dari satu. Ini preferensi pribadi, bukan diagnosis.', skinQ3:'Apa tujuan rutinitas yang paling penting?', skinQ3d:'Pilih satu prioritas untuk saat ini.', skinQ4:'Seberapa banyak waktu yang realistis untuk rutinitas?', skinQ4d:'Rutinitas yang konsisten harus cocok dengan waktumu.', skinQ5:'Seberapa sering kamu berada di bawah sinar matahari?', skinQ5d:'Jawaban ini membantu mengelompokkan kebutuhan eksplorasi sun-care.', skinQ6:'Tekstur produk seperti apa yang kamu sukai?', skinQ6d:'Pilih tekstur yang terasa nyaman bagimu.',
    mkQ1:'Finish makeup seperti apa yang paling kamu suka?', mkQ1d:'Tidak ada finish yang wajib untuk semua orang.', mkQ2:'Gaya makeup mana yang paling dekat denganmu?', mkQ2d:'Kamu boleh bereksperimen dan mengubahnya nanti.', mkQ3:'Bagian mana yang paling suka kamu eksplorasi?', mkQ3d:'Pilih fokus yang paling menarik saat ini.', mkQ4:'Bagaimana kamu ingin bermain dengan warna?', mkQ4d:'Kontras dan harmoni sama-sama valid.', mkQ5:'Coverage seperti apa yang kamu sukai?', mkQ5d:'Pilih berdasarkan kenyamanan dan selera.', mkQ6:'Apa yang ingin kamu rasakan saat memakai makeup?', mkQ6d:'Pilih pengalaman, bukan standar penampilan.',
    continueLabel:'Lanjutkan', backHome:'Kembali ke beranda', skincareIncomplete:'Lengkapi profil skincare untuk membuka rekomendasi yang lebih relevan.', makeupIncomplete:'Lengkapi preferensi makeup untuk melihat eksplorasi yang sesuai.',
    concerns:'Fokus perhatian', doneLabel:'Sudah tersimpan', noProducts:'Belum ada produk tersimpan.', confirmClear:'Hapus semua profil dan simpanan dari browser ini? Tindakan ini tidak bisa dibatalkan.'
  },
  en: {
    navHome:'Home', navProfile:'Profile', navAvatar:'Avatar', navSkin:'Skincare', navMakeup:'Makeup', navPalette:'Palette', navProducts:'Products', navPassport:'Passport',
    save:'SAVED ON THIS DEVICE', points:'BEAUTY POINTS', footer:'INDEPENDENT CAMPAIGN CONCEPT · NOT AN OFFICIAL SHISEIDO WEBSITE · #CantikGakHarusSama',
    next:'Continue', back:'Back', skip:'Skip for now', saveContinue:'Save & continue', start:'Start my journey', complete:'Complete journey',
    introEyebrow:'SHISEIDO BEAUTY COMPANION · #CantikGakHarusSama', introTitle:'Your beauty.\nYour own way.', introCopy:'A personal journey to explore skincare preferences, play with makeup, colour and self-expression — without being told to look like anyone else.', privacy:'No login · Saved on this device · No face uploads',
    bioStep:'LET’S GET STARTED', nameTitle:'Let’s start with your name.', nameCopy:'What name or nickname should appear on your Beauty Passport?', nameLabel:'Name / nickname', namePlaceholder:'e.g. Alex',
    ageTitle:'How old are you?', ageCopy:'We use an age range to tailor context and the experience — never to rate appearance.', ageLabel:'Age range', agePlaceholder:'Choose an age range',
    cityTitle:'Where are you based?', cityCopy:'Your city or region can help contextualise climate and daily activities. This question is optional.', cityLabel:'City / region (optional)', cityPlaceholder:'e.g. Jakarta',
    lifeTitle:'What does a typical day look like?', lifeCopy:'Choose the closest fit. This helps us shape a routine around real life.', lifeLabel:'Daily activity',
    biodata:'Your details', biodataCopy:'You can change these details at any time. Please avoid entering sensitive information.',
    avatarTitle:'Now, create your digital companion.', avatarCopy:'Shape the face, expression, hair, accessories and colours. The 3D model is created right here and saved in your browser.', avatarHint:'Drag to rotate · scroll to zoom', avatarDone:'Save avatar & continue',
    skinTitle:'Let’s get to know your skincare preferences.', skinCopy:'Answer one question at a time. Choose based on your own experience; this is not a skin diagnosis.', makeupTitle:'Now, tell us about your makeup style.', makeupCopy:'There is no one right look. Choose what feels most like you.',
    finishTitle:'Your Beauty Companion is ready!', finishCopy:'Your profile, avatar, skincare and makeup preferences are saved on this device. You can revisit and change every section from the menu.',
    homeTitle:'Welcome back, {name}.', homeCopy:'Your journey is saved. You can change your choices whenever you like — none of these answers are permanent.',
    journeyProgress:'JOURNEY PROGRESS', stepProfile:'Your details', stepAvatar:'3D avatar', stepSkin:'Skincare profile', stepMakeup:'Makeup profile', done:'Done', edit:'Edit', open:'Open', resume:'Continue your journey',
    profileTitle:'Your beauty profile', profileCopy:'Your basic details and saved preferences. You can change them whenever you like.',
    avatarMenuTitle:'Avatar Studio', avatarMenuCopy:'A lightweight 3D model with shape and style controls. Changes are saved automatically.',
    skinMenuTitle:'Skincare Profile', skinMenuCopy:'Your self-selected routine preferences and skin concerns.', makeupMenuTitle:'Makeup Profile', makeupMenuCopy:'Your preferred finishes, styles, colours and areas of expression.',
    paletteTitle:'Colour Studio', paletteCopy:'Rotate hue, adjust saturation, lightness and transparency to build your palette.', productTitle:'Product Cabinet', productCopy:'A product catalogue with real packshots credited to their sources. Prices are retailer snapshots, not live stock.', passportTitle:'Beauty Passport', passportCopy:'Save and share a little snapshot of your beauty journey.',
    choose:'Choose one', chooseMany:'Choose all that apply', saved:'Saved', savePick:'Save choice', search:'Search products…', all:'All', skin:'Skincare', makeup:'Makeup', showProducts:'See recommendations',
    noAnswer:'Not answered', change:'Change answer', remove:'Remove avatar', createCard:'Download PNG card', createVideo:'Create short video', clear:'Clear all local data',
    matchNote:'Matches are based on preferences you selected. This is not a diagnosis, automated shade matching or ingredient-safety assessment.', photoNote:'Product photos come from regional Shiseido pages and third-party retailers. They are not necessarily Shiseido-approved campaign assets.', localNote:'Your profile, answers, palettes and avatar settings are stored in this browser. There is no account or backend. Clearing site data will remove these saves.',
    points:'Points', earned:'Badges', picks:'Saved products', hello:'Hello', startAgain:'Start again', selected:'Selected', maybeLater:'Later',
    finishSkincare:'Save skincare profile', finishMakeup:'Save makeup profile', editSkincare:'Edit skincare profile', editMakeup:'Edit makeup profile',
    questionOf:'Question {n} of {total}',
    quizDone:'Your preferences have been saved.', avatarSaved:'Your avatar is saved on this device.', profileSaved:'Your profile has been updated.', copied:'Your card is ready!',
    chooseAge:'Choose your age', age1:'18–24', age2:'25–34', age3:'35–44', age4:'45 or older',
    life1:'Mostly indoors', life2:'Mostly outdoors', life3:'A mix of indoors & outdoors', life4:'Physically active / sports', life5:'A changing schedule',
    hairBob:'Bob', hairLong:'Long hair', hairPony:'Ponytail', hairCurly:'Curly', hairBun:'Bun', hairHijab:'Hijab',
    face:'Face shape', head:'Head size', body:'Body proportions', eyesize:'Eye size',
    skinTone:'Avatar skin tone', hairColor:'Hair / hijab colour', eyeColor:'Eye colour', outfit:'Outfit colour', lips:'Lip colour', blush:'Blush colour',
    shapeFace:'Shape & proportions', styling:'Colour & styling', stylingHint:'Choose a hairstyle, colours and accessories. Avatar skin colour is only for appearance — it is not used to score or recommend products.',
    editProfile:'Edit details', dataOptional:'Optional', noFace:'No photo uploads, camera access or face scanning.',
    dark:'Dark mode', light:'Light mode', bahasa:'Bahasa Indonesia', english:'English',
    skinQ1:'How does your skin usually feel?', skinQ1d:'Choose what you experience most often.', skinQ2:'What would you most like to pay attention to?', skinQ2d:'Select more than one if needed. These are personal preferences, not a diagnosis.', skinQ3:'What is your top routine goal right now?', skinQ3d:'Choose one current priority.', skinQ4:'How much time can you realistically spend on a routine?', skinQ4d:'A routine you can keep is better than an unrealistic one.', skinQ5:'How often are you exposed to sunlight?', skinQ5d:'This helps organise sun-care exploration.', skinQ6:'Which product textures do you prefer?', skinQ6d:'Choose textures that feel comfortable to you.',
    mkQ1:'Which makeup finish do you enjoy most?', mkQ1d:'There is no one finish everyone should wear.', mkQ2:'Which makeup style feels closest to you?', mkQ2d:'You can experiment and change this later.', mkQ3:'Which area do you most enjoy exploring?', mkQ3d:'Choose the area that interests you right now.', mkQ4:'How do you like to play with colour?', mkQ4d:'Contrast and harmony are equally valid.', mkQ5:'What coverage do you prefer?', mkQ5d:'Choose what feels comfortable to you.', mkQ6:'How do you want makeup to make you feel?', mkQ6d:'Choose an experience, not an appearance standard.',
    continueLabel:'Continue', backHome:'Back to home', skincareIncomplete:'Complete your skincare profile for more relevant recommendations.', makeupIncomplete:'Complete your makeup preferences to explore relevant suggestions.',
    concerns:'Areas of focus', doneLabel:'Saved', noProducts:'No saved products yet.', confirmClear:'Clear all profile data and saved items from this browser? This cannot be undone.'
  }
};
const t = (key, vars={}) => {
  let s = (TEXT[state.language] || TEXT.id)[key] ?? TEXT.en[key] ?? key;
  for (const [k,v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
};
function esc(value='') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { console.warn('Local save failed', e); toast('Storage is full. Consider removing large site data.'); }
  updateChrome();
}
function toast(message) {
  toastEl.textContent = message; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}
function updateChrome() {
  document.documentElement.lang = state.language;
  document.documentElement.dataset.theme = state.theme;
  document.getElementById('langToggle').textContent = state.language === 'id' ? 'ID ▾' : 'EN ▾';
  document.getElementById('themeToggle').textContent = state.theme === 'dark' ? '☀' : '☾';
  document.getElementById('themeToggle').title = state.theme === 'dark' ? t('light') : t('dark');
  document.getElementById('saveLabel').textContent = t('save');
  document.getElementById('xpLabel').textContent = `✦ ${state.xp} XP`;
  document.getElementById('footerText').textContent = t('footer');
  const entries = [
    ['home','⌂','navHome'],['profile','♡','navProfile'],['avatar','✿','navAvatar'],['skincare','❀','navSkin'],
    ['makeup','✧','navMakeup'],['palette','◉','navPalette'],['products','▧','navProducts'],['passport','✦','navPassport']
  ];
  nav.innerHTML = state.completed ? entries.map(([id,icon,label]) => `<button class="nav-btn ${state.page===id?'active':''}" data-page="${id}"><span class="ico">${icon}</span>${t(label)}</button>`).join('') : `<span class="eyebrow" style="padding:0 5px;color:var(--muted)">✦ ${state.language==='id'?'PERJALANAN KECANTIKAN · LANGKAH DEMI LANGKAH':'YOUR BEAUTY JOURNEY · ONE STEP AT A TIME'}</span>`;
}
function setPage(page) { state.page = page; persist(); render(); window.scrollTo({top:0,behavior:'smooth'}); }
function addPoints(n, badge) {
  state.xp += n;
  if (badge && !state.badges.includes(badge)) state.badges.push(badge);
  persist();
}
function pct(n,total) { return Math.max(0,Math.min(100,Math.round(n/total*100))); }
function header(title, copy, eyebrow='SHISEIDO BEAUTY COMPANION') {
  return `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${copy}</p></div><span class="pill">✦ ${state.xp} XP</span></div>`;
}

// --- Guided biodata pipeline: one field per screen -------------------------------------------------
const BIO_STEPS = [
  {field:'name', title:'nameTitle', copy:'nameCopy', label:'nameLabel', type:'text', placeholder:'namePlaceholder', required:true},
  {field:'age', title:'ageTitle', copy:'ageCopy', label:'ageLabel', type:'select', required:true},
  {field:'city', title:'cityTitle', copy:'cityCopy', label:'cityLabel', type:'text', placeholder:'cityPlaceholder', required:false},
  {field:'lifestyle', title:'lifeTitle', copy:'lifeCopy', label:'lifeLabel', type:'options', required:true}
];
const LIFE_OPTS = [
  ['indoor','🏡','life1'],['outdoor','☀️','life2'],['mixed','🌤️','life3'],['active','🚲','life4'],['changing','🌀','life5']
];
function bioProgress(index) {
  const labels = [t('stepProfile'), t('stepProfile'), t('stepProfile'), t('stepProfile'), t('stepAvatar'), t('stepSkin'), t('stepMakeup')];
  return `<div class="step-counter"><span>${t('bioStep')} · ${index+1}/4</span><span>${Math.round((index)/4*100)}%</span></div><div class="progress-line"><i style="width:${(index+1)/4*100}%"></i></div>`;
}
function renderBioStep() {
  const item = BIO_STEPS[bioIndex];
  const value = state.profile[item.field] || '';
  let control = '';
  if (item.type === 'text') control = `<div class="field"><label for="bioValue">${t(item.label)}</label><input id="bioValue" type="text" maxlength="${item.field==='name'?28:48}" placeholder="${t(item.placeholder)}" value="${esc(value)}" ${item.required?'required':''} autocomplete="${item.field==='name'?'given-name':'off'}"><small>${item.required?t('dataOptional'):t('maybeLater')}</small></div>`;
  if (item.type === 'select') control = `<div class="field"><label for="bioValue">${t(item.label)}</label><select id="bioValue"><option value="">${t('agePlaceholder')}</option>${[1,2,3,4].map(i=>`<option value="${i}" ${String(value)===String(i)?'selected':''}>${t('age'+i)}</option>`).join('')}</select></div>`;
  if (item.type === 'options') control = `<div class="field"><label>${t(item.label)}</label><div class="option-grid">${LIFE_OPTS.map(([v,ic,label])=>`<button class="option ${value===v?'selected':''}" data-bio-option="${v}"><span class="emoji">${ic}</span>${t(label)}</button>`).join('')}</div></div>`;
  const stepNo = bioIndex+1;
  return `<section class="page step-shell"><div class="panel step-main">${bioProgress(bioIndex)}<div class="eyebrow">${t('introEyebrow')}</div><h1>${t(item.title)}</h1><p>${t(item.copy)}</p>${control}<div class="actions"><button class="btn primary" id="bioNext">${bioIndex===3?t('saveContinue'):t('next')} →</button>${!item.required?`<button class="btn tertiary" id="bioSkip">${t('skip')}</button>`:''}</div></div><aside class="panel step-side"><div class="eyebrow">${t('biodata')}</div><h2 class="section-title">${t('introTitle').replace('\n',' ')}</h2><p class="section-copy">${t('biodataCopy')}</p><div class="step-dots">${[0,1,2,3].map(i=>`<i class="${i<bioIndex?'done':i===bioIndex?'current':''}"></i>`).join('')}</div><div class="note">${t('noFace')}</div></aside></section>`;
}
function saveBioAndContinue(skip=false) {
  const item = BIO_STEPS[bioIndex];
  const input = document.getElementById('bioValue');
  if (item.field === 'lifestyle' && !state.profile.lifestyle) { toast(state.language==='id'?'Pilih aktivitas yang paling sesuai.':'Choose the closest daily activity.'); return; }
  if (!skip && item.field !== 'lifestyle') {
    const value = input?.value?.trim() || '';
    if (item.required && !value) { input?.focus(); return; }
    if (item.field === 'age' && !value) { input?.focus(); return; }
    state.profile[item.field] = value;
  }
  if (bioIndex === 3) { if (bioEditing) { bioEditing=false; bioIndex=0; state.page='profile'; } else { state.pipelineStep = 4; state.page = 'avatar'; } }
  else { bioIndex++; state.pipelineStep = bioIndex; }
  persist(); render();
}

// --- Skincare and makeup journeys -------------------------------------------------------------------
const Q = {
 skincare: [
  {id:'feel',title:'skinQ1',desc:'skinQ1d',multi:false,opts:[['dry','🏜️','Dry or tight','Kering / terasa tertarik'],['oily','💧','Oily or shiny','Berminyak / mudah mengilap'],['combo','🌗','Combination','Kombinasi'],['normal','🌿','Mostly balanced','Cenderung seimbang'],['sensitive','🪷','Easily reactive','Mudah bereaksi']]},
  {id:'concerns',title:'skinQ2',desc:'skinQ2d',multi:true,opts:[['dehydration','💦','Dehydration','Kulit terasa kurang lembap'],['texture','🫧','Uneven texture','Tekstur tidak merata'],['breakouts','🌱','Breakouts','Jerawat / breakout'],['redness','🌸','Redness or discomfort','Kemerahan / tidak nyaman'],['pores','🔎','Visible pores','Tampilan pori'],['dullness','✨','Dull-looking skin','Kulit tampak kusam'],['none','🤍','Nothing specific','Tidak ada fokus khusus']]},
  {id:'goal',title:'skinQ3',desc:'skinQ3d',multi:false,opts:[['hydrate','💧','Comfort and hydration','Kenyamanan dan hidrasi'],['calm','🌿','A calmer-feeling routine','Rutinitas yang terasa menenangkan'],['clean','🫧','A fresh, clean finish','Rasa bersih dan segar'],['sun','☀️','Daily sun-care consistency','Konsistensi sun-care harian'],['simple','🕊️','A simpler routine','Rutinitas yang lebih sederhana']]},
  {id:'time',title:'skinQ4',desc:'skinQ4d',multi:false,opts:[['quick','⚡','Around 2 minutes','Sekitar 2 menit'],['medium','⏳','5–10 minutes','5–10 menit'],['slow','🧖','I enjoy a longer ritual','Suka ritual yang lebih panjang']]},
  {id:'sun',title:'skinQ5',desc:'skinQ5d',multi:false,opts:[['often','🌞','Most days','Hampir setiap hari'],['sometimes','🌤️','A few days a week','Beberapa hari seminggu'],['rare','🏠','Rarely','Jarang']]},
  {id:'texture',title:'skinQ6',desc:'skinQ6d',multi:false,opts:[['watery','💧','Watery and light','Cair dan ringan'],['serum','🪄','Silky serum','Serum yang lembut'],['cream','☁️','Creamy and cushiony','Krim yang rich dan nyaman'],['foam','🫧','Foamy / fresh','Berbusa / terasa segar'],['any','🌈','Open to anything','Terbuka untuk mencoba']]}
 ],
 makeup: [
  {id:'finish',title:'mkQ1',desc:'mkQ1d',multi:false,opts:[['dewy','💧','Dewy','Glowy dan lembap'],['matte','🪞','Soft matte','Matte lembut'],['radiant','✨','Radiant','Bercahaya'],['satin','🌷','Satin','Satin'],['mix','🎨','A mix, depending on mood','Sesuai suasana hati']]},
  {id:'style',title:'mkQ2',desc:'mkQ2d',multi:false,opts:[['natural','🌿','Fresh and natural','Fresh dan natural'],['minimal','🕊️','Minimal and polished','Minimal dan rapi'],['romantic','🌹','Soft romantic','Romantis lembut'],['bold','🔥','Bold and expressive','Bold dan ekspresif'],['experimental','🪩','Experimental','Eksperimental']]},
  {id:'focus',title:'mkQ3',desc:'mkQ3d',multi:false,opts:[['base','🎭','Base and complexion','Base dan complexion'],['eyes','👁️','Eyes','Mata'],['cheeks','🌸','Cheeks','Pipi'],['lips','💋','Lips','Bibir'],['all','💄','The full look','Full look']]},
  {id:'colour',title:'mkQ4',desc:'mkQ4d',multi:false,opts:[['harmony','🪷','Colours that blend together','Warna yang saling menyatu'],['contrast','⚡','Unexpected colour contrast','Kontras warna yang tak terduga'],['mono','🍇','Monochrome colour stories','Palet monokrom'],['seasonal','🍂','I follow my mood','Mengikuti suasana hati']]},
  {id:'coverage',title:'mkQ5',desc:'mkQ5d',multi:false,opts:[['sheer','🫧','Sheer / light','Tipis / ringan'],['medium','🌷','Medium','Medium'],['full','🎬','Full coverage','Full coverage'],['none','🤍','I often skip base products','Sering tanpa base']]},
  {id:'feeling',title:'mkQ6',desc:'mkQ6d',multi:false,opts:[['play','🎨','Playful and creative','Playful dan kreatif'],['confident','✨','Confident','Percaya diri'],['comfortable','☁️','Comfortable in my own skin','Nyaman dengan diri sendiri'],['different','🪩','Free to be different','Bebas menjadi berbeda']]}
 ]
};
function questionText(option, field) {
  if (state.language === 'id') return option[field] || option.subId || option.labelId || option.label;
  return option.label || option.sub || option.labelId || '';
}
function activeQuiz() { return Q[quizKind]; }
function selectedValue(question) { return state[quizKind].answers[question.id] ?? (question.multi ? [] : ''); }
function renderQuizPage(kind, pipeline=false) {
  quizKind = kind;
  const questions = activeQuiz();
  const index = Math.min(quizIndex, questions.length-1);
  const q = questions[index];
  const selected = selectedValue(q);
  const percent = Math.round((index/questions.length)*100);
  const title = kind === 'skincare' ? t('skinTitle') : t('makeupTitle');
  const copy = kind === 'skincare' ? t('skinCopy') : t('makeupCopy');
  const optionMarkup = q.opts.map(([value,emoji,labelEn,labelId]) => {
    const chosen = q.multi ? selected.includes(value) : selected===value;
    const label = state.language==='id'?labelId:labelEn;
    return `<button class="option ${chosen?'selected':''}" data-quiz-answer="${value}"><span class="emoji">${emoji}</span><span>${label}</span></button>`;
  }).join('');
  const questionTitle = t(q.title), questionDesc = t(q.desc);
  return `<section class="page"><div class="page-head"><div><div class="eyebrow">${pipeline?'JOURNEY PIPELINE':t(kind==='skincare'?'navSkin':'navMakeup')}</div><h1>${title}</h1><p>${copy}</p></div><span class="pill">${t('questionOf',{n:index+1,total:questions.length})}</span></div>
   <div class="step-shell"><div class="panel step-main" style="min-height:440px"><div class="step-counter"><span>${t(kind==='skincare'?'navSkin':'navMakeup')} · ${index+1}/${questions.length}</span><span>${percent}%</span></div><div class="progress-line"><i style="width:${(index+1)/questions.length*100}%"></i></div><div class="eyebrow" style="margin-top:24px">${kind==='skincare'?'01 · SKIN PREFERENCES':'02 · MAKEUP PREFERENCES'}</div><h1>${questionTitle}</h1><p>${questionDesc}</p><div class="option-grid">${optionMarkup}</div><div class="actions"><button class="btn tertiary" id="quizBack" ${index===0?'disabled':''}>← ${t('back')}</button><button class="btn primary" id="quizNext" ${(!selected || (Array.isArray(selected)&&!selected.length))?'disabled':''}>${index===questions.length-1?(kind==='skincare'?t('finishSkincare'):t('finishMakeup')):t('next')+' →'}</button></div></div>
    <aside class="panel step-side"><div class="eyebrow">${t('journeyProgress')}</div><h2 class="section-title">${kind==='skincare'?'🫧':'💄'} ${kind==='skincare'?t('stepSkin'):t('stepMakeup')}</h2><p class="section-copy">${state.language==='id'?'Satu pertanyaan dalam satu waktu. Kamu bisa kembali dan mengubah jawaban.':'One question at a time. You can always go back and change an answer.'}</p><div class="step-dots">${questions.map((_,i)=>`<i class="${i<index?'done':i===index?'current':''}"></i>`).join('')}</div><div class="note">${t('matchNote')}</div></aside></div></section>`;
}
function finishQuiz(kind) {
  const alreadyDone = state[kind].done;
  state[kind].done = true;
  if (!alreadyDone) addPoints(30, kind==='skincare'?'Skin Ritual Explorer':'Makeup Explorer');
  if (kind==='skincare' && !state.makeup.done) {
    if (!state.completed) { state.pipelineStep=6; state.page='makeup'; quizKind='makeup'; quizIndex=0; persist(); render(); return; }
  }
  if (kind==='makeup' && !state.completed) {
    state.pipelineStep=7; state.page='finish'; persist(); render(); return;
  }
  state.page='home'; quizIndex=0; quizReturnToPipeline=false; persist(); render(); toast(t('quizDone'));
}

// --- Avatar: custom, small procedural chibi model rendered inline with Three.js -----------------------
const SKIN_SWATCHES = ['#f2cbb8','#dca78b','#c98d70','#b9785e','#8c553f','#603a31','#432b29'];
const HAIR_SWATCHES = ['#231d24','#49302b','#75472f','#b36c42','#d4b18a','#d6c9c9','#573d77','#b65f86'];
const EYE_SWATCHES = ['#342320','#69513b','#527a68','#53738d','#78618d'];
const OUTFIT_SWATCHES = ['#87546c','#b66f82','#d9b3ba','#8c9f91','#677b9e','#d4a96f','#3c394c','#f0e5df'];
const HAIR_STYLES = [['bob','hairBob'],['long','hairLong'],['pony','hairPony'],['curly','hairCurly'],['bun','hairBun'],['hijab','hairHijab']];
function avatarPage() {
 const a=state.avatar;
 return `<section class="page">${header(t('avatarMenuTitle'),t('avatarMenuCopy'),'PERSONALISASI AVATAR')}
 <div class="avatar-layout"><div class="avatar-stage"><span class="avatar-stage-label">✿ YOUR DIGITAL MUSE</span><canvas id="avatarCanvas" aria-label="Interactive stylised 3D avatar"></canvas><span class="avatar-stage-hint">${t('avatarHint')}</span></div>
 <div class="avatar-tools"><div class="panel tool-panel"><h3>${t('shapeFace')}</h3>
  ${rangeControl('face',t('face'),.75,1.25,.01)}${rangeControl('head',t('head'),.8,1.2,.01)}${rangeControl('body',t('body'),.75,1.25,.01)}${rangeControl('eyesize',t('eyesize'),.75,1.4,.01)}
 </div><div class="panel tool-panel"><h3>${t('styling')}</h3><div class="field"><label>${state.language==='id'?'Gaya rambut':'Hairstyle'}</label><div class="select-chips">${HAIR_STYLES.map(([v,k])=>`<button class="chip ${a.hairStyle===v?'selected':''}" data-hair-style="${v}">${t(k)}</button>`).join('')}</div></div>
  ${swatchPicker('skin',t('skinTone'),SKIN_SWATCHES)}${swatchPicker('hair',t('hairColor'),HAIR_SWATCHES)}${swatchPicker('eyes',t('eyeColor'),EYE_SWATCHES)}${swatchPicker('outfit',t('outfit'),OUTFIT_SWATCHES)}${swatchPicker('lip',t('lips'),['#a23d55','#ba6477','#d18b8e','#874055','#6e3044'])}${swatchPicker('blush',t('blush'),['#d47d82','#e7a49c','#c86b80','#b96767'])}
  <div class="actions" style="margin-top:12px"><button class="btn secondary" id="toggleGlasses">${a.glasses?'✓ ':''}${state.language==='id'?'Kacamata':'Glasses'}</button><button class="btn secondary" id="toggleEarrings">${a.earrings?'✓ ':''}${state.language==='id'?'Anting':'Earrings'}</button><button class="btn tertiary" id="randomAvatar">✧ ${state.language==='id'?'Acak gaya':'Surprise me'}</button></div>
 </div><div class="panel tool-panel"><div class="avatar-actions"><button class="btn primary" id="saveAvatar">${state.language==='id'?'Simpan avatar':'Save avatar'}</button><button class="btn tertiary" id="resetAvatar">${state.language==='id'?'Reset':'Reset'}</button></div><p class="small muted" style="margin:12px 0 0">${t('stylingHint')} ${t('noFace')}</p></div></div></div></section>`;
}
function rangeControl(key,label,min,max,step) {
 const val=state.avatar[key];
 return `<div class="control-row"><label for="av-${key}">${label}</label><input id="av-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-avatar-range="${key}"><output>${Number(val).toFixed(2)}</output></div>`;
}
function swatchPicker(key,label,colors) {
 const active=state.avatar[key==='skin'?'skin':key==='hair'?'hair':key==='eyes'?'eyes':key];
 return `<div class="field"><label>${label}</label><div class="swatches">${colors.map(c=>`<button class="swatch ${active===c?'selected':''}" style="background:${c}" data-avatar-color="${key}" data-color="${c}" aria-label="${c}" title="${c}"></button>`).join('')}</div></div>`;
}
function makeMaterial(color, roughness=.76, metalness=0) { return new THREE.MeshStandardMaterial({color,roughness,metalness}); }
function createCuteAvatar(canvas) {
 if (!THREE || !canvas) { if(canvas) canvas.insertAdjacentHTML('afterend',`<div class="avatar-stage-fallback">A 3D preview needs an internet connection to load Three.js.<br>You can still edit and save your avatar settings.</div>`); return null; }
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)); renderer.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene(); const camera=new THREE.PerspectiveCamera(31,1,.1,40); camera.position.set(0,1.2,5.25); camera.lookAt(0,1.05,0);
 scene.add(new THREE.HemisphereLight(0xfff6f0,0x65546d,2.1));
 const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(2.5,4,4);scene.add(key);
 const fill=new THREE.DirectionalLight(0xf4c5d5,.85);fill.position.set(-3,2,-2);scene.add(fill);
 const group=new THREE.Group();scene.add(group);
 const materials={};
 const sphereGeo=new THREE.SphereGeometry(1,22,16);
 const addSphere=(parent,mat,pos,scale,geo=sphereGeo)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);m.scale.set(...scale);parent.add(m);return m;};
 const rebuild=()=>{
   while(group.children.length){const c=group.children[0];group.remove(c);if(c.geometry && c.geometry!==sphereGeo)c.geometry.dispose();if(c.material && !Array.isArray(c.material))c.material.dispose();}
   const a=state.avatar;
   const skin=makeMaterial(a.skin,.82), hair=makeMaterial(a.hair,.9), eyeWhite=makeMaterial('#fff8f2',.35), iris=makeMaterial(a.eyes,.32), black=makeMaterial('#241b21',.25), outfit=makeMaterial(a.outfit,.82), lip=makeMaterial(a.lip,.55), blush=makeMaterial(a.blush,.9), gold=makeMaterial('#d8b16f',.28,.5), shoe=makeMaterial('#4a3546',.72);
   // Legs and shoes: softened rounded shapes keep the character cute and low-poly-light.
   addSphere(group,skin,[-.145,.40,0],[.105,.34,.12]); addSphere(group,skin,[.145,.40,0],[.105,.34,.12]);
   addSphere(group,shoe,[-.15,.10,.08],[.14,.09,.21]); addSphere(group,shoe,[.15,.10,.08],[.14,.09,.21]);
   // Torso and neck.
   addSphere(group,outfit,[0,.91,0],[.34*a.body,.43,.24]); addSphere(group,skin,[0,1.25,0],[.105,.17,.11]);
   const leftArm=addSphere(group,skin,[-.39,.99,0],[.105,.31,.11]);leftArm.rotation.z=-.22;
   const rightArm=addSphere(group,skin,[.39,.99,0],[.105,.31,.11]);rightArm.rotation.z=.22;
   addSphere(group,skin,[-.42,.72,.01],[.095,.1,.1]);addSphere(group,skin,[.42,.72,.01],[.095,.1,.1]);
   // Oversized adjustable head.
   const head=addSphere(group,skin,[0,1.72,0],[.43*a.face,.48*a.head,.37]);
   // Ear details.
   addSphere(group,skin,[-.425,1.68,0],[.09,.12,.075]);addSphere(group,skin,[.425,1.68,0],[.09,.12,.075]);
   // Hair cap and configurable shape.
   const cap=addSphere(group,hair,[0,1.99,-.025],[.455*a.head,.33,.40]);
   const style=a.hairStyle;
   if(style==='bob'||style==='long'||style==='curly'||style==='pony'||style==='bun'){
     addSphere(group,hair,[-.37,1.69,-.02],[.13,style==='long'?.54:.32,.19]);
     addSphere(group,hair,[.37,1.69,-.02],[.13,style==='long'?.54:.32,.19]);
   }
   if(style==='long'){addSphere(group,hair,[-.27,1.26,-.08],[.13,.45,.16]);addSphere(group,hair,[.27,1.26,-.08],[.13,.45,.16]);}
   if(style==='pony'){addSphere(group,hair,[.42,1.74,-.24],[.17,.33,.15]);addSphere(group,hair,[.48,1.43,-.22],[.12,.31,.12]);}
   if(style==='curly'){for(let i=0;i<9;i++){const ang=i/9*Math.PI*2;addSphere(group,hair, [Math.cos(ang)*.39,1.91+Math.sin(ang)*.17,-.005],[.13,.14,.13]);}}
   if(style==='bun'){addSphere(group,hair,[0,2.27,-.12],[.18,.18,.18]);}
   if(style==='hijab'){
     const scarf=makeMaterial(a.hair,.94);addSphere(group,scarf,[0,1.81,-.015],[.49,.52,.42]);
     addSphere(group,scarf,[0,1.35,-.04],[.48,.27,.29]);
     addSphere(group,scarf,[-.30,1.48,-.02],[.20,.30,.22]);addSphere(group,scarf,[.30,1.48,-.02],[.20,.30,.22]);
     // face opening is kept clear with a softly framed oval.
   } else {
     addSphere(group,hair,[-.16,2.02,.26],[.19,.14,.12]); addSphere(group,hair,[.08,2.08,.27],[.22,.13,.12]);
   }
   // Eyes, pupils, brows, little nose and smile.
   const eyeY=1.72, eyeZ=.337, eyeX=.155*a.face;
   const eyeL=addSphere(group,eyeWhite,[-eyeX,eyeY,eyeZ],[.086*a.eyesize,.103*a.eyesize,.042]);
   const eyeR=addSphere(group,eyeWhite,[eyeX,eyeY,eyeZ],[.086*a.eyesize,.103*a.eyesize,.042]);
   addSphere(group,iris,[-eyeX,eyeY-.005,eyeZ+.035],[.045*a.eyesize,.061*a.eyesize,.022]);
   addSphere(group,iris,[eyeX,eyeY-.005,eyeZ+.035],[.045*a.eyesize,.061*a.eyesize,.022]);
   addSphere(group,black,[-eyeX,eyeY-.005,eyeZ+.052],[.019,.032,.012]);addSphere(group,black,[eyeX,eyeY-.005,eyeZ+.052],[.019,.032,.012]);
   const brow=makeMaterial(a.hair,.85);const b1=addSphere(group,brow,[-eyeX,1.86,.32],[.08,.018,.025]);b1.rotation.z=.12;const b2=addSphere(group,brow,[eyeX,1.86,.32],[.08,.018,.025]);b2.rotation.z=-.12;
   addSphere(group,skin,[0,1.63,.368],[.045,.055,.04]);
   addSphere(group,lip,[0,1.51,.351],[.075,.025,.025]);
   addSphere(group,blush,[-.27,1.56,.29],[.09,.042,.018]);addSphere(group,blush,[.27,1.56,.29],[.09,.042,.018]);
   if(a.makeup>.2){addSphere(group,lip,[-eyeX,1.83,.352],[.09,.028,.018]);addSphere(group,lip,[eyeX,1.83,.352],[.09,.028,.018]);}
   if(a.glasses){const frame=makeMaterial('#5b4655',.4,.15);for(const x of [-eyeX,eyeX]){const ring=new THREE.Mesh(new THREE.TorusGeometry(.105,.012,6,20),frame);ring.position.set(x,eyeY,eyeZ+.06);group.add(ring);}const bridge=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.13,8),frame);bridge.rotation.z=Math.PI/2;bridge.position.set(0,eyeY,eyeZ+.06);group.add(bridge);}
   if(a.earrings){for(const x of [-.46,.46]){const e=new THREE.Mesh(new THREE.TorusGeometry(.045,.01,6,14),gold);e.position.set(x,1.51,.03);group.add(e);}}
   // Floating floor and soft pedestal.
   const base=new THREE.Mesh(new THREE.CylinderGeometry(.58,.65,.12,40),makeMaterial('#fff9f6',.48));base.position.y=.02;group.add(base);
   group.position.y=.02;
   avatarRuntime.blinkTargets=[eyeL,eyeR];avatarRuntime.armTargets=[leftArm,rightArm];
 };
 avatarRuntime={renderer,scene,camera,group,canvas,rebuild,blinkTargets:[],armTargets:[],drag:false,lastX:0,lastY:0,zoom:5.25,disposed:false};
 rebuild();
 const resize=()=>{if(avatarRuntime?.disposed)return;const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
 const ro=new ResizeObserver(resize);ro.observe(canvas);avatarRuntime.ro=ro;resize();
 canvas.addEventListener('pointerdown',e=>{avatarRuntime.drag=true;avatarRuntime.lastX=e.clientX;avatarRuntime.lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointerup',()=>avatarRuntime.drag=false);canvas.addEventListener('pointercancel',()=>avatarRuntime.drag=false);
 canvas.addEventListener('pointermove',e=>{if(!avatarRuntime.drag)return;const dx=e.clientX-avatarRuntime.lastX;avatarRuntime.lastX=e.clientX;avatarRuntime.group.rotation.y+=dx*.009;});
 canvas.addEventListener('wheel',e=>{e.preventDefault();avatarRuntime.zoom=Math.max(4,Math.min(7,avatarRuntime.zoom+e.deltaY*.004));camera.position.z=avatarRuntime.zoom;},{passive:false});
 const start=performance.now();
 const animate=()=>{if(!avatarRuntime||avatarRuntime.disposed)return;const time=(performance.now()-start)/1000;group.position.y=.02+Math.sin(time*1.4)*.025;group.rotation.y+=avatarRuntime.drag?0:0;const blink=(Math.sin(time*2.15)>0.985)?0.12:1;for(const eye of avatarRuntime.blinkTargets)eye.scale.y=.103*state.avatar.eyesize*blink;avatarRuntime.armTargets[1].rotation.z=.22+Math.sin(time*1.6)*.035;renderer.render(scene,camera);avatarRuntime.frame=requestAnimationFrame(animate);};
 animate();return avatarRuntime;
}
function destroyAvatarRuntime(){if(!avatarRuntime)return;avatarRuntime.disposed=true;cancelAnimationFrame(avatarRuntime.frame);avatarRuntime.ro?.disconnect();avatarRuntime.renderer.dispose();avatarRuntime=null;}
function initAvatar(){destroyAvatarRuntime();const canvas=document.getElementById('avatarCanvas');if(canvas)createCuteAvatar(canvas);}
function rebuildAvatarSoon(){clearTimeout(avatarBuildTimer);avatarBuildTimer=setTimeout(()=>{if(avatarRuntime&&!avatarRuntime.disposed)avatarRuntime.rebuild();},110);}
function randomizeAvatar(){const pick=a=>a[Math.floor(Math.random()*a.length)];state.avatar.skin=pick(SKIN_SWATCHES);state.avatar.hair=pick(HAIR_SWATCHES);state.avatar.eyes=pick(EYE_SWATCHES);state.avatar.outfit=pick(OUTFIT_SWATCHES);state.avatar.hairStyle=pick(HAIR_STYLES.map(x=>x[0]));state.avatar.face=.85+Math.random()*.3;state.avatar.head=.9+Math.random()*.2;state.avatar.body=.9+Math.random()*.2;persist();render();}

// --- Dashboard, profile, palette, products and share card -------------------------------------------
function homePage(){
 const tasks=[['profile','stepProfile',!!state.profile.name],['avatar','stepAvatar',!!state.avatar],['skincare','stepSkin',state.skincare.done],['makeup','stepMakeup',state.makeup.done]];
 const done=tasks.filter(x=>x[2]).length;
 const menu=[['profile','♡','profileTitle','profileCopy'],['avatar','✿','avatarMenuTitle','avatarMenuCopy'],['skincare','❀','skinMenuTitle','skinMenuCopy'],['makeup','✧','makeupMenuTitle','makeupMenuCopy'],['palette','◉','paletteTitle','paletteCopy'],['products','▧','productTitle','productCopy']];
 return `<section class="page"><div class="hero-card"><div class="eyebrow">#CantikGakHarusSama</div><h1>${t('homeTitle',{name:esc(state.profile.name)})}</h1><p>${t('homeCopy')}</p><span class="pill" style="background:#fff2;color:white;border-color:#fff4">✦ ${state.xp} XP · ${state.badges.length} badges</span></div>
 <div class="grid two" style="margin-top:20px;align-items:stretch"><div class="panel pad"><div class="eyebrow">${t('journeyProgress')}</div><h2 class="section-title">${done}/4 ${state.language==='id'?'bagian perjalanan':'journey sections'}</h2><div class="progress" style="margin:15px 0"><i style="width:${done/4*100}%"></i></div>${tasks.map(([id,label,complete])=>`<div class="task-row"><div><strong>${t(label)}</strong><small>${complete?t('done'):t('maybeLater')}</small></div><span class="status-badge">${complete?'✓ '+t('done'):t('open')}</span></div>`).join('')}<div class="actions" style="margin-top:15px"><button class="btn primary" data-page="${!state.skincare.done?'skincare':!state.makeup.done?'makeup':'passport'}">${t('resume')} →</button></div></div>
 <div class="panel pad"><div class="eyebrow">#CantikGakHarusSama</div><h2 class="section-title" style="font-size:1.8rem">${state.language==='id'?'Beda wajah, sama berharganya.':'Different faces. Equal beauty.'}</h2><p class="section-copy">${state.language==='id'?'Warna kulit bukan skor. Rutinitas dan makeup adalah pilihan ekspresi, bukan kewajiban untuk menjadi orang lain.':'Skin tone is not a score. Skincare and makeup are forms of expression, not requirements to become someone else.'}</p><div class="grid three"><div class="stat"><b>${state.xp}</b><span>${t('points')}</span></div><div class="stat"><b>${state.badges.length}</b><span>${t('earned')}</span></div><div class="stat"><b>${state.savedProducts.length}</b><span>${t('picks')}</span></div></div></div></div>
 <div class="menu-cards">${menu.map(([id,ic,title,desc])=>`<button class="menu-card" data-page="${id}"><span class="emoji">${ic}</span><h3>${t(title)}</h3><p>${t(desc)}</p></button>`).join('')}</div></section>`;
}
function profilePage(){
 const p=state.profile;
 const rows=[['name',t('nameLabel'),p.name],['age',t('ageLabel'),p.age?t('age'+p.age):''],['city',t('cityLabel'),p.city],['lifestyle',t('lifeLabel'),p.lifestyle?t('life'+({indoor:1,outdoor:2,mixed:3,active:4,changing:5}[p.lifestyle])):'']];
 return `<section class="page">${header(t('profileTitle'),t('profileCopy'),'BEAUTY PROFILE')}<div class="grid two"><div class="panel pad"><h2 class="section-title">${t('biodata')}</h2><div class="profile-grid">${rows.map(([k,label,value])=>`<div class="profile-field"><small>${label}</small><b>${esc(value||t('noAnswer'))}</b></div>`).join('')}</div><div class="actions" style="margin-top:18px"><button class="btn primary" id="editBio">${t('editProfile')}</button></div></div><div class="panel pad"><h2 class="section-title">${state.language==='id'?'Pilihan tersimpan':'Saved preferences'}</h2><div class="task-row"><div><strong>${t('stepAvatar')}</strong><small>${t(state.avatar.hairStyle==='hijab'?'hairHijab':'hair'+state.avatar.hairStyle[0].toUpperCase()+state.avatar.hairStyle.slice(1))}</small></div><button class="btn secondary" data-page="avatar">${t('edit')}</button></div><div class="task-row"><div><strong>${t('stepSkin')}</strong><small>${state.skincare.done?t('done'):t('noAnswer')}</small></div><button class="btn secondary" data-page="skincare">${t('edit')}</button></div><div class="task-row"><div><strong>${t('stepMakeup')}</strong><small>${state.makeup.done?t('done'):t('noAnswer')}</small></div><button class="btn secondary" data-page="makeup">${t('edit')}</button></div></div></div><div class="privacy" style="margin-top:18px">${t('localNote')} ${t('noFace')}</div></section>`;
}
function palettePage(){
 const p=state.palette;const color=`hsla(${p.h},${p.s}%,${p.l}%,${p.a/100})`;
 const shades=[0,30,180,330].map((x,i)=>`hsla(${(p.h+x)%360},${p.s}%,${Math.max(15,Math.min(90,p.l+(i===1?14:i===2?-12:0)))}%,${p.a/100})`);
 return `<section class="page">${header(t('paletteTitle'),t('paletteCopy'),'COLOUR STUDIO')}<div class="palette-layout"><div class="panel pad"><h2 class="section-title">${state.language==='id'?'Warna pilihanmu':'Your colour'}</h2><div id="paletteMainColor" style="height:170px;border-radius:19px;background:${color};box-shadow:inset 0 0 0 1px #0001"></div><p style="font-weight:950;color:var(--wine);font-size:1.1rem">${color}</p><div class="actions"><button class="btn secondary" id="rotateHue">↻ ${state.language==='id'?'Putar hue':'Rotate hue'}</button><button class="btn tertiary" id="randomPalette">✧ ${state.language==='id'?'Acak':'Surprise me'}</button><button class="btn primary" id="savePalette">♡ ${t('savePick')}</button></div></div><div class="panel pad"><div class="range-wrap"><label><span>Hue</span><output>${p.h}°</output></label><input type="range" min="0" max="359" value="${p.h}" data-palette="h"></div><div class="range-wrap"><label><span>${state.language==='id'?'Saturasi':'Saturation'}</span><output>${p.s}%</output></label><input type="range" min="0" max="100" value="${p.s}" data-palette="s"></div><div class="range-wrap"><label><span>${state.language==='id'?'Terang / gelap':'Lightness'}</span><output>${p.l}%</output></label><input type="range" min="5" max="95" value="${p.l}" data-palette="l"></div><div class="range-wrap"><label><span>Alpha</span><output>${p.a}%</output></label><input type="range" min="5" max="100" value="${p.a}" data-palette="a"></div><div class="palette-preview" id="paletteSwatchPreview" style="height:110px;border-radius:15px;overflow:hidden">${shades.map(s=>`<i style="background:${s}"></i>`).join('')}</div><h3 class="section-title" style="margin-top:20px">${state.language==='id'?'Palet tersimpan':'Saved palettes'}</h3>${state.palettes.length?state.palettes.map((x,i)=>`<button class="chip" data-palette-load="${i}"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:-2px;background:hsla(${x.h},${x.s}%,${x.l}%,${x.a/100})"></span> ${esc(x.name)}</button>`).join(' '):`<span class="muted small">${t('noAnswer')}</span>`}</div></div></section>`;
}
function formatMoney(value){return new Intl.NumberFormat(state.language==='id'?'id-ID':'en-US',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(value);}
function productList(){
 let list=CATALOGUE.filter(p=>productFilter==='all'||p.category===productFilter);
 if(productSearch)list=list.filter(p=>(p.name+' '+(p.tags||[]).join(' ')+' '+p.description).toLowerCase().includes(productSearch.toLowerCase()));
 return list;
}
function scoreProducts(category){
 const answers=category==='skincare'?state.skincare.answers:state.makeup.answers;
 return CATALOGUE.filter(p=>p.category===category).map(p=>{
  let score=0;const tags=p.tags||[];
  const add=(tag,n=2)=>{if(tags.includes(tag))score+=n;};
  if(category==='skincare'){
   if(answers.concerns?.includes('dehydration')||answers.goal==='hydrate')add('hydration',5);
   if(answers.sun==='often'||answers.goal==='sun')add('sun-care',6);
   if(answers.texture==='watery')add('essence',4);if(answers.texture==='serum')add('serum',4);if(answers.texture==='cream')add('hydration',3);if(answers.texture==='foam')add('cleanse',3);
   if(answers.goal==='clean')add('cleanse',4);if(answers.time==='quick')add('sun-care',2);
  } else {
   if(answers.finish==='dewy')add('glow',5);if(answers.finish==='matte')add('matte',5);if(answers.finish==='radiant')add('radiant',5);
   if(answers.colour==='contrast')add('contrast',5);if(answers.focus==='lips')add('lips',6);if(answers.focus==='cheeks')add('cheek',6);if(answers.focus==='base')add('foundation',5);if(answers.focus==='base')add('base',3);
  }
  return {p,score};
 }).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.p);
}
function productCards(items){
 return items.map(p=>`<article class="product-card"><div class="product-image"><img src="${esc(p.image)}" alt="${esc(p.name)} product packshot" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"><div class="missing">${esc(p.name)}</div><span class="product-category">${p.category==='makeup'?t('makeup'):t('skin')}</span></div><h3>${esc(p.name)}</h3><div class="product-meta">${esc(p.size||'')}${p.shades?` · ${p.shades} ${state.language==='id'?'warna':'shades'}`:''}</div><div class="product-price">${formatMoney(p.price)}</div><p>${esc(p.description)}</p><div class="product-actions"><a class="btn primary" href="${esc(p.url)}">${state.language==='id'?'Lihat produk':'View product'} ↗</a><button class="btn secondary" data-save-product="${p.id}">${state.savedProducts.includes(p.id)?'✓ '+t('saved'):'♡ '+t('savePick')}</button></div><div class="product-meta" style="margin-top:9px">${state.language==='id'?'Sumber foto':'Photo source'}: <a href="${esc(p.imageSource)}">${esc(p.source||'Retailer')}</a></div></article>`).join('');
}
function productsPage(){
 const skinMatches=state.skincare.done?scoreProducts('skincare'):[];const makeupMatches=state.makeup.done?scoreProducts('makeup'):[];
 return `<section class="page">${header(t('productTitle'),t('productCopy'),'PRODUCT CABINET')}<div class="note">${t('photoNote')} ${t('matchNote')}</div>
 ${skinMatches.length?`<div class="panel pad" style="margin-top:18px"><h2 class="section-title">${state.language==='id'?'Eksplorasi skincare untuk preferensimu':'Skincare to explore'}</h2><div class="product-grid">${productCards(skinMatches)}</div></div>`:''}
 ${makeupMatches.length?`<div class="panel pad" style="margin-top:18px"><h2 class="section-title">${state.language==='id'?'Eksplorasi makeup untuk gayamu':'Makeup to explore'}</h2><div class="product-grid">${productCards(makeupMatches)}</div></div>`:''}
 <div class="catalogue-tools"><div class="filters"><button class="chip ${productFilter==='all'?'selected':''}" data-filter="all">${t('all')}</button><button class="chip ${productFilter==='skincare'?'selected':''}" data-filter="skincare">${t('skin')}</button><button class="chip ${productFilter==='makeup'?'selected':''}" data-filter="makeup">${t('makeup')}</button></div><input class="searchbox" id="productSearch" placeholder="${t('search')}" value="${esc(productSearch)}"></div><div class="product-grid" id="catalogueGrid">${productCards(productList())}</div><p class="small muted" style="margin-top:16px">${state.language==='id'?'Harga dan ketersediaan dapat berubah. Pastikan data produk dan hak penggunaan foto sebelum kampanye publik.':'Prices and availability may change. Confirm product details and image permissions before a public campaign.'}</p></section>`;
}
function passportPage(){
 return `<section class="page">${header(t('passportTitle'),t('passportCopy'),'YOUR BEAUTY PASSPORT')}<div class="grid two" style="align-items:start"><div class="passport-card" id="passportCard"><span class="eyebrow" style="color:#f4d8e1">SHISEIDO BEAUTY COMPANION</span><h2>${esc(state.profile.name)}’s<br>Beauty Passport</h2><div class="passport-avatar">✿</div><div class="eyebrow" style="color:#f1ceda">#CantikGakHarusSama</div><p>${state.language==='id'?'Beda wajah, sama berharganya.':'Different faces. Equal beauty.'}</p><p class="small">${state.skincare.done?'✦ Skincare profile':''} ${state.makeup.done?'✦ Makeup profile':''}</p></div><div class="panel pad"><div class="grid three"><div class="stat"><b>${state.xp}</b><span>${t('points')}</span></div><div class="stat"><b>${state.badges.length}</b><span>${t('earned')}</span></div><div class="stat"><b>${state.savedProducts.length}</b><span>${t('picks')}</span></div></div><h2 class="section-title" style="margin-top:20px">${state.language==='id'?'Lencana perjalanan':'Journey badges'}</h2>${state.badges.length?state.badges.map(b=>`<span class="achievement">✦ ${esc(b)}</span>`).join(''):`<p class="small muted">${t('noAnswer')}</p>`}<div class="actions" style="margin-top:18px"><button class="btn primary" id="downloadCard">${t('createCard')}</button><button class="btn secondary" id="downloadVideo">${t('createVideo')}</button></div><div class="privacy" style="margin-top:18px">${t('localNote')}</div><button class="btn tertiary" id="clearData" style="margin-top:15px">${t('clear')}</button></div></div></section>`;
}
function finishPage(){
 return `<section class="page step-shell"><div class="panel step-main"><div class="eyebrow">✦ ${t('done')}</div><h1>${t('finishTitle')}</h1><p>${t('finishCopy')}</p><div class="actions"><button class="btn primary" id="finishJourney">${t('start')} →</button></div></div><aside class="panel step-side"><div class="eyebrow">YOUR JOURNEY</div><div class="task-row"><strong>${t('stepProfile')}</strong><span class="status-badge">✓</span></div><div class="task-row"><strong>${t('stepAvatar')}</strong><span class="status-badge">✓</span></div><div class="task-row"><strong>${t('stepSkin')}</strong><span class="status-badge">✓</span></div><div class="task-row"><strong>${t('stepMakeup')}</strong><span class="status-badge">✓</span></div></aside></section>`;
}
function makeShareCanvas(){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const ctx=c.getContext('2d');
 const g=ctx.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#5d3551');g.addColorStop(.55,'#9c6680');g.addColorStop(1,'#dfb3bd');ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);
 for(let i=0;i<18;i++){ctx.beginPath();ctx.arc(90+(i*173)%900,100+(i*211)%1100,18+(i%4)*13,0,Math.PI*2);ctx.strokeStyle='#ffffff22';ctx.lineWidth=2;ctx.stroke();}
 ctx.textAlign='center';ctx.fillStyle='#f7e4eb';ctx.font='bold 25px Arial';ctx.fillText('SHISEIDO BEAUTY COMPANION',540,95);
 ctx.fillStyle='#fff';ctx.font='72px Georgia';ctx.fillText(`${state.profile.name}’s`,540,230);ctx.font='82px Georgia';ctx.fillText('Beauty Passport',540,325);
 const avatarGradient=ctx.createLinearGradient(350,400,730,830);avatarGradient.addColorStop(0,state.avatar.skin);avatarGradient.addColorStop(1,state.avatar.hair);
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(540,635,205,0,Math.PI*2);ctx.fill();ctx.fillStyle=avatarGradient;ctx.beginPath();ctx.arc(540,620,148,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=state.avatar.hair;ctx.beginPath();ctx.ellipse(540,535,146,90,0,Math.PI,Math.PI*2);ctx.fill();
 ctx.fillStyle=state.avatar.eyes;ctx.beginPath();ctx.arc(485,625,13,0,Math.PI*2);ctx.arc(595,625,13,0,Math.PI*2);ctx.fill();ctx.fillStyle=state.avatar.lip;ctx.beginPath();ctx.ellipse(540,690,35,10,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#fff';ctx.font='bold 28px Arial';ctx.fillText('YOUR BEAUTY STORY',540,930);
 ctx.font='40px Georgia';ctx.fillText(state.skincare.done?'Skincare explorer':'A story in progress',540,1010);ctx.font='32px Georgia';ctx.fillText(state.makeup.done?'Makeup expressionist':'',540,1065);
 ctx.font='bold 35px Arial';ctx.fillText('#CantikGakHarusSama',540,1235);ctx.font='21px Arial';ctx.fillText('BEDA WAJAH, SAMA BERHARGANYA.',540,1280);return c;
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function downloadPNG(){makeShareCanvas().toBlob(blob=>blob&&downloadBlob(blob,'beauty-passport.png'),'image/png');addPoints(10,'Storyteller');toast(t('copied'));}
function downloadVideo(){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){toast('WebM export is not supported in this browser.');return;}
 const c=makeShareCanvas(),ctx=c.getContext('2d'),stream=c.captureStream(24);let mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';let recorder;
 try{recorder=new MediaRecorder(stream,{mimeType:mime});}catch{toast('WebM export is unavailable.');return;}
 const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{downloadBlob(new Blob(chunks,{type:'video/webm'}),'beauty-passport.webm');stream.getTracks().forEach(x=>x.stop());addPoints(15,'Storyteller');};recorder.start();const start=performance.now();const draw=()=>{const elapsed=(performance.now()-start)/1000;const s=1+Math.sin(elapsed*2.4)*.012;ctx.save();ctx.translate(540,635);ctx.scale(s,s);ctx.translate(-540,-635);ctx.strokeStyle='#ffffffaa';ctx.lineWidth=6;ctx.beginPath();ctx.arc(540,635,210+Math.sin(elapsed*2)*8,0,Math.PI*2);ctx.stroke();ctx.restore();if(elapsed<5)requestAnimationFrame(draw);else recorder.state!=='inactive'&&recorder.stop();};draw();
}

// --- Render routing ---------------------------------------------------------------------------------
function render() {
  updateChrome();destroyAvatarRuntime();
  if (bioEditing) { main.innerHTML=renderBioStep(); return; }
  if (!state.completed) {
    const step=Number(state.pipelineStep||0);
    if (step<4) { bioIndex=step;main.innerHTML=renderBioStep();return; }
    if (step===4) { state.page='avatar';main.innerHTML=avatarPage();initAvatar();return; }
    if (step===5) { quizKind='skincare';quizIndex=state.skincare.index||0;main.innerHTML=renderQuizPage('skincare',true);return; }
    if (step===6) { quizKind='makeup';quizIndex=state.makeup.index||0;main.innerHTML=renderQuizPage('makeup',true);return; }
    if (step>=7) { main.innerHTML=finishPage();return; }
  }
  const page=state.page||'home';
  const map={home:homePage,profile:profilePage,avatar:avatarPage,skincare:()=>renderQuizPage('skincare'),makeup:()=>renderQuizPage('makeup'),palette:palettePage,products:productsPage,passport:passportPage};
  if (page==='avatar') {main.innerHTML=avatarPage();initAvatar();return;}
  if (page==='skincare'||page==='makeup') {quizKind=page;quizIndex=state[page].index||0;main.innerHTML=renderQuizPage(page);return;}
  main.innerHTML=(map[page]||homePage)();
}

// --- Events -----------------------------------------------------------------------------------------
document.addEventListener('click', e=>{
 const page=e.target.closest('[data-page]');if(page&&state.completed){if(page.dataset.page==='skincare'||page.dataset.page==='makeup'){quizIndex=0;state[page.dataset.page].index=0;}setPage(page.dataset.page);return;}
 const bioOpt=e.target.closest('[data-bio-option]');if(bioOpt){state.profile.lifestyle=bioOpt.dataset.bioOption;persist();render();return;}
 if(e.target.closest('#bioNext')){saveBioAndContinue();return;}
 if(e.target.closest('#bioSkip')){saveBioAndContinue(true);return;}
 if(e.target.closest('#saveAvatar')){
  if(!state.badges.includes('Muse Maker')) addPoints(20,'Muse Maker');
  if(!state.completed){state.pipelineStep=5;state.page='skincare';state.skincare.index=0;persist();render();}
  else{persist();toast(t('avatarSaved'));}
  return;
 }
 if(e.target.closest('#resetAvatar')){state.avatar={...DEFAULT_AVATAR};persist();render();toast(state.language==='id'?'Avatar direset.':'Avatar reset.');return;}
 if(e.target.closest('#randomAvatar')){randomizeAvatar();return;}
 if(e.target.closest('#toggleGlasses')){state.avatar.glasses=!state.avatar.glasses;persist();render();return;}
 if(e.target.closest('#toggleEarrings')){state.avatar.earrings=!state.avatar.earrings;persist();render();return;}
 const hs=e.target.closest('[data-hair-style]');if(hs){state.avatar.hairStyle=hs.dataset.hairStyle;persist();render();return;}
 const ac=e.target.closest('[data-avatar-color]');if(ac){const key=ac.dataset.avatarColor;state.avatar[key]=ac.dataset.color;persist();render();return;}
 const ans=e.target.closest('[data-quiz-answer]');if(ans){const questions=Q[quizKind];const q=questions[quizIndex];const val=ans.dataset.quizAnswer;let current=state[quizKind].answers[q.id]??(q.multi?[]:'');if(q.multi){current=current.includes(val)?current.filter(x=>x!==val):[...current,val];}else current=val;state[quizKind].answers[q.id]=current;state[quizKind].index=quizIndex;persist();render();return;}
 if(e.target.closest('#quizBack')){quizIndex=Math.max(0,quizIndex-1);state[quizKind].index=quizIndex;persist();render();return;}
 if(e.target.closest('#quizNext')){const questions=Q[quizKind],q=questions[quizIndex],v=state[quizKind].answers[q.id];if(!v||(Array.isArray(v)&&!v.length))return;if(quizIndex<questions.length-1){quizIndex++;state[quizKind].index=quizIndex;persist();render();}else finishQuiz(quizKind);return;}
 if(e.target.closest('#finishJourney')){state.completed=true;state.pipelineStep=8;state.page='home';addPoints(25,'Journey Starter');persist();render();toast(state.language==='id'?'Perjalanan dimulai!':'Your journey begins!');return;}
 if(e.target.closest('#editBio')){bioEditing=true;bioIndex=0;render();return;}
 if(e.target.closest('#savePalette')){state.palettes.push({...state.palette,name:`Palette ${state.palettes.length+1}`});addPoints(10,'Colour Collector');persist();render();return;}
 if(e.target.closest('#rotateHue')){state.palette.h=(state.palette.h+30)%360;persist();render();return;}
 if(e.target.closest('#randomPalette')){state.palette={h:Math.floor(Math.random()*360),s:25+Math.floor(Math.random()*75),l:25+Math.floor(Math.random()*55),a:60+Math.floor(Math.random()*41)};persist();render();return;}
 const pl=e.target.closest('[data-palette-load]');if(pl){state.palette={...state.palettes[Number(pl.dataset.paletteLoad)]};persist();render();return;}
 const filter=e.target.closest('[data-filter]');if(filter){productFilter=filter.dataset.filter;render();return;}
 const save=e.target.closest('[data-save-product]');if(save){const id=save.dataset.saveProduct;state.savedProducts=state.savedProducts.includes(id)?state.savedProducts.filter(x=>x!==id):[...state.savedProducts,id];persist();render();toast(t('saved'));return;}
 if(e.target.closest('#downloadCard')){downloadPNG();return;}
 if(e.target.closest('#downloadVideo')){downloadVideo();return;}
 if(e.target.closest('#clearData')){if(confirm(t('confirmClear'))){localStorage.removeItem(STORAGE_KEY);state=clone(DEFAULT_STATE);bioIndex=0;bioEditing=false;quizIndex=0;productFilter='all';render();toast(state.language==='id'?'Data lokal dihapus.':'Local data cleared.');}return;}
});

document.addEventListener('input',e=>{
 const range=e.target.closest('[data-avatar-range]');if(range){const key=range.dataset.avatarRange;state.avatar[key]=Number(range.value);const out=range.parentElement.querySelector('output');if(out)out.textContent=Number(range.value).toFixed(2);persist();rebuildAvatarSoon();return;}
 const pal=e.target.closest('[data-palette]');if(pal){state.palette[pal.dataset.palette]=Number(pal.value);const out=pal.parentElement.querySelector('output');if(out)out.textContent=pal.dataset.palette==='h'?`${pal.value}°`:`${pal.value}%`;const p=state.palette;const color=`hsla(${p.h},${p.s}%,${p.l}%,${p.a/100})`;const mainColor=document.getElementById('paletteMainColor');if(mainColor)mainColor.style.background=color;const swatches=document.getElementById('paletteSwatchPreview');if(swatches){const shades=[0,30,180,330].map((x,i)=>`hsla(${(p.h+x)%360},${p.s}%,${Math.max(15,Math.min(90,p.l+(i===1?14:i===2?-12:0)))}%,${p.a/100})`);[...swatches.children].forEach((el,i)=>el.style.background=shades[i]);}persist();return;}
 if(e.target.id==='productSearch'){productSearch=e.target.value;const page=document.getElementById('catalogueGrid');if(page)page.innerHTML=productCards(productList());}
});

document.addEventListener('change',e=>{
 if(e.target.id==='bioValue' && BIO_STEPS[bioIndex]?.field==='age'){state.profile.age=e.target.value;persist();}
});

document.addEventListener('click',e=>{
 if(e.target.closest('#langToggle')){state.language=state.language==='id'?'en':'id';persist();render();return;}
 if(e.target.closest('#themeToggle')){state.theme=state.theme==='dark'?'light':'dark';persist();render();return;}
});

document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&document.activeElement?.id==='bioValue'&&BIO_STEPS[bioIndex]?.type==='text'){e.preventDefault();saveBioAndContinue();}
});

// Restore the pipeline position and render the current step. A visitor may refresh without losing progress.
if(!state.completed){bioIndex=Math.max(0,Math.min(3,state.pipelineStep||0));}
render();
