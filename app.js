let THREE = null;
let HUMANFORGE = null;
try { THREE = await import('three'); }
catch (error) { console.warn('Three.js did not load.', error); }
try { HUMANFORGE = await import('humanforge/human'); }
catch (error) { console.warn('HumanForge did not load; the face studio will show a diagnostic message.', error); }

const main = document.getElementById('main');
const nav = document.getElementById('topNav');
const toastEl = document.getElementById('toast');
const CATALOGUE = window.BEAUTY_CATALOGUE || [];
const STORAGE_KEY = 'shiseidoBeautyCompanion.v4';
const OLD_KEY = 'shiseidoBeautyCompanion.v3';
const LEGACY_KEY = 'shiseidoBeautyCompanion.v2';
const HUMAN_ASSET_ROOT = 'https://cdn.jsdelivr.net/gh/abdulrehman043/humanforge@v0.5.0/assets/human';
const DEFAULT_HUMAN_CONFIG = {
  gender: 0, age: 0.15, muscle: 0.45, weight: 0.5, height: 0.5, proportions: 0.5,
  cupSize: 0.5, firmness: 0.5, african: 0.08, asian: 0.82, caucasian: 0.10,
  detail: {}, skin: 'young_asian_female', skinTint: '#ffffff', eyes: 'brownlight',
  eyebrows: 'eyebrow002', eyebrowColor: '#302018', eyelashes: 'eyelashes02',
  hair: 'long01', hairColor: '#302018', clothes: ['female_casualsuit01']
};
const DEFAULT_AVATAR = { humanConfig: JSON.parse(JSON.stringify(DEFAULT_HUMAN_CONFIG)), humanSection: 'face', done: false };
const DEFAULT_STATE = {
  profile: { name: '', age: '', city: '', lifestyle: '' },
  avatar: { ...DEFAULT_AVATAR },
  skincare: { answers: {}, done: false },
  makeup: { answers: {}, done: false, look: { lip:'#9b3d62', blush:'#c9798d', shadow:'#8d6b90', intensity:72, eyes:true, cheeks:true, lips:true } },
  pipelineStep: 0, completed: false, page: 'home', language: 'id', theme: 'light',
  xp: 0, badges: [], savedProducts: [], palette: { h: 338, s: 38, l: 63, a: 100 }, palettes: [],
  createdAt: new Date().toISOString()
};
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function loadState() {
  try {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (current) return mergeState(current);
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || localStorage.getItem(LEGACY_KEY) || 'null');
    if (old) {
      const migrated = mergeState(old);
      migrated.language = old.language === 'en' ? 'en' : 'id';
      migrated.page = old.completed ? 'home' : (old.page || 'home');
      return migrated;
    }
  } catch (e) { console.warn('Could not restore local profile.', e); }
  return clone(DEFAULT_STATE);
}
function mergeState(raw) {
  const s = clone(DEFAULT_STATE);
  s.profile = { ...s.profile, ...(raw.profile || {}) };
  s.avatar = { ...s.avatar, ...(raw.avatar || {}) };
  const incomingHuman = raw.avatar?.humanConfig || {};
  s.avatar.humanConfig = { ...s.avatar.humanConfig, ...incomingHuman,
    detail: { ...s.avatar.humanConfig.detail, ...(incomingHuman.detail || {}) },
    clothes: incomingHuman.clothes ? [...incomingHuman.clothes] : [...s.avatar.humanConfig.clothes] };
  s.skincare = { ...s.skincare, ...(raw.skincare || {}) };
  s.makeup = { ...s.makeup, ...(raw.makeup || {}), answers: { ...s.makeup.answers, ...(raw.makeup?.answers || {}) }, look: { ...s.makeup.look, ...(raw.makeup?.look || {}) } };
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
let humanPkg = null;
let humanPkgPromise = null;
let humanAvatar = null;
let humanAvatarPromise = null;
let humanAppliedConfig = '';
let humanViewerGeneration = 0;
let humanEditor = null;
let humanStage = null;
let humanSection = state.avatar.humanSection || 'face';
let humanPreviewMode = 'base';
let humanConfigTimer = null;
let humanMakeupDecalModule = null;
let humanBumpTexture = null;
let humanSkinSourceTexture = null;
let humanEvenSkinTexture = null;
let humanAssetError = null;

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
  {id:'goal',title:'skinQ3',desc:'skinQ3d',multi:true,opts:[['hydrate','💧','Comfort and hydration','Kenyamanan dan hidrasi'],['calm','🌿','A calmer-feeling routine','Rutinitas yang terasa menenangkan'],['clean','🫧','A fresh, clean finish','Rasa bersih dan segar'],['sun','☀️','Daily sun-care consistency','Konsistensi sun-care harian'],['simple','🕊️','A simpler routine','Rutinitas yang lebih sederhana']]},
  {id:'time',title:'skinQ4',desc:'skinQ4d',multi:false,opts:[['quick','⚡','Around 2 minutes','Sekitar 2 menit'],['medium','⏳','5–10 minutes','5–10 menit'],['slow','🧖','I enjoy a longer ritual','Suka ritual yang lebih panjang']]},
  {id:'sun',title:'skinQ5',desc:'skinQ5d',multi:false,opts:[['often','🌞','Most days','Hampir setiap hari'],['sometimes','🌤️','A few days a week','Beberapa hari seminggu'],['rare','🏠','Rarely','Jarang']]},
  {id:'texture',title:'skinQ6',desc:'skinQ6d',multi:false,opts:[['watery','💧','Watery and light','Cair dan ringan'],['serum','🪄','Silky serum','Serum yang lembut'],['cream','☁️','Creamy and cushiony','Krim yang rich dan nyaman'],['foam','🫧','Foamy / fresh','Berbusa / terasa segar'],['any','🌈','Open to anything','Terbuka untuk mencoba']]}
 ],
 makeup: [
  {id:'finish',title:'mkQ1',desc:'mkQ1d',multi:false,opts:[['dewy','💧','Dewy','Glowy dan lembap'],['matte','🪞','Soft matte','Matte lembut'],['radiant','✨','Radiant','Bercahaya'],['satin','🌷','Satin','Satin'],['mix','🎨','A mix, depending on mood','Sesuai suasana hati']]},
  {id:'style',title:'mkQ2',desc:'mkQ2d',multi:false,opts:[['natural','🌿','Fresh and natural','Fresh dan natural'],['minimal','🕊️','Minimal and polished','Minimal dan rapi'],['romantic','🌹','Soft romantic','Romantis lembut'],['bold','🔥','Bold and expressive','Bold dan ekspresif'],['experimental','🪩','Experimental','Eksperimental']]},
  {id:'focus',title:'mkQ3',desc:'mkQ3d',multi:true,opts:[['base','🎭','Base and complexion','Base dan complexion'],['eyes','👁️','Eyes','Mata'],['cheeks','🌸','Cheeks','Pipi'],['lips','💋','Lips','Bibir'],['all','💄','The full look','Full look']]},
  {id:'colour',title:'mkQ4',desc:'mkQ4d',multi:true,opts:[['harmony','🪷','Colours that blend together','Warna yang saling menyatu'],['contrast','⚡','Unexpected colour contrast','Kontras warna yang tak terduga'],['mono','🍇','Monochrome colour stories','Palet monokrom'],['seasonal','🍂','I follow my mood','Mengikuti suasana hati']]},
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
function makeupLabMarkup(compact=false){
 const look=state.makeup.look||DEFAULT_STATE.makeup.look;
 return `<div class="makeup-lab ${compact?'compact':''}"><div class="makeup-lab-head"><div><div class="eyebrow">${state.language==='id'?'MAKEUP PREVIEW LAB':'MAKEUP PREVIEW LAB'}</div><strong>${state.language==='id'?'Atur warna dan intensitas':'Adjust colour and intensity'}</strong></div><span class="pill">LIVE</span></div><div class="makeup-lab-colours"><label>${state.language==='id'?'Bibir':'Lips'}<input type="color" value="${look.lip}" data-makeup-look="lip"></label><label>${state.language==='id'?'Pipi':'Cheeks'}<input type="color" value="${look.blush}" data-makeup-look="blush"></label><label>${state.language==='id'?'Mata':'Eyes'}<input type="color" value="${look.shadow}" data-makeup-look="shadow"></label></div><div class="makeup-intensity"><label>${state.language==='id'?'Intensitas makeup':'Makeup intensity'} <output>${look.intensity}%</output></label><input type="range" min="0" max="100" value="${look.intensity}" data-makeup-look="intensity"></div><div class="makeup-zones"><button class="chip ${look.eyes?'selected':''}" data-makeup-zone="eyes">${state.language==='id'?'Mata':'Eyes'} ${look.eyes?'✓':''}</button><button class="chip ${look.cheeks?'selected':''}" data-makeup-zone="cheeks">${state.language==='id'?'Pipi':'Cheeks'} ${look.cheeks?'✓':''}</button><button class="chip ${look.lips?'selected':''}" data-makeup-zone="lips">${state.language==='id'?'Bibir':'Lips'} ${look.lips?'✓':''}</button></div></div>`;
}
function renderQuizPage(kind, pipeline=false) {
  quizKind = kind;
  const questions = activeQuiz();
  const index = Math.min(quizIndex, questions.length-1);
  const q = questions[index];
  const selected = selectedValue(q);
  const percent = Math.round(((index+1)/questions.length)*100);
  const title = kind === 'skincare' ? t('skinTitle') : t('makeupTitle');
  const copy = kind === 'skincare' ? t('skinCopy') : t('makeupCopy');
  const optionMarkup = q.opts.map(([value,emoji,labelEn,labelId]) => {
    const chosen = q.multi ? selected.includes(value) : selected===value;
    const label = state.language==='id'?labelId:labelEn;
    return `<button class="option quiz-option ${chosen?'selected':''}" data-quiz-answer="${value}" aria-pressed="${chosen}"><span class="emoji">${emoji}</span><span>${label}</span>${chosen?'<span class="option-check">✓</span>':''}</button>`;
  }).join('');
  const questionTitle = t(q.title), questionDesc = t(q.desc);
  const modeButtons = kind === 'skincare'
    ? `<button class="chip ${humanPreviewMode==='base'?'selected':''}" data-preview-mode="base">${state.language==='id'?'Kondisi awal':'Baseline'}</button><button class="chip ${humanPreviewMode==='skin'?'selected':''}" data-preview-mode="skin">${state.language==='id'?'Simulasi rutinitas':'Routine preview'}</button>`
    : `<button class="chip ${humanPreviewMode==='base'?'selected':''}" data-preview-mode="base">${state.language==='id'?'Tanpa makeup':'Bare face'}</button><button class="chip ${humanPreviewMode==='makeup'?'selected':''}" data-preview-mode="makeup">${state.language==='id'?'Preview makeup':'Makeup preview'}</button>`;
  return `<section class="page quiz-flow">
    <div class="quiz-question panel"><div class="step-counter"><span>${pipeline?(state.language==='id'?'PERJALANAN TERPADU':'INTEGRATED JOURNEY'):t(kind==='skincare'?'navSkin':'navMakeup')} · ${index+1}/${questions.length}</span><span>${percent}%</span></div><div class="progress-line"><i style="width:${percent}%"></i></div><div class="eyebrow">${kind==='skincare'?'01 · SKIN PROFILE':'02 · MAKEUP IDENTITY'}</div><h1>${questionTitle}</h1><p>${questionDesc}</p>${q.multi?`<span class="pill">${t('chooseMany')}</span>`:''}</div>
    <div class="quiz-middle">
      <div class="quiz-face-card panel">
        <div class="quiz-face-top"><div><div class="eyebrow">${state.language==='id'?'PREVIEW WAJAH 3D':'LIVE 3D FACE PREVIEW'}</div><strong>${esc(state.profile.name || (state.language==='id'?'Avatar kamu':'Your avatar'))}</strong></div><span class="pill">✦ ${state.language==='id'?'Bisa diputar':'Drag to rotate'}</span></div>
        <div class="human-viewport quiz-viewport" id="humanViewport" aria-label="3D face preview"><div class="human-loading"><span class="loader-orb"></span>${state.language==='id'?'Memuat model 3D…':'Loading 3D model…'}</div></div>
        <div class="quiz-preview-controls">${modeButtons}</div>
        ${kind==='makeup'?makeupLabMarkup(true):''}
        <p class="tiny muted preview-disclaimer">${kind==='skincare'?(state.language==='id'?'Simulasi visual bersifat ilustratif. Warna kulit alami tidak diubah dan hasil skincare nyata tidak dapat diprediksi.':'Illustrative visual only. Natural skin tone is preserved; real skincare outcomes cannot be predicted.'):(state.language==='id'?'Preview makeup bersifat ilustratif, bukan uji shade atau hasil produk yang dijamin.':'Illustrative makeup preview, not shade matching or a guaranteed product result.')}</p>
      </div>
      <aside class="quiz-insight panel"><div class="eyebrow">${state.language==='id'?'PETUNJUK PERJALANAN':'YOUR JOURNEY'}</div><h2>${kind==='skincare'?'🫧':'💄'} ${kind==='skincare'?t('stepSkin'):t('stepMakeup')}</h2><p>${state.language==='id'?'Pilih jawaban yang sesuai. Beberapa pertanyaan menerima lebih dari satu pilihan. Avatar tetap terlihat agar kamu bisa membandingkan tampilannya.':'Choose what fits. Some questions allow multiple answers. Your face stays visible so you can compare the preview.'}</p><div class="step-dots">${questions.map((_,i)=>`<i class="${i<index?'done':i===index?'current':''}"></i>`).join('')}</div><div class="note">${t('matchNote')}</div></aside>
    </div>
    <div class="quiz-answers panel"><div class="quiz-answers-head"><div><div class="eyebrow">${q.multi?(state.language==='id'?'PILIH SEMUA YANG SESUAI':'SELECT ALL THAT APPLY'):(state.language==='id'?'PILIH JAWABAN':'CHOOSE YOUR ANSWER')}</div><h2>${state.language==='id'?'Pilihanmu':'Your choices'}</h2></div><span class="pill">${q.multi?(Array.isArray(selected)?selected.length:0):selected?t('selected'):'—'}</span></div><div class="option-grid quiz-option-grid">${optionMarkup}</div><div class="actions quiz-actions"><button class="btn tertiary" id="quizBack" ${index===0?'disabled':''}>← ${t('back')}</button><span class="tiny muted">${q.multi?(state.language==='id'?'Kamu bisa memilih beberapa opsi.':'You can select more than one.'):(state.language==='id'?'Pilih satu jawaban.':'Choose one answer.')}</span><button class="btn primary" id="quizNext" ${(!selected || (Array.isArray(selected)&&!selected.length))?'disabled':''}>${index===questions.length-1?(kind==='skincare'?t('finishSkincare'):t('finishMakeup')):t('next')+' →'}</button></div></div>
  </section>`;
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
  if(!state.completed){state.pipelineStep=7;state.page='finish';quizIndex=0;quizReturnToPipeline=false;persist();render();toast(t('quizDone'));return;}
  state.page='home'; quizIndex=0; quizReturnToPipeline=false; persist(); render(); toast(t('quizDone'));
}

// --- HumanForge face studio: CC0 authored human mesh + real morph targets ----------------------------
const HUMAN_SECTIONS = ['face','eyes','brows','nose','mouth','skin','hair','headwear','outfit'];
const HUMAN_CONTROL_LABELS_ID = {
 headWidth:'Lebar kepala',headHeight:'Tinggi kepala',headDepth:'Kedalaman kepala',faceFat:'Kepenuhan wajah',headOval:'Wajah oval',headRound:'Wajah bulat',headSquare:'Wajah persegi',headHeart:'Wajah hati',
 foreheadHeight:'Tinggi dahi',foreheadSlope:'Kemiringan dahi',jaw:'Lebar rahang',chinWidth:'Lebar dagu',chinHeight:'Tinggi dagu',chinProminence:'Proyeksi dagu',chinCleft:'Lekuk dagu',cheekBones:'Tulang pipi',cheekVolume:'Volume pipi',
 eyeSize:'Ukuran mata',eyeOpening:'Bukaan mata',eyeSpacing:'Jarak mata',eyeHeight:'Posisi mata',eyeTilt:'Kemiringan mata',eyeFold:'Lipatan kelopak',eyeBags:'Kantung mata',browHeight:'Tinggi alis',browAngle:'Sudut alis',browDepth:'Kedalaman alis',
 noseWidth:'Lebar hidung',noseLength:'Panjang hidung',noseDepth:'Proyeksi hidung',noseBridge:'Lebar batang hidung',noseHump:'Kontur batang hidung',noseTip:'Arah ujung hidung',noseTipWidth:'Lebar ujung hidung',nostrils:'Lebar lubang hidung',noseFlare:'Bentuk cuping hidung',
 mouthWidth:'Lebar mulut',mouthHeight:'Posisi mulut',upperLip:'Volume bibir atas',lowerLip:'Volume bibir bawah',cupidsBow:'Bentuk cupid’s bow',mouthCorners:'Sudut bibir',mouthDepth:'Kedalaman mulut',dimples:'Lesung pipi',
 style:'Gaya',color:'Warna',tone:'Warna kulit',lashes:'Bulu mata',
};
const HUMAN_SECTION_LABELS = {
  id:{face:'Bentuk wajah',eyes:'Mata',brows:'Alis',nose:'Hidung',mouth:'Bibir & mulut',skin:'Kulit',hair:'Rambut',headwear:'Hijab & penutup kepala',outfit:'Busana'},
  en:{face:'Face shape',eyes:'Eyes',brows:'Brows',nose:'Nose',mouth:'Lips & mouth',skin:'Skin',hair:'Hair',headwear:'Hijab & headwear',outfit:'Outfit'}
};
function currentHumanConfig(){
  if(!state.avatar.humanConfig)state.avatar.humanConfig=clone(DEFAULT_HUMAN_CONFIG);
  return state.avatar.humanConfig;
}
function avatarPage(){
 const cfg=currentHumanConfig();
 return `<section class="page">${header(t('avatarMenuTitle'),state.language==='id'?'Model manusia 3D dengan bentuk wajah yang dapat dibentuk, warna kulit, rambut, hijab, dan detail riasan.':'A real 3D human mesh with moldable facial features, skin tones, hairstyles, hijab and makeup detail.','REAL 3D FACE STUDIO')}
  <div class="human-studio-grid">
   <div class="human-stage-card panel">
    <div class="human-stage-head"><div><div class="eyebrow">${state.language==='id'?'MODEL WAJAH 3D':'3D FACE MODEL'}</div><h2>${esc(state.profile.name||'Beauty Muse')}</h2><p class="small muted">${state.language==='id'?'Seret model untuk memutar. Fokus pada wajah dan leher.':'Drag to rotate. Portrait bust framing, focused on face and neck.'}</p></div><span class="pill">CC0 ASSET</span></div>
    <div class="human-viewport studio-viewport" id="humanViewport" aria-label="Interactive realistic 3D human face"><div class="human-loading"><span class="loader-orb"></span>${state.language==='id'?'Memuat model manusia 3D…':'Loading real human 3D model…'}</div></div>
    <div class="human-preview-controls"><button class="chip ${humanPreviewMode==='base'?'selected':''}" data-preview-mode="base">${state.language==='id'?'Kondisi awal':'Baseline'}</button><button class="chip ${humanPreviewMode==='skin'?'selected':''}" data-preview-mode="skin">${state.language==='id'?'Preview skincare':'Skincare preview'}</button><button class="chip ${humanPreviewMode==='makeup'?'selected':''}" data-preview-mode="makeup">${state.language==='id'?'Preview makeup':'Makeup preview'}</button></div>
    <div class="human-stage-foot"><span class="tiny muted">${state.language==='id'?'Warna kulit alami dipertahankan — tidak ada efek pemutihan.':'Natural skin tone is preserved — no skin-lightening effect.'}</span><button class="btn primary" id="saveAvatar">${state.language==='id'?'Simpan avatar':'Save avatar'} ✓</button></div>
    ${makeupLabMarkup(false)}
   </div>
   <div class="human-editor-card panel"><div class="eyebrow">${state.language==='id'?'BENTUK & GAYA':'SHAPE & STYLE'}</div><h2>${state.language==='id'?'Bentuk wajahmu':'Make this face yours'}</h2><p class="small muted">${state.language==='id'?'Kontrol di bawah mengubah mesh dan aset 3D sungguhan, bukan ilustrasi datar.':'These controls reshape the actual 3D mesh and swap real asset meshes, not a flat illustration.'}</p><div id="humanControlsMount">${humanEditor?humanControlsMarkup():`<div class="human-editor-loading">${state.language==='id'?'Menyiapkan kontrol wajah…':'Preparing face controls…'}</div>`}</div>
    <div class="actions" style="margin-top:16px"><button class="btn secondary" id="randomAvatar">✧ ${state.language==='id'?'Beri kejutan':'Surprise me'}</button><button class="btn tertiary" id="resetAvatar">${state.language==='id'?'Reset wajah':'Reset face'}</button></div><div class="human-editor-note note">${state.language==='id'?'Aset model manusia bersumber dari HumanForge / MakeHuman Community. Tidak ada foto wajah, kamera, atau pemindaian wajah yang digunakan.':'Human mesh assets are from HumanForge / MakeHuman Community. No face photo, camera or face scanning is used.'}</div>
   </div>
  </div>
 </section>`;
}
function humanControlsMarkup(){
 if(!humanEditor)return '';
 const config=currentHumanConfig();
 const sections=humanEditor.sections.filter(s=>HUMAN_SECTIONS.includes(s.id));
 if(!sections.some(s=>s.id===humanSection))humanSection=sections[0]?.id||'face';
 const labels=HUMAN_SECTION_LABELS[state.language]||HUMAN_SECTION_LABELS.id;
 const current=sections.find(s=>s.id===humanSection)||sections[0];
 const tabs=`<div class="human-section-tabs">${sections.map(s=>`<button class="human-tab ${s.id===current.id?'active':''}" data-human-tab="${s.id}">${labels[s.id]||s.label}</button>`).join('')}</div>`;
 const controls=(current?.controls||[]).map(c=>{
  const value=c.value(config);
  const controlLabel=state.language==='id'?(HUMAN_CONTROL_LABELS_ID[c.id]||c.label):c.label;
  if(c.kind==='slider')return `<div class="human-control-row"><label for="human-${esc(c.id)}">${esc(controlLabel)}</label><input id="human-${esc(c.id)}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${Number(value)||0}" data-human-range="${esc(c.id)}" data-human-section="${current.id}"><output>${Number(value||0).toFixed(2)}</output></div>`;
  if(c.kind==='choice'){
   const options=(c.options||[]).map(o=>{
    const chosen=(o.id??'')===(value??'');
    const inner=o.preview?`<img src="${esc(o.preview)}" loading="lazy" alt="">`:o.swatch?`<i style="background:${esc(o.swatch)}"></i>`:`<span>${esc(o.label)}</span>`;
    return `<button class="human-choice ${chosen?'selected':''}" data-human-choice="${esc(c.id)}" data-human-section="${current.id}" data-human-value="${esc(o.id??'__none__')}" title="${esc(o.label)}">${inner}${o.preview||o.swatch?`<small>${esc(o.label)}</small>`:''}</button>`;
   }).join('');
   return `<div class="human-choice-control"><label>${esc(controlLabel)}</label><div class="human-choice-grid">${options}</div></div>`;
  }
  if(c.kind==='color')return `<div class="human-choice-control"><label>${esc(controlLabel)}</label><div class="human-color-row"><input type="color" value="${esc(value||'#8a5a50')}" data-human-color="${esc(c.id)}" data-human-section="${current.id}"><div class="human-color-swatches">${(c.colors||[]).map(col=>`<button class="human-color-swatch ${value===col?'selected':''}" style="background:${esc(col)}" data-human-color-pick="${esc(c.id)}" data-human-section="${current.id}" data-human-value="${esc(col)}" aria-label="${esc(col)}"></button>`).join('')}</div></div></div>`;
  return '';
 }).join('');
 return tabs+`<div class="human-controls-list">${controls||`<p class="small muted">${state.language==='id'?'Tidak ada kontrol di bagian ini.':'No controls in this section.'}</p>`}</div>`;
}
function mountHumanControls(){const el=document.getElementById('humanControlsMount');if(el)el.innerHTML=humanControlsMarkup();}
function findHumanControl(section,id){return humanEditor?.sections.find(s=>s.id===section)?.controls.find(c=>c.id===id)||null;}
function updateHumanConfig(next, persistNow=true){
 const current=currentHumanConfig();
 state.avatar.humanConfig={...current,...next,detail:{...(current.detail||{}),...(next.detail||{})},clothes:next.clothes?[...next.clothes]:(current.clothes||[])};
 if(persistNow)persist();
 clearTimeout(humanConfigTimer);
 humanConfigTimer=setTimeout(async()=>{
   if(!humanAvatar||!humanPkg)return;
   try{await humanAvatar.setConfig(state.avatar.humanConfig);humanAppliedConfig=JSON.stringify(state.avatar.humanConfig);applyHumanVisualMode(humanPreviewMode);drawHumanStage();}
   catch(err){console.warn('Could not update 3D face config',err);}
 },70);
}
function applyHumanControl(section,id,value){
 const control=findHumanControl(section,id);if(!control)return;
 const config=currentHumanConfig();
 const updated=control.apply(config,value);
 updateHumanConfig(updated);
 mountHumanControls();
}
function createEvenSkinTexture(source){
 if(!source?.image||!THREE)return null;
 try{
  const image=source.image;const w=image.naturalWidth||image.videoWidth||image.width;const h=image.naturalHeight||image.videoHeight||image.height;
  if(!w||!h)return null;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,w,h);
  const softened=document.createElement('canvas');softened.width=w;softened.height=h;
  const sctx=softened.getContext('2d');sctx.filter=`blur(${Math.max(1.2,w/640)}px)`;sctx.drawImage(image,0,0,w,h);
  // A low-strength blend evens tiny texture variation without changing the overall skin hue or brightness.
  ctx.save();ctx.globalAlpha=.12;ctx.drawImage(softened,0,0,w,h);ctx.restore();
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=source.colorSpace;texture.flipY=source.flipY;texture.wrapS=source.wrapS;texture.wrapT=source.wrapT;texture.repeat.copy(source.repeat);texture.needsUpdate=true;
  return texture;
 }catch(error){console.warn('Even-tone preview texture could not be generated; using the base skin texture.',error);return null;}
}
function createHumanBumpTexture(){
 if(humanBumpTexture||!THREE)return humanBumpTexture;
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wave=(Math.sin(x*.91+y*.17)+Math.cos(y*.77-x*.21)+Math.sin((x+y)*.39))/3;
  const v=Math.max(0,Math.min(255,128+wave*38));const i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 humanBumpTexture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);humanBumpTexture.wrapS=humanBumpTexture.wrapT=THREE.RepeatWrapping;humanBumpTexture.repeat.set(4,4);humanBumpTexture.needsUpdate=true;
 return humanBumpTexture;
}
async function ensureHumanModel(){
 if(!THREE||!HUMANFORGE)throw new Error('3D runtime did not load. Please check the network connection.');
 if(!humanPkg){
  if(!humanPkgPromise)humanPkgPromise=HUMANFORGE.loadHumanPackage(HUMAN_ASSET_ROOT).then(pkg=>{humanPkg=pkg;return pkg;}).catch(err=>{humanPkgPromise=null;throw err;});
  await humanPkgPromise;
 }
 if(!humanEditor)humanEditor=HUMANFORGE.createHumanEditor(humanPkg,{gender:'any',sections:HUMAN_SECTIONS,detailRange:.72,optional:{hair:true,headwear:true,eyebrows:true}});
 if(!humanAvatar){
  if(!humanAvatarPromise)humanAvatarPromise=(async()=>{
   const model=new HUMANFORGE.HumanAvatar(humanPkg);model.textureSize='1k';model.anisotropy=2;model.normalMaps=false;
   const normalized=humanEditor.normalize({...humanEditor.initial,...currentHumanConfig(),detail:{...(humanEditor.initial.detail||{}),...(currentHumanConfig().detail||{})}});
   state.avatar.humanConfig=normalized;
   await model.setConfig(normalized);humanAvatar=model;humanAppliedConfig=JSON.stringify(normalized);return model;
  })().catch(err=>{humanAvatarPromise=null;throw err;});
  await humanAvatarPromise;
 }
 return humanAvatar;
}

function destroyAvatarRuntime(){
 humanViewerGeneration++;
 if(!humanStage)return;
 humanStage.disposed=true;if(humanStage.frame)cancelAnimationFrame(humanStage.frame);humanStage.resizeObserver?.disconnect();
 if(humanAvatar)humanStage.scene.remove(humanAvatar.group);
 humanStage.renderer.dispose();humanStage.canvas?.remove();humanStage=null;
}
function cameraHumanStage(){
 const s=humanStage;if(!s||!humanAvatar)return;
 const w=Math.max(1,s.host.clientWidth),h=Math.max(1,s.host.clientHeight);s.renderer.setSize(w,h,false);s.camera.aspect=w/h;s.camera.updateProjectionMatrix();
 const metrics=humanAvatar.metrics();const targetY=metrics.headY-.09;const viewH=.60;
 const dist=(viewH/2/Math.tan(s.camera.fov*Math.PI/360)/Math.min(1,s.camera.aspect*1.05))/s.zoom;
 s.camera.position.set(Math.sin(s.yaw)*dist,targetY+dist*.015,Math.cos(s.yaw)*dist);s.camera.lookAt(0,targetY,0);
}
function drawHumanStage(){if(!humanStage||humanStage.disposed)return;cameraHumanStage();humanStage.renderer.render(humanStage.scene,humanStage.camera);}
function clearHumanMakeup(){
 if(!humanAvatar)return;
 const decals=humanAvatar.group.children.filter(c=>c.userData?.beautyMakeupDecal);
 for(const d of decals){humanAvatar.group.remove(d);d.geometry?.dispose();if(d.material){const mats=Array.isArray(d.material)?d.material:[d.material];mats.forEach(m=>{m.map?.dispose();m.dispose();});}}
}
function createMakeupStamp(kind, color){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=160;
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,256,160);
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const rgb=`${r},${g},${b}`;
 if(kind==='lip'){
  ctx.save();ctx.translate(128,80);ctx.scale(1.65,.58);
  const grad=ctx.createRadialGradient(0,0,9,0,0,72);grad.addColorStop(0,`rgba(${rgb},.90)`);grad.addColorStop(.58,`rgba(${rgb},.72)`);grad.addColorStop(1,`rgba(${rgb},0)`);
  ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,72,48,0,0,Math.PI*2);ctx.fill();ctx.restore();
 }else{
  ctx.save();ctx.translate(128,80);ctx.scale(kind==='eye'?1.45:.95,kind==='eye'?.58:1);
  const grad=ctx.createRadialGradient(0,0,7,0,0,70);grad.addColorStop(0,`rgba(${rgb},${kind==='eye'?.62:.42})`);grad.addColorStop(.48,`rgba(${rgb},${kind==='eye'?.33:.22})`);grad.addColorStop(1,`rgba(${rgb},0)`);
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,70,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;return tex;
}
async function applyHumanVisualMode(mode){
 humanPreviewMode=mode||'base';if(!humanAvatar||!THREE)return;
 const body=humanAvatar.group.getObjectByName('body');const material=body?.material;
 if(material){
  material.color?.set('#ffffff');
  if(material.map&&material.map!==humanEvenSkinTexture&&material.map!==humanSkinSourceTexture){humanSkinSourceTexture=material.map;humanEvenSkinTexture?.dispose();humanEvenSkinTexture=null;}
  if(!humanSkinSourceTexture)humanSkinSourceTexture=material.map;
  if(mode==='skin'){
   if(!humanEvenSkinTexture&&humanSkinSourceTexture)humanEvenSkinTexture=createEvenSkinTexture(humanSkinSourceTexture);
   if(humanEvenSkinTexture)material.map=humanEvenSkinTexture;
   material.roughness=.46;material.bumpMap=createHumanBumpTexture();material.bumpScale=.00045;
  }else{
   if(humanSkinSourceTexture)material.map=humanSkinSourceTexture;
   material.roughness=.72;material.bumpMap=createHumanBumpTexture();material.bumpScale=.0021;
  }
  material.needsUpdate=true;
 }
 clearHumanMakeup();
 if(mode!=='makeup'||!body||!humanStage)return;
 try{
  if(!humanMakeupDecalModule)humanMakeupDecalModule=await import('three/addons/geometries/DecalGeometry.js');
  const DecalGeometry=humanMakeupDecalModule.DecalGeometry;
  const metric=humanAvatar.metrics(),headY=metric.headY;
  const answers=state.makeup.answers||{};const focus=Array.isArray(answers.focus)?answers.focus:[answers.focus||'all'];
  const look=state.makeup.look||DEFAULT_STATE.makeup.look;const intensity=Math.max(0,Math.min(1,(Number(look.intensity)||0)/100));
  if(intensity<=0){drawHumanStage();return;}
  const contrast=(Array.isArray(answers.colour)?answers.colour:[answers.colour||'harmony']).includes('contrast');
  const lip=look.lip||(contrast?'#9b3d62':'#b66e83'),shadow=look.shadow||(contrast?'#765078':'#9a7187'),blush=look.blush||(contrast?'#bd5875':'#cf8794');
  body.updateWorldMatrix(true,false);humanAvatar.group.updateMatrixWorld(true);
  const raycaster=new THREE.Raycaster();
  const addFaceDecal=(kind,color,opacity,x,y,sizeX,sizeY)=>{
   // Project a candidate feature location through the current camera, then raycast onto the
   // actual morphed face. This keeps decals attached when facial sliders change the mesh.
   const worldGuess=new THREE.Vector3(x,y,0).applyMatrix4(humanAvatar.group.matrixWorld);
   const ndc=worldGuess.project(humanStage.camera);
   raycaster.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),humanStage.camera);
   const hit=raycaster.intersectObject(body,false)[0];if(!hit?.face)return;
   const normal=hit.face.normal.clone().transformDirection(body.matrixWorld);
   const orientation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal));
   const position=hit.point.clone().addScaledVector(normal,.0015);
   const texture=createMakeupStamp(kind,color);
   const geometry=new DecalGeometry(body,position,orientation,new THREE.Vector3(sizeX,sizeY,.025));
   const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:opacity*intensity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,toneMapped:false});
   const mesh=new THREE.Mesh(geometry,mat);mesh.userData.beautyMakeupDecal=true;humanAvatar.group.add(mesh);
  };
  if(look.eyes&&(focus.includes('all')||focus.includes('eyes'))){
   addFaceDecal('eye',shadow,.88,-.038,headY-.105,.074,.032);
   addFaceDecal('eye',shadow,.88,.038,headY-.105,.074,.032);
  }
  if(look.cheeks&&(focus.includes('all')||focus.includes('cheeks'))){
   addFaceDecal('cheek',blush,.68,-.056,headY-.195,.075,.055);
   addFaceDecal('cheek',blush,.68,.056,headY-.195,.075,.055);
  }
  if(look.lips&&(focus.includes('all')||focus.includes('lips')))addFaceDecal('lip',lip,.92,0,headY-.272,.083,.034);
 }catch(err){console.warn('Makeup decals unavailable; keeping the 3D face preview active.',err);}
 drawHumanStage();
}
async function initAvatar(){return initHumanAvatarViewer('humanViewport');}
async function initHumanAvatarViewer(hostId='humanViewport'){
 const generation=++humanViewerGeneration;const host=document.getElementById(hostId);if(!host)return;
 try{
  const model=await ensureHumanModel();
  if(generation!==humanViewerGeneration)return;
  if(!document.getElementById(hostId))return;
  if(humanStage)destroyAvatarRuntime();
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.domElement.className='human-renderer';renderer.domElement.setAttribute('aria-label','Interactive realistic 3D human bust');host.innerHTML='';host.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=null;
  scene.add(new THREE.HemisphereLight(0xfff5ef,0x82717c,1.65));
  const key=new THREE.DirectionalLight(0xfff2e9,2.1);key.position.set(1.2,2.3,3);scene.add(key);
  const fill=new THREE.DirectionalLight(0xdcc9f1,.8);fill.position.set(-2,1.3,1);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffffff,.7);rim.position.set(-1,2,-2);scene.add(rim);
  scene.add(model.group);
  const camera=new THREE.PerspectiveCamera(24,1,.05,50);
  const stage={host,renderer,scene,camera,canvas:renderer.domElement,yaw:0,zoom:1,disposed:false,frame:0,resizeObserver:null};humanStage=stage;
  const resize=()=>drawHumanStage();const ro=new ResizeObserver(resize);ro.observe(host);stage.resizeObserver=ro;
  let dragX=null;
  renderer.domElement.addEventListener('pointerdown',e=>{dragX=e.clientX;renderer.domElement.setPointerCapture?.(e.pointerId);renderer.domElement.style.cursor='grabbing';});
  renderer.domElement.addEventListener('pointermove',e=>{if(dragX===null)return;stage.yaw-=(e.clientX-dragX)*.009;dragX=e.clientX;drawHumanStage();});
  renderer.domElement.addEventListener('pointerup',()=>{dragX=null;renderer.domElement.style.cursor='grab';});renderer.domElement.addEventListener('pointercancel',()=>{dragX=null;renderer.domElement.style.cursor='grab';});
  renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();stage.zoom=Math.max(.8,Math.min(1.35,stage.zoom+e.deltaY*.0005));drawHumanStage();},{passive:false});
  const configKey=JSON.stringify(currentHumanConfig());if(configKey!==humanAppliedConfig){await model.setConfig(currentHumanConfig());humanAppliedConfig=configKey;}
  if(generation!==humanViewerGeneration)return;
  applyHumanVisualMode(humanPreviewMode);mountHumanControls();drawHumanStage();
  const animate=()=>{if(!humanStage||humanStage!==stage||stage.disposed)return;stage.frame=requestAnimationFrame(animate);if(!dragX){model.group.rotation.y=Math.sin(performance.now()*.00035)*.008;}drawHumanStage();};
  animate();
 }catch(error){humanAssetError=error;host.innerHTML=`<div class="human-error"><strong>${state.language==='id'?'Model 3D belum dapat dimuat':'3D model could not be loaded'}</strong><p>${esc(error.message||String(error))}</p><small>${state.language==='id'?'Periksa koneksi internet. Mesh dan tekstur diambil dari repositori HumanForge yang dipatok versinya.':'Check your internet connection. Mesh and textures are loaded from a version-pinned HumanForge asset repository.'}</small></div>`;}
}
function randomizeHumanFace(){
 if(!humanEditor)return;
 const random=humanEditor.randomize();
 // Keep the selected facial character realistic and inclusive: use the editor's own valid choices.
 updateHumanConfig(random);humanPreviewMode='base';render();
}
function previewModeButton(mode){humanPreviewMode=mode;applyHumanVisualMode(mode);document.querySelectorAll('[data-preview-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.previewMode===mode));}
function humanSummary(){return state.language==='id'?'Mesh manusia 3D CC0':'CC0 human 3D mesh';}

// --- Dashboard, profile, palette, products and share card -------------------------------------------
function homePage(){
 const tasks=[['profile','stepProfile',!!state.profile.name],['avatar','stepAvatar',!!state.avatar.done],['skincare','stepSkin',state.skincare.done],['makeup','stepMakeup',state.makeup.done]];
 const done=tasks.filter(x=>x[2]).length;
 const menu=[['profile','♡','profileTitle','profileCopy'],['avatar','✿','avatarMenuTitle','avatarMenuCopy'],['skincare','❀','skinMenuTitle','skinMenuCopy'],['makeup','✧','makeupMenuTitle','makeupMenuCopy'],['palette','◉','paletteTitle','paletteCopy'],['products','▧','productTitle','productCopy']];
 return `<section class="page"><div class="hero-card"><div class="eyebrow">#CantikGakHarusSama</div><h1>${t('homeTitle',{name:esc(state.profile.name)})}</h1><p>${t('homeCopy')}</p><span class="pill" style="background:#fff2;color:white;border-color:#fff4">✦ ${state.xp} XP · ${state.badges.length} badges</span></div>
 <div class="grid two" style="margin-top:20px;align-items:stretch"><div class="panel pad"><div class="eyebrow">${t('journeyProgress')}</div><h2 class="section-title">${done}/4 ${state.language==='id'?'bagian perjalanan':'journey sections'}</h2><div class="progress" style="margin:15px 0"><i style="width:${done/4*100}%"></i></div>${tasks.map(([id,label,complete])=>`<div class="task-row"><div><strong>${t(label)}</strong><small>${complete?t('done'):t('maybeLater')}</small></div><span class="status-badge">${complete?'✓ '+t('done'):t('open')}</span></div>`).join('')}<div class="actions" style="margin-top:15px"><button class="btn primary" data-page="${!state.skincare.done?'skincare':!state.makeup.done?'makeup':'passport'}">${t('resume')} →</button></div></div>
 <div class="panel pad"><div class="eyebrow">#CantikGakHarusSama</div><h2 class="section-title" style="font-size:1.8rem">${state.language==='id'?'Beda wajah, sama berharganya.':'Different faces. Equal beauty.'}</h2><p class="section-copy">${state.language==='id'?'Warna kulit bukan skor. Rutinitas dan makeup adalah pilihan ekspresi, bukan kewajiban untuk menjadi orang lain.':'Skin tone is not a score. Skincare and makeup are forms of expression, not requirements to become someone else.'}</p><div class="grid three"><div class="stat"><b>${state.xp}</b><span>${t('points')}</span></div><div class="stat"><b>${state.badges.length}</b><span>${t('earned')}</span></div><div class="stat"><b>${state.savedProducts.length}</b><span>${t('picks')}</span></div></div></div></div>
 <div class="menu-cards">${menu.map(([id,ic,title,desc])=>`<button class="menu-card" data-page="${id}"><span class="emoji">${ic}</span><h3>${t(title)}</h3><p>${t(desc)}</p></button>`).join('')}</div></section>`;
}
function profilePage(){
 const p=state.profile;const hc=currentHumanConfig();
 const headwear=(hc.clothes||[]).find(x=>['hijab01','amira01'].includes(x));
 const hairSummary=headwear?(headwear==='hijab01'?'Hijab':'Al-amira'):(hc.hair||'—').replaceAll('_',' ');
 const rows=[['name',t('nameLabel'),p.name],['age',t('ageLabel'),p.age?t('age'+p.age):''],['city',t('cityLabel'),p.city],['lifestyle',t('lifeLabel'),p.lifestyle?t('life'+({indoor:1,outdoor:2,mixed:3,active:4,changing:5}[p.lifestyle])):'']];
 return `<section class="page">${header(t('profileTitle'),t('profileCopy'),'BEAUTY PROFILE')}<div class="grid two"><div class="panel pad"><h2 class="section-title">${t('biodata')}</h2><div class="profile-grid">${rows.map(([k,label,value])=>`<div class="profile-field"><small>${label}</small><b>${esc(value||t('noAnswer'))}</b></div>`).join('')}</div><div class="actions" style="margin-top:18px"><button class="btn primary" id="editBio">${t('editProfile')}</button></div></div><div class="panel pad"><h2 class="section-title">${state.language==='id'?'Pilihan tersimpan':'Saved preferences'}</h2><div class="task-row"><div><strong>${t('stepAvatar')}</strong><small>${esc(`${hc.skin.replaceAll('_',' ')} · ${hairSummary}`)}</small></div><button class="btn secondary" data-page="avatar">${t('edit')}</button></div><div class="task-row"><div><strong>${t('stepSkin')}</strong><small>${state.skincare.done?t('done'):t('noAnswer')}</small></div><button class="btn secondary" data-page="skincare">${t('edit')}</button></div><div class="task-row"><div><strong>${t('stepMakeup')}</strong><small>${state.makeup.done?t('done'):t('noAnswer')}</small></div><button class="btn secondary" data-page="makeup">${t('edit')}</button></div></div></div><div class="privacy" style="margin-top:18px">${t('localNote')} ${t('noFace')}</div></section>`;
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
 const has=(field,value)=>{const got=answers[field];return Array.isArray(got)?got.includes(value):got===value;};
 return CATALOGUE.filter(p=>p.category===category).map(p=>{
  let score=0;const tags=p.tags||[];
  const add=(tag,n=2)=>{if(tags.includes(tag))score+=n;};
  if(category==='skincare'){
   if(has('concerns','dehydration')||has('goal','hydrate'))add('hydration',5);
   if(has('sun','often')||has('goal','sun'))add('sun-care',6);
   if(has('texture','watery'))add('essence',4);if(has('texture','serum'))add('serum',4);if(has('texture','cream'))add('hydration',3);if(has('texture','foam'))add('cleanse',3);
   if(has('goal','clean'))add('cleanse',4);if(has('time','quick'))add('sun-care',2);
  } else {
   if(has('finish','dewy'))add('glow',5);if(has('finish','matte'))add('matte',5);if(has('finish','radiant'))add('radiant',5);
   if(has('colour','contrast'))add('contrast',5);if(has('focus','lips'))add('lips',6);if(has('focus','cheeks'))add('cheek',6);if(has('focus','base')){add('foundation',5);add('base',3);}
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
const ANSWER_LABELS = {
 id:{
  feel:{dry:'Cenderung kering / terasa tertarik',oily:'Cenderung berminyak / mudah mengilap',combo:'Kombinasi',normal:'Cenderung seimbang',sensitive:'Mudah bereaksi'},
  concerns:{dehydration:'Kulit terasa kurang lembap',texture:'Tekstur tidak merata',breakouts:'Jerawat / breakout',redness:'Kemerahan / tidak nyaman',pores:'Tampilan pori',dullness:'Kulit tampak kusam',none:'Tidak ada fokus khusus'},
  goal:{hydrate:'Kenyamanan dan hidrasi',calm:'Rutinitas yang terasa menenangkan',clean:'Rasa bersih dan segar',sun:'Konsistensi sun-care harian',simple:'Rutinitas sederhana'},
  time:{quick:'Sekitar 2 menit',medium:'5–10 menit',slow:'Ritual lebih panjang'},sun:{often:'Hampir setiap hari',sometimes:'Beberapa hari seminggu',rare:'Jarang'},
  texture:{watery:'Cair dan ringan',serum:'Serum lembut',cream:'Krim rich dan nyaman',foam:'Berbusa / segar',any:'Terbuka untuk mencoba'},
  finish:{dewy:'Glowy dan lembap',matte:'Matte lembut',radiant:'Bercahaya',satin:'Satin',mix:'Sesuai suasana hati'},
  style:{natural:'Fresh dan natural',minimal:'Minimal dan rapi',romantic:'Romantis lembut',bold:'Bold dan ekspresif',experimental:'Eksperimental'},
  focus:{base:'Base / complexion',eyes:'Mata',cheeks:'Pipi',lips:'Bibir',all:'Full look'},
  colour:{harmony:'Warna harmonis',contrast:'Kontras warna',mono:'Palet monokrom',seasonal:'Mengikuti suasana hati'},
  coverage:{sheer:'Tipis / ringan',medium:'Medium',full:'Full coverage',none:'Sering tanpa base'},
  feeling:{play:'Playful dan kreatif',confident:'Percaya diri',comfortable:'Nyaman dengan diri sendiri',different:'Bebas menjadi berbeda'}
 },
 en:{
  feel:{dry:'Dry / tight-feeling',oily:'Oil-prone / shiny',combo:'Combination',normal:'Mostly balanced',sensitive:'Easily reactive'},
  concerns:{dehydration:'Dehydration',texture:'Uneven texture',breakouts:'Breakouts',redness:'Redness / discomfort',pores:'Visible pores',dullness:'Dull-looking skin',none:'No specific focus'},
  goal:{hydrate:'Comfort and hydration',calm:'A calmer-feeling routine',clean:'Fresh, clean finish',sun:'Daily sun-care consistency',simple:'A simpler routine'},
  time:{quick:'Around 2 minutes',medium:'5–10 minutes',slow:'A longer ritual'},sun:{often:'Most days',sometimes:'A few days a week',rare:'Rarely'},
  texture:{watery:'Watery and light',serum:'Silky serum',cream:'Creamy and cushiony',foam:'Foamy / fresh',any:'Open to anything'},
  finish:{dewy:'Dewy',matte:'Soft matte',radiant:'Radiant',satin:'Satin',mix:'Depends on mood'},
  style:{natural:'Fresh and natural',minimal:'Minimal and polished',romantic:'Soft romantic',bold:'Bold and expressive',experimental:'Experimental'},
  focus:{base:'Base / complexion',eyes:'Eyes',cheeks:'Cheeks',lips:'Lips',all:'Full look'},
  colour:{harmony:'Harmonious colours',contrast:'Unexpected contrast',mono:'Monochrome palette',seasonal:'Mood-led colours'},
  coverage:{sheer:'Sheer / light',medium:'Medium',full:'Full coverage',none:'Skip base products'},
  feeling:{play:'Playful and creative',confident:'Confident',comfortable:'Comfortable in my own skin',different:'Free to be different'}
 }
};
function prettyAnswers(field,value){
 const list=Array.isArray(value)?value:[value].filter(Boolean);const dict=(ANSWER_LABELS[state.language]||ANSWER_LABELS.id)[field]||{};
 return list.map(v=>dict[v]||v).join(', ')||'—';
}
function skinArchetype(){
 const a=state.skincare.answers||{};const concerns=Array.isArray(a.concerns)?a.concerns:[a.concerns].filter(Boolean);const goals=Array.isArray(a.goal)?a.goal:[a.goal].filter(Boolean);
 if(concerns.includes('texture'))return state.language==='id'?'Si Penjelajah Tekstur':'The Texture Explorer';
 if(concerns.includes('dehydration')||goals.includes('hydrate'))return state.language==='id'?'Si Pencari Hidrasi':'The Hydration Seeker';
 if(concerns.includes('redness')||a.feel==='sensitive')return state.language==='id'?'Si Perawat Lembut':'The Gentle Care Curator';
 if(concerns.includes('breakouts'))return state.language==='id'?'Si Penata Rutinitas':'The Routine Curator';
 return state.language==='id'?'Si Penjaga Keseimbangan':'The Balance Keeper';
}
function makeupArchetype(){
 const a=state.makeup.answers||{};const styles=Array.isArray(a.style)?a.style:[a.style].filter(Boolean);const colours=Array.isArray(a.colour)?a.colour:[a.colour].filter(Boolean);
 if(styles.includes('bold')||styles.includes('experimental')||colours.includes('contrast'))return state.language==='id'?'Seniman Kontras':'The Contrast Artist';
 if(styles.includes('romantic'))return state.language==='id'?'Romantis Lembut':'The Soft Romantic';
 if(styles.includes('minimal'))return state.language==='id'?'Minimalis Modern':'The Modern Minimalist';
 if(styles.includes('natural'))return state.language==='id'?'Ekspresi Natural':'The Fresh Expressionist';
 return state.language==='id'?'Eksplorator Gaya':'The Look Explorer';
}
function detailList(items){return `<ul class="analysis-list">${items.map(x=>`<li>${x}</li>`).join('')}</ul>`;}
function passportPage(){
 const s=state.skincare.answers||{},m=state.makeup.answers||{};const concerns=Array.isArray(s.concerns)?s.concerns:[s.concerns].filter(Boolean);const focus=Array.isArray(m.focus)?m.focus:[m.focus].filter(Boolean);
 const skinType=prettyAnswers('feel',s.feel)||t('noAnswer');
 const style=(m.style||'natural');
 const skinDetails=[`${state.language==='id'?'Kondisi yang kamu pilih':'Self-selected skin feel'}: ${skinType}.`,`${state.language==='id'?'Fokus yang dipilih':'Selected focus'}: ${prettyAnswers('concerns',concerns)}.`,`${state.language==='id'?'Tujuan rutinitas':'Routine goals'}: ${prettyAnswers('goal',s.goal)}.`,`${state.language==='id'?'Waktu realistis':'Realistic routine time'}: ${prettyAnswers('time',s.time)}.`,`${state.language==='id'?'Paparan matahari':'Sun exposure'}: ${prettyAnswers('sun',s.sun)}.`,`${state.language==='id'?'Preferensi tekstur':'Texture preference'}: ${prettyAnswers('texture',s.texture)}.`,state.language==='id'?'Saran pengalaman: prioritaskan rutinitas yang realistis dan nyaman; uji produk baru satu per satu sesuai petunjuk produk.':'Experience suggestion: prioritise a realistic, comfortable routine; introduce new products one at a time and follow product directions.'];
 const makeupDetails=[`${state.language==='id'?'Finish pilihan':'Chosen finish'}: ${prettyAnswers('finish',m.finish)}.`,`${state.language==='id'?'Gaya':'Style'}: ${prettyAnswers('style',style)}.`,`${state.language==='id'?'Area fokus':'Focus areas'}: ${prettyAnswers('focus',focus)}.`,`${state.language==='id'?'Arah warna':'Colour direction'}: ${prettyAnswers('colour',m.colour)}.`,`${state.language==='id'?'Coverage':'Coverage'}: ${prettyAnswers('coverage',m.coverage)}.`,`${state.language==='id'?'Mood ekspresi':'Expression mood'}: ${prettyAnswers('feeling',m.feeling)}.`,state.language==='id'?'Saran eksplorasi: gunakan warna dan tekstur sebagai pilihan kreatif, bukan aturan tentang warna kulit yang pantas.':'Exploration note: treat colours and finishes as creative choices, never as rules about which skin tones are acceptable.'];
 return `<section class="page">${header(t('passportTitle'),state.language==='id'?'Kartu, profil personal, dan analisis preferensi skincare serta makeup-mu.':'Your shareable card and complete skincare and makeup preference analysis.','YOUR BEAUTY PROFILE')}
  <div class="result-layout">
   <div class="passport-card result-card" id="passportCard"><div class="passport-topline">SHISEIDO BEAUTY COMPANION <span>VINTAGE GIRLS</span></div><h2>${esc(state.profile.name||'Beauty Muse')}<br><em>${state.language==='id'?'Profil Kecantikanku':'My Beauty Profile'}</em></h2><div class="passport-avatar result-avatar-wrap"><div id="humanResultViewport" class="human-viewport result-viewport"><div class="human-loading"><span class="loader-orb"></span>3D</div></div></div><div class="result-signatures"><div><small>SKIN SIGNATURE</small><strong>${skinArchetype()}</strong></div><div><small>MAKEUP SIGNATURE</small><strong>${makeupArchetype()}</strong></div></div><div class="passport-slogan">#CantikGakHarusSama<br><span>${state.language==='id'?'Beda wajah, sama berharganya.':'Different faces. Equal beauty.'}</span></div></div>
   <div class="result-analysis"><div class="panel pad"><div class="eyebrow">${state.language==='id'?'RINGKASAN PROFIL':'PROFILE SUMMARY'}</div><h2 class="section-title">${state.language==='id'?'Analisis lengkapmu':'Your complete analysis'}</h2><div class="profile-grid"><div class="profile-field"><small>${state.language==='id'?'Skin type pilihan':'Selected skin feel'}</small><b>${esc(skinType)}</b></div><div class="profile-field"><small>${state.language==='id'?'Gaya makeup':'Makeup style'}</small><b>${esc(prettyAnswers('style',style))}</b></div><div class="profile-field"><small>SKIN SIGNATURE</small><b>${skinArchetype()}</b></div><div class="profile-field"><small>MAKEUP SIGNATURE</small><b>${makeupArchetype()}</b></div></div><div class="actions" style="margin-top:16px"><button class="btn primary" id="downloadCard">${t('createCard')}</button><button class="btn secondary" id="downloadVideo">${t('createVideo')}</button>${!state.completed?`<button class="btn tertiary" id="finishJourney">${state.language==='id'?'Selesaikan & simpan perjalanan':'Complete journey'} →</button>`:`<button class="btn tertiary" data-page="home">${state.language==='id'?'Ke beranda':'Dashboard'} →</button>`}</div><p class="tiny muted" style="margin-top:10px">${state.language==='id'?'Kartu dibuat di browser. Preview visual bukan diagnosis, hasil klinis, atau prediksi efek produk.':'The card is generated in your browser. Visual previews are not diagnoses, clinical results or product outcome predictions.'}</p></div>
    <div class="panel pad analysis-panel"><div class="analysis-title"><div><div class="eyebrow">01 · SKINCARE</div><h2 class="section-title">${skinArchetype()}</h2></div><button class="btn tertiary" data-page="skincare">${t('edit')}</button></div><p class="section-copy">${state.language==='id'?'Pola pilihan dan preferensi rutinitas yang kamu ceritakan.':'A pattern summary of the routine preferences you shared.'}</p>${detailList(skinDetails.slice(0,3))}<details class="deep-analysis"><summary>${state.language==='id'?'Buka analisis mendalam skincare':'Open in-depth skincare analysis'}</summary>${detailList(skinDetails)}</details></div>
    <div class="panel pad analysis-panel"><div class="analysis-title"><div><div class="eyebrow">02 · MAKEUP</div><h2 class="section-title">${makeupArchetype()}</h2></div><button class="btn tertiary" data-page="makeup">${t('edit')}</button></div><p class="section-copy">${state.language==='id'?'Arah finish, warna, coverage, dan ekspresi yang kamu pilih.':'Your selected finish, colour direction, coverage and expression.'}</p>${detailList(makeupDetails.slice(0,3))}<details class="deep-analysis"><summary>${state.language==='id'?'Buka analisis mendalam makeup':'Open in-depth makeup analysis'}</summary>${detailList(makeupDetails)}</details></div>
    <div class="panel pad"><div class="eyebrow">${state.language==='id'?'MODEL WAJAH':'FACE MODEL'}</div><h2 class="section-title">${state.language==='id'?'Lihat lagi hasil preview':'Review your face preview'}</h2><div class="result-preview-controls"><button class="chip ${humanPreviewMode==='base'?'selected':''}" data-preview-mode="base">${state.language==='id'?'Awal':'Baseline'}</button><button class="chip ${humanPreviewMode==='skin'?'selected':''}" data-preview-mode="skin">${state.language==='id'?'Skincare':'Skincare'}</button><button class="chip ${humanPreviewMode==='makeup'?'selected':''}" data-preview-mode="makeup">${state.language==='id'?'Makeup':'Makeup'}</button><button class="btn secondary" data-page="avatar">${state.language==='id'?'Ubah wajah':'Edit face'}</button></div></div>
   </div>
  </div>
  <div class="panel pad" style="margin-top:18px"><div class="grid three"><div class="stat"><b>${state.xp}</b><span>${t('points')}</span></div><div class="stat"><b>${state.badges.length}</b><span>${t('earned')}</span></div><div class="stat"><b>${state.savedProducts.length}</b><span>${t('picks')}</span></div></div><h2 class="section-title" style="margin-top:20px">${state.language==='id'?'Lencana perjalanan':'Journey badges'}</h2>${state.badges.length?state.badges.map(b=>`<span class="achievement">✦ ${esc(b)}</span>`).join(''):`<p class="small muted">${t('noAnswer')}</p>`}<div class="privacy" style="margin-top:18px">${t('localNote')}</div><button class="btn tertiary" id="clearData" style="margin-top:15px">${t('clear')}</button></div>
 </section>`;
}
function finishPage(){return passportPage();}
function makeShareCanvas(){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const ctx=c.getContext('2d');
 const g=ctx.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#503247');g.addColorStop(.55,'#9b637c');g.addColorStop(1,'#e2b8c4');ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);
 for(let i=0;i<20;i++){ctx.beginPath();ctx.arc(90+(i*173)%900,80+(i*211)%1160,15+(i%4)*13,0,Math.PI*2);ctx.strokeStyle='#ffffff24';ctx.lineWidth=2;ctx.stroke();}
 ctx.textAlign='center';ctx.fillStyle='#f8e7ed';ctx.font='bold 23px Arial';ctx.fillText('SHISEIDO BEAUTY COMPANION · VINTAGE GIRLS',540,76);
 ctx.fillStyle='#fff';ctx.font='70px Georgia';ctx.fillText(`${state.profile.name||'Your'}’s`,540,180);ctx.font='78px Georgia';ctx.fillText('Beauty Profile',540,265);
 ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(300,320,480,500,34);ctx.fill();
 try{const live=humanStage?.renderer?.domElement;if(live){ctx.save();ctx.beginPath();ctx.roundRect(320,340,440,460,26);ctx.clip();ctx.drawImage(live,320,340,440,460);ctx.restore();}else throw new Error('No live canvas');}
 catch{ctx.fillStyle='#c995a7';ctx.beginPath();ctx.ellipse(540,560,145,175,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#563847';ctx.font='bold 24px Arial';ctx.fillText('3D BEAUTY MUSE',540,570);}
 ctx.fillStyle='#fff';ctx.font='bold 22px Arial';ctx.fillText('SKIN SIGNATURE',540,885);ctx.font='38px Georgia';ctx.fillText(skinArchetype(),540,930);ctx.font='bold 22px Arial';ctx.fillText('MAKEUP SIGNATURE',540,1000);ctx.font='38px Georgia';ctx.fillText(makeupArchetype(),540,1045);
 ctx.font='bold 35px Arial';ctx.fillText('#CantikGakHarusSama',540,1210);ctx.font='22px Arial';ctx.fillText('BEDA WAJAH, SAMA BERHARGANYA.',540,1260);return c;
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
    if (step===5) { quizKind='skincare';quizIndex=state.skincare.index||0;main.innerHTML=renderQuizPage('skincare',true);initHumanAvatarViewer();return; }
    if (step===6) { quizKind='makeup';quizIndex=state.makeup.index||0;main.innerHTML=renderQuizPage('makeup',true);initHumanAvatarViewer();return; }
    if (step>=7) { main.innerHTML=finishPage();initHumanAvatarViewer('humanResultViewport');return; }
  }
  const page=state.page||'home';
  const map={home:homePage,profile:profilePage,avatar:avatarPage,skincare:()=>renderQuizPage('skincare'),makeup:()=>renderQuizPage('makeup'),palette:palettePage,products:productsPage,passport:passportPage};
  if (page==='avatar') {main.innerHTML=avatarPage();initAvatar();return;}
  if (page==='skincare'||page==='makeup') {quizKind=page;quizIndex=state[page].index||0;main.innerHTML=renderQuizPage(page);initHumanAvatarViewer();return;}
  main.innerHTML=(map[page]||homePage)();
  if(page==='passport')initHumanAvatarViewer('humanResultViewport');
}

function renderPreviewModeLabels(){document.querySelectorAll('[data-preview-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.previewMode===humanPreviewMode));}

// --- Events -----------------------------------------------------------------------------------------
document.addEventListener('click', e=>{
 const page=e.target.closest('[data-page]');if(page&&(state.completed||Number(state.pipelineStep)>=7)){if(page.dataset.page==='skincare'||page.dataset.page==='makeup'){quizIndex=0;state[page.dataset.page].index=0;}setPage(page.dataset.page);return;}
 const bioOpt=e.target.closest('[data-bio-option]');if(bioOpt){state.profile.lifestyle=bioOpt.dataset.bioOption;persist();render();return;}
 if(e.target.closest('#bioNext')){saveBioAndContinue();return;}
 if(e.target.closest('#bioSkip')){saveBioAndContinue(true);return;}
 if(e.target.closest('#saveAvatar')){
  state.avatar.done=true;
  if(!state.badges.includes('Muse Maker')) addPoints(20,'Muse Maker');
  if(!state.completed && state.pipelineStep<7){state.pipelineStep=5;state.page='skincare';state.skincare.index=0;persist();render();}
  else if(!state.completed){state.page='finish';persist();render();}
  else{persist();toast(t('avatarSaved'));}
  return;
 }
 if(e.target.closest('#resetAvatar')){state.avatar.humanConfig=clone(DEFAULT_HUMAN_CONFIG);humanPreviewMode='base';persist();render();toast(state.language==='id'?'Wajah direset.':'Face reset.');return;}
 if(e.target.closest('#randomAvatar')){randomizeHumanFace();return;}
 const tab=e.target.closest('[data-human-tab]');if(tab){humanSection=tab.dataset.humanTab;state.avatar.humanSection=humanSection;persist();mountHumanControls();return;}
 const hc=e.target.closest('[data-human-choice]');if(hc){const value=hc.dataset.humanValue==='__none__'?null:hc.dataset.humanValue;applyHumanControl(hc.dataset.humanSection,hc.dataset.humanChoice,value);return;}
 const hcp=e.target.closest('[data-human-color-pick]');if(hcp){applyHumanControl(hcp.dataset.humanSection,hcp.dataset.humanColorPick,hcp.dataset.humanValue);return;}
 const mz=e.target.closest('[data-makeup-zone]');if(mz){const zone=mz.dataset.makeupZone;state.makeup.look[zone]=!state.makeup.look[zone];persist();if(humanPreviewMode==='makeup')applyHumanVisualMode('makeup');render();return;}
 const pm=e.target.closest('[data-preview-mode]');if(pm){previewModeButton(pm.dataset.previewMode);renderPreviewModeLabels();return;}
 const ans=e.target.closest('[data-quiz-answer]');if(ans){const questions=Q[quizKind];const q=questions[quizIndex];const val=ans.dataset.quizAnswer;let current=state[quizKind].answers[q.id]??(q.multi?[]:'');if(q.multi){current=current.includes(val)?current.filter(x=>x!==val):[...current,val];}else current=val;state[quizKind].answers[q.id]=current;state[quizKind].index=quizIndex;persist();render();return;}
 if(e.target.closest('#quizBack')){quizIndex=Math.max(0,quizIndex-1);state[quizKind].index=quizIndex;persist();render();return;}
 if(e.target.closest('#quizNext')){const questions=Q[quizKind],q=questions[quizIndex],v=state[quizKind].answers[q.id];if(!v||(Array.isArray(v)&&!v.length))return;if(quizIndex<questions.length-1){quizIndex++;state[quizKind].index=quizIndex;persist();render();}else finishQuiz(quizKind);return;}
 if(e.target.closest('#finishJourney')){state.completed=true;state.pipelineStep=8;state.page='passport';addPoints(25,'Journey Starter');persist();render();toast(state.language==='id'?'Beauty Passport siap dibagikan!':'Your Beauty Passport is ready!');return;}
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
 const humanRange=e.target.closest('[data-human-range]');if(humanRange){const control=findHumanControl(humanRange.dataset.humanSection,humanRange.dataset.humanRange);if(control){const updated=control.apply(currentHumanConfig(),Number(humanRange.value));state.avatar.humanConfig=updated;persist();const out=humanRange.parentElement.querySelector('output');if(out)out.textContent=Number(humanRange.value).toFixed(2);clearTimeout(humanConfigTimer);humanConfigTimer=setTimeout(async()=>{try{if(humanAvatar){await humanAvatar.setConfig(currentHumanConfig());humanAppliedConfig=JSON.stringify(currentHumanConfig());applyHumanVisualMode(humanPreviewMode);drawHumanStage();}}catch(err){console.warn(err);}},70);}return;}
 const humanColor=e.target.closest('[data-human-color]');if(humanColor){applyHumanControl(humanColor.dataset.humanSection,humanColor.dataset.humanColor,humanColor.value);return;}
 const makeupLook=e.target.closest('[data-makeup-look]');if(makeupLook){const key=makeupLook.dataset.makeupLook;state.makeup.look[key]=key==='intensity'?Number(makeupLook.value):makeupLook.value;const out=makeupLook.parentElement.querySelector('output');if(out&&key==='intensity')out.textContent=`${makeupLook.value}%`;persist();if(humanPreviewMode==='makeup')applyHumanVisualMode('makeup');return;}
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
