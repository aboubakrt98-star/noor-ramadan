/* NOOR RAMADAN — JavaScript pur, commentaires en français */
"use strict";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const STORAGE = {
  city:"noor_city", theme:"noor_theme", prayers:"noor_prayers",
  good:"noor_good", fasting:"noor_fasting", tasbih:"noor_tasbih"
};
const cities = {
  "Abidjan":{country:"Côte d'Ivoire",lat:5.36,lon:-4.01},
  "Bouaké":{country:"Côte d'Ivoire",lat:7.69,lon:-5.03},
  "Yamoussoukro":{country:"Côte d'Ivoire",lat:6.82,lon:-5.28},
  "Korhogo":{country:"Côte d'Ivoire",lat:9.46,lon:-5.63},
  "San Pedro":{country:"Côte d'Ivoire",lat:4.75,lon:-6.64},
  "Dakar":{country:"Sénégal",lat:14.69,lon:-17.45},
  "Bamako":{country:"Mali",lat:12.64,lon:-8.00},
  "Conakry":{country:"Guinée",lat:9.64,lon:-13.58},
  "Ouagadougou":{country:"Burkina Faso",lat:12.37,lon:-1.52},
  "Niamey":{country:"Niger",lat:13.51,lon:2.11}
};
const prayerNames = ["Fajr","Dhohr","Asr","Maghrib","Isha"];
const prayerLabels = {Fajr:"Fajr",Dhuhr:"Dhohr",Asr:"Asr",Maghrib:"Maghrib",Isha:"Isha"};
const prayerKeys = ["Fajr","Dhuhr","Asr","Maghrib","Isha"];
let city = localStorage.getItem(STORAGE.city) || "Abidjan";
let timings = null, calendarRows = [], hijriToday = null, nextTimer = null;
let currentDua = 0, tasbihCount = Number(localStorage.getItem(STORAGE.tasbih) || 0);
let selectedDhikr = "SubhanAllah";

function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2800)}
function cleanTime(value){return (value||"").split(" ")[0].slice(0,5)}
function parseTime(value, dayOffset=0){
  const [h,m]=(cleanTime(value)||"00:00").split(":").map(Number);
  const d=new Date();d.setHours(h||0,m||0,0,0);d.setDate(d.getDate()+dayOffset);return d;
}
function duration(target){
  let ms=target-Date.now();if(ms<0)ms=0;
  const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);
  return [h,m,s].map(n=>String(n).padStart(2,"0")).join(":");
}
function localDate(date=new Date()){return `${String(date.getDate()).padStart(2,"0")}-${String(date.getMonth()+1).padStart(2,"0")}-${date.getFullYear()}`}
function dateLabel(date){return new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(date)}
function showScreen(id){
  $$(".screen").forEach(s=>s.classList.toggle("active",s.id===id));
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.screen===id));
  window.scrollTo({top:0,behavior:"smooth"});
}
$$(".nav-item").forEach(b=>b.addEventListener("click",()=>showScreen(b.dataset.screen)));
$("#themeToggle").addEventListener("click",()=>{
  document.body.classList.toggle("night");
  localStorage.setItem(STORAGE.theme,document.body.classList.contains("night")?"night":"day");
});
if(localStorage.getItem(STORAGE.theme)==="night")document.body.classList.add("night");
$("#citySelect").value=city;
$("#cityHero").textContent=`${city}, ${cities[city].country}`;
$("#citySelect").addEventListener("change",e=>{
  city=e.target.value;localStorage.setItem(STORAGE.city,city);
  $("#cityHero").textContent=`${city}, ${cities[city].country}`;
  loadPrayerData();
});
$("#refreshPrayer").addEventListener("click",loadPrayerData);

async function fetchJSON(url){
  const response=await fetch(url);
  if(!response.ok)throw new Error(`Erreur serveur (${response.status})`);
  const data=await response.json();
  if(data.code && data.code!==200)throw new Error(data.status||"Service momentanément indisponible");
  return data;
}
async function loadPrayerData(){
  $("#apiStatus").textContent="Récupération des horaires…";
  $("#prayerList").innerHTML='<p class="muted">Chargement…</p>';
  const c=cities[city];
  try{
    const [dayData,hijriData]=await Promise.all([
      fetchJSON(`https://api.aladhan.com/v1/timingsByCity/${localDate()}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(c.country)}&method=3`),
      fetchJSON(`https://api.aladhan.com/v1/gToH/${localDate()}`)
    ]);
    timings=dayData.data.timings;hijriToday=hijriData.data.hijri;
    renderPrayerTimes();renderHomeDates();updateCountdowns();loadQibla();
    $("#apiStatus").textContent="Horaires actualisés avec Aladhan. Vérifie-les auprès de ta mosquée.";
    loadRamadanCalendar(hijriToday.year);
  }catch(error){
    $("#apiStatus").textContent="Impossible de charger les horaires. Vérifie ta connexion puis actualise.";
    $("#prayerList").innerHTML='<p class="muted">Les horaires ne sont pas disponibles pour le moment.</p>';
    $("#todayLine").textContent=dateLabel(new Date());
    $("#nextPrayerLabel").textContent="Horaires indisponibles";
    $("#countdown").textContent="Connecte-toi à Internet pour actualiser.";
    $("#ramadanCalendar").innerHTML='<p class="muted">Calendrier indisponible pour le moment.</p>';
  }
}
function renderHomeDates(){
  const hijri=hijriToday;
  $("#todayLine").textContent=`${dateLabel(new Date())} • ${hijri.day} ${hijri.month.en} ${hijri.year} H`;
  const isRamadan=Number(hijri.month.number)===9;
  $("#ramadanDay").textContent=isRamadan?`Ramadan • Jour ${hijri.day}`:"En route vers Ramadan";
}
function renderPrayerTimes(){
  $("#prayerList").innerHTML=prayerKeys.map((key,i)=>{
    const apiKey=key==="Dhohr"?"Dhuhr":key;
    return `<div class="prayer-row"><span>${prayerNames[i]}</span><b>${cleanTime(timings[apiKey])}</b></div>`;
  }).join("");
  renderPrayerChecks();
  $("#suhoorTime").textContent=`Fajr : ${cleanTime(timings.Fajr)}`;
  $("#iftarTime").textContent=`Maghrib : ${cleanTime(timings.Maghrib)}`;
}
function nextPrayerInfo(){
  if(!timings)return null;
  const now=new Date(), entries=prayerKeys.map(k=>({name:k==="Dhuhr"?"Dhohr":k,time:parseTime(timings[k])}));
  let next=entries.find(x=>x.time>now);
  if(!next){next={name:"Fajr",time:parseTime(timings.Fajr,1)}}
  return next;
}
function updateCountdowns(){
  if(!timings)return;
  const now=new Date(),next=nextPrayerInfo();
  $("#nextPrayerLabel").textContent=next.name==="Dhohr"?"Prochaine prière • Dhohr":`Prochaine prière • ${next.name}`;
  $("#nextPrayerTime").textContent=cleanTime(timings[next.name==="Dhohr"?"Dhuhr":next.name]);
  $("#countdown").textContent=`Dans ${duration(next.time)}`;
  let fajr=parseTime(timings.Fajr),maghrib=parseTime(timings.Maghrib);
  if(fajr<=now)fajr=parseTime(timings.Fajr,1);
  if(maghrib<=now)maghrib=parseTime(timings.Maghrib,1);
  $("#suhoorCountdown").textContent=duration(fajr);
  $("#iftarCountdown").textContent=duration(maghrib);
}
setInterval(updateCountdowns,1000);

async function loadRamadanCalendar(hijriYear){
  const monthNow=Number(hijriToday.month.number);
  const targetYear=monthNow>9?Number(hijriYear)+1:Number(hijriYear);
  $("#ramadanCalendar").innerHTML='<p class="muted">Préparation du calendrier…</p>';
  const c=cities[city];
  try{
    const data=await fetchJSON(`https://api.aladhan.com/v1/hijriCalendarByCity/${targetYear}/9?city=${encodeURIComponent(city)}&country=${encodeURIComponent(c.country)}&method=3`);
    calendarRows=(data.data||[]).slice(0,30);
    if(!calendarRows.length)throw new Error("Calendrier vide");
    $("#ramadanCalendar").innerHTML=`<table class="calendar"><thead><tr><th>Jour</th><th>Date</th><th>Suhoor (Fajr)</th><th>Iftar (Maghrib)</th></tr></thead><tbody>${calendarRows.map((d,i)=>`<tr><td>${i+1}</td><td>${d.date.gregorian.day}/${d.date.gregorian.month.number}</td><td>${cleanTime(d.timings.Fajr)}</td><td>${cleanTime(d.timings.Maghrib)}</td></tr>`).join("")}</tbody></table>`;
  }catch(e){$("#ramadanCalendar").innerHTML='<p class="muted">Le calendrier du Ramadan n’est pas disponible pour le moment. Réessaie plus tard.</p>'}
}

function getSaved(key, fallback){try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
const prayerState=getSaved(STORAGE.prayers,{});
function renderPrayerChecks(){
  $("#prayerChecks").innerHTML=prayerNames.map(name=>`<label class="check-row"><input type="checkbox" data-prayer="${name}" ${prayerState[name]?"checked":""}><span>${name}</span></label>`).join("");
}
$("#prayerChecks").addEventListener("change",e=>{
  if(e.target.matches("[data-prayer]")){prayerState[e.target.dataset.prayer]=e.target.checked;localStorage.setItem(STORAGE.prayers,JSON.stringify(prayerState))}
});

const surahList=$("#surahList"), surahSearch=$("#surahSearch");
let allSurahs=[];
async function loadSurahs(){
  try{
    const data=await fetchJSON("https://api.alquran.cloud/v1/surah");
    allSurahs=data.data;renderSurahList(allSurahs);
  }catch(e){surahList.innerHTML='<p class="muted">Impossible de charger la liste des sourates. Vérifie ta connexion.</p>'}
}
function renderSurahList(list){
  surahList.innerHTML=list.length?list.map(s=>`<div class="surah-row" data-surah="${s.number}"><span class="surah-number">${s.number}</span><span class="surah-name"><b>${s.englishName} • ${s.name}</b><small>${s.englishNameTranslation} · ${s.numberOfAyahs} versets</small></span><span class="surah-ar">${s.name}</span></div>`).join(""):'<p class="muted">Aucune sourate trouvée.</p>';
}
surahSearch.addEventListener("input",()=>renderSurahList(allSurahs.filter(s=>(s.englishName+" "+s.name+" "+s.englishNameTranslation).toLowerCase().includes(surahSearch.value.toLowerCase()))));
surahList.addEventListener("click",e=>{
  const row=e.target.closest("[data-surah]");if(row)openSurah(Number(row.dataset.surah));
});
$("#backSurahs").addEventListener("click",()=>{
  $("#surahReader").classList.add("hidden");$("#surahBrowser").classList.remove("hidden");
});
async function openSurah(number){
  $("#surahBrowser").classList.add("hidden");$("#surahReader").classList.remove("hidden");
  $("#surahTitle").textContent="Chargement…";$("#verses").innerHTML='<p class="muted">Récupération des versets arabes et français…</p>';
  try{
    const [ar,fr]=await Promise.all([
      fetchJSON(`https://api.alquran.cloud/v1/surah/${number}/quran-uthmani`),
      fetchJSON(`https://api.alquran.cloud/v1/surah/${number}/fr.hamidullah`)
    ]);
    const a=ar.data,f=fr.data;
    $("#surahTitle").textContent=`${a.number}. ${a.englishName} — ${a.name}`;
    $("#surahInfo").textContent=`${a.revelationType==="Meccan"?"Mecquoise":"Médinoise"} • ${a.numberOfAyahs} versets`;
    $("#verses").innerHTML=a.ayahs.map((v,i)=>`<article class="verse"><span class="verse-num">${v.numberInSurah}</span><p class="arabic">${v.text}</p><p class="verse-fr">${f.ayahs[i]?.text||"Traduction indisponible"}</p></article>`).join("");
    window.scrollTo({top:0,behavior:"smooth"});
  }catch(e){$("#surahTitle").textContent="Lecture indisponible";$("#verses").innerHTML='<p class="muted">Impossible de charger cette sourate. Vérifie ta connexion et réessaie.</p>'}
}

const duas=[
 {title:"Doua de rupture du jeûne",ar:"ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ",tr:"Dhahaba adh-dhama’u wabtallatil-‘uruqu wa thabatal-ajru in sha Allah.",fr:"La soif est partie, les veines sont abreuvées et la récompense est confirmée, si Allah le veut."},
 {title:"Doua de Laylat al-Qadr",ar:"اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",tr:"Allahumma innaka ‘afuwwun tuhibbul-‘afwa fa‘fu ‘anni.",fr:"Ô Allah, Tu es Pardonneur et Tu aimes le pardon : accorde-moi Ton pardon."},
 {title:"Doua du matin",ar:"أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ",tr:"Asbahna wa asbahal-mulku lillah.",fr:"Nous voici au matin et la royauté appartient à Allah."},
 {title:"Doua du soir",ar:"أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ",tr:"Amsayna wa amsal-mulku lillah.",fr:"Nous voici au soir et la royauté appartient à Allah."},
 {title:"Demander la guidée",ar:"اللَّهُمَّ اهْدِنِي وَسَدِّدْنِي",tr:"Allahumma ihdini wa saddidni.",fr:"Ô Allah, guide-moi et dirige-moi vers ce qui est juste."},
 {title:"Demander le bien",ar:"رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",tr:"Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ‘adhaban-nar.",fr:"Seigneur, accorde-nous une belle part ici-bas et une belle part dans l’au-delà, et protège-nous du châtiment du Feu."}
];
function renderDua(index){
  const d=duas[index];$("#duaTitle").textContent=d.title;$("#duaArabic").textContent=d.ar;$("#duaTranslit").textContent=d.tr;$("#duaTranslation").textContent=d.fr;
}
function renderDuaLibrary(){
  $("#duaLibrary").innerHTML=duas.map(d=>`<article class="card"><h3>${d.title}</h3><p class="arabic">${d.ar}</p><p class="translit">${d.tr}</p><p>${d.fr}</p></article>`).join("");
}
$("#newDua").addEventListener("click",()=>{
  let n=currentDua;while(duas.length>1&&n===currentDua)n=Math.floor(Math.random()*duas.length);
  currentDua=n;renderDua(currentDua);
});
renderDua(0);renderDuaLibrary();

const names=[
["الرَّحْمَٰنُ","Ar-Rahman","Le Tout Miséricordieux"],["الرَّحِيمُ","Ar-Rahim","Le Très Miséricordieux"],["الْمَلِكُ","Al-Malik","Le Souverain"],["الْقُدُّوسُ","Al-Quddus","Le Très Saint"],["السَّلَامُ","As-Salam","La Source de paix"],["الْمُؤْمِنُ","Al-Mu’min","Le Protecteur de la foi"],["الْمُهَيْمِنُ","Al-Muhaymin","Le Préservateur"],["الْعَزِيزُ","Al-Aziz","Le Tout Puissant"],["الْجَبَّارُ","Al-Jabbar","L’Irrésistible"],["الْمُتَكَبِّرُ","Al-Mutakabbir","Le Suprême"],["الْخَالِقُ","Al-Khaliq","Le Créateur"],["الْبَارِئُ","Al-Bari","Le Producteur"],["الْمُصَوِّرُ","Al-Musawwir","Le Formateur"],["الْغَفَّارُ","Al-Ghaffar","Le Grand Pardonneur"],["الْقَهَّارُ","Al-Qahhar","Le Dominateur"],["الْوَهَّابُ","Al-Wahhab","Le Donateur"],["الرَّزَّاقُ","Ar-Razzaq","Le Pourvoyeur"],["الْفَتَّاحُ","Al-Fattah","Celui qui ouvre"],["الْعَلِيمُ","Al-Alim","L’Omniscient"],["الْقَابِضُ","Al-Qabid","Celui qui retient"],["الْبَاسِطُ","Al-Basit","Celui qui étend"],["الْخَافِضُ","Al-Khafid","Celui qui abaisse"],["الرَّافِعُ","Ar-Rafi","Celui qui élève"],["الْمُعِزُّ","Al-Muizz","Celui qui honore"],["الْمُذِلُّ","Al-Mudhill","Celui qui humilie"],["السَّمِيعُ","As-Sami","Celui qui entend tout"],["الْبَصِيرُ","Al-Basir","Celui qui voit tout"],["الْحَكَمُ","Al-Hakam","Le Juge"],["الْعَدْلُ","Al-Adl","Le Juste"],["اللَّطِيفُ","Al-Latif","Le Subtil et Bienveillant"],["الْخَبِيرُ","Al-Khabir","Le Parfaitement Informé"],["الْحَلِيمُ","Al-Halim","Le Longanime"],["الْعَظِيمُ","Al-Azim","L’Immense"],["الْغَفُورُ","Al-Ghafur","Le Très Pardonneur"],["الشَّكُورُ","Ash-Shakur","Le Reconnaissant"],["الْعَلِيُّ","Al-Ali","Le Très Haut"],["الْكَبِيرُ","Al-Kabir","Le Très Grand"],["الْحَفِيظُ","Al-Hafiz","Le Préservateur"],["الْمُقِيتُ","Al-Muqit","Le Nourricier"],["الْحَسِيبُ","Al-Hasib","Celui qui tient compte"],["الْجَلِيلُ","Al-Jalil","Le Majestueux"],["الْكَرِيمُ","Al-Karim","Le Généreux"],["الرَّقِيبُ","Ar-Raqib","Le Vigilant"],["الْمُجِيبُ","Al-Mujib","Celui qui exauce"],["الْوَاسِعُ","Al-Wasi","L’Immense"],["الْحَكِيمُ","Al-Hakim","Le Sage"],["الْوَدُودُ","Al-Wadud","Le Tout Affectueux"],["الْمَجِيدُ","Al-Majid","Le Très Glorieux"],["الْبَاعِثُ","Al-Baith","Celui qui ressuscite"],["الشَّهِيدُ","Ash-Shahid","Le Témoin"],["الْحَقُّ","Al-Haqq","La Vérité"],["الْوَكِيلُ","Al-Wakil","Le Garant"],["الْقَوِيُّ","Al-Qawiyy","Le Fort"],["الْمَتِينُ","Al-Matin","Le Ferme"],["الْوَلِيُّ","Al-Waliyy","Le Protecteur"],["الْحَمِيدُ","Al-Hamid","Le Digne de louange"],["الْمُحْصِي","Al-Muhsi","Celui qui dénombre"],["الْمُبْدِئُ","Al-Mubdi","Celui qui commence"],["الْمُعِيدُ","Al-Muid","Celui qui ramène"],["الْمُحْيِي","Al-Muhyi","Celui qui donne la vie"],["الْمُمِيتُ","Al-Mumit","Celui qui donne la mort"],["الْحَيُّ","Al-Hayy","Le Vivant"],["الْقَيُّومُ","Al-Qayyum","Celui qui subsiste par Lui-même"],["الْوَاجِدُ","Al-Wajid","Celui qui trouve"],["الْمَاجِدُ","Al-Majid","Le Noble"],["الْوَاحِدُ","Al-Wahid","L’Unique"],["الصَّمَدُ","As-Samad","L’Absolu"],["الْقَادِرُ","Al-Qadir","Le Capable"],["الْمُقْتَدِرُ","Al-Muqtadir","Le Tout Puissant"],["الْمُقَدِّمُ","Al-Muqaddim","Celui qui avance"],["الْمُؤَخِّرُ","Al-Mu’akhkhir","Celui qui retarde"],["الأَوَّلُ","Al-Awwal","Le Premier"],["الآخِرُ","Al-Akhir","Le Dernier"],["الظَّاهِرُ","Az-Zahir","L’Apparent"],["الْبَاطِنُ","Al-Batin","Le Caché"],["الْوَالِي","Al-Wali","Le Maître"],["الْمُتَعَالِي","Al-Mutaali","Le Très Élevé"],["الْبَرُّ","Al-Barr","Le Bienfaisant"],["التَّوَّابُ","At-Tawwab","Celui qui accueille le repentir"],["الْمُنْتَقِمُ","Al-Muntaqim","Celui qui rétribue"],["الْعَفُوُّ","Al-Afuww","Celui qui efface les fautes"],["الرَّؤُوفُ","Ar-Ra’uf","Le Très Compatissant"],["مَالِكُ الْمُلْكِ","Malik-ul-Mulk","Le Maître du Royaume"],["ذُو الْجَلَالِ وَالإِكْرَامِ","Dhul-Jalali wal-Ikram","Le Détenteur de majesté et de générosité"],["الْمُقْسِطُ","Al-Muqsit","L’Équitable"],["الْجَامِعُ","Al-Jami","Celui qui rassemble"],["الْغَنِيُّ","Al-Ghani","Le Riche qui se suffit"],["الْمُغْنِي","Al-Mughni","Celui qui enrichit"],["الْمَانِعُ","Al-Mani","Celui qui empêche"],["الضَّارُّ","Ad-Darr","Celui qui peut éprouver"],["النَّافِعُ","An-Nafi","Celui qui accorde le bénéfice"],["النُّورُ","An-Nur","La Lumière"],["الْهَادِي","Al-Hadi","Le Guide"],["الْبَدِيعُ","Al-Badi","L’Incomparable Créateur"],["الْبَاقِي","Al-Baqi","L’Éternel"],["الْوَارِثُ","Al-Warith","L’Héritier"],["الرَّشِيدُ","Ar-Rashid","Celui qui guide avec sagesse"],["الصَّبُورُ","As-Sabur","Le Patient"],["الأَحَدُ","Al-Ahad","L’Unique, sans associé"]
];
function renderNames(filter=""){
  const list=names.map((n,i)=>({...{n},i})).filter(x=>x.n.join(" ").toLowerCase().includes(filter.toLowerCase()));
  $("#namesList").innerHTML=list.map(x=>`<article class="name-item"><b>${x.n[0]}</b><strong>${x.i+1}. ${x.n[1]}</strong><small>${x.n[2]}</small></article>`).join("")||'<p class="muted">Aucun nom trouvé.</p>';
}
$("#namesSearch").addEventListener("input",e=>renderNames(e.target.value));renderNames();

const goodItems=["Accomplir mes cinq prières","Lire quelques versets du Coran","Faire du dhikr","Faire une invocation","Aider une personne","Éviter la médisance","Faire une aumône","Demander pardon à Allah"];
let goodState=getSaved(STORAGE.good,{});
function renderGood(){
  $("#goodActions").innerHTML=goodItems.map((x,i)=>`<label class="check-row"><input type="checkbox" data-good="${i}" ${goodState[i]?"checked":""}><span>${x}</span></label>`).join("");
  const done=goodItems.filter((_,i)=>goodState[i]).length,pct=Math.round(done/goodItems.length*100);
  $("#goodProgress").style.width=pct+"%";$("#goodProgressText").textContent=`${pct} % accompli (${done}/${goodItems.length})`;
}
$("#goodActions").addEventListener("change",e=>{
  if(e.target.matches("[data-good]")){goodState[e.target.dataset.good]=e.target.checked;localStorage.setItem(STORAGE.good,JSON.stringify(goodState));renderGood()}
});renderGood();

let fasting=getSaved(STORAGE.fasting,[]);
function renderFasting(){
  $("#fastGrid").innerHTML=Array.from({length:30},(_,i)=>`<button class="fast-day ${fasting.includes(i+1)?"done":""}" data-fast="${i+1}" aria-label="Jour ${i+1}">${i+1}</button>`).join("");
  $("#fastProgress").style.width=(fasting.length/30*100)+"%";$("#fastProgressText").textContent=`${fasting.length} / 30 jours cochés`;
}
$("#fastGrid").addEventListener("click",e=>{
  const b=e.target.closest("[data-fast]");if(!b)return;const n=Number(b.dataset.fast);
  fasting=fasting.includes(n)?fasting.filter(x=>x!==n):[...fasting,n].sort((a,b)=>a-b);
  localStorage.setItem(STORAGE.fasting,JSON.stringify(fasting));renderFasting();
});renderFasting();

$("#zakatAmount").addEventListener("input",e=>{
  const amount=Math.max(0,Number(e.target.value)||0);
  $("#zakatResult").textContent=Math.round(amount*.025).toLocaleString("fr-FR")+" FCFA";
});

function renderTasbih(){
  $("#tasbihCount").textContent=tasbihCount;$("#tasbihName").textContent=selectedDhikr;
  $("#tasbihProgress").textContent=`${tasbihCount} / ${$("#tasbihGoal").value}`;
}
$$("[data-dhikr]").forEach(b=>b.addEventListener("click",()=>{
  selectedDhikr=b.dataset.dhikr;$$("[data-dhikr]").forEach(x=>x.classList.toggle("active",x===b));renderTasbih();
}));
$("#tasbihTap").addEventListener("click",()=>{
  tasbihCount++;localStorage.setItem(STORAGE.tasbih,tasbihCount);renderTasbih();
  if(tasbihCount===Number($("#tasbihGoal").value))toast("Objectif atteint, Alhamdulillah !");
});
$("#tasbihReset").addEventListener("click",()=>{tasbihCount=0;localStorage.setItem(STORAGE.tasbih,0);renderTasbih()});
$("#tasbihGoal").addEventListener("change",renderTasbih);renderTasbih();

async function loadQibla(){
  const c=cities[city];
  try{
    const data=await fetchJSON(`https://api.aladhan.com/v1/qibla/${c.lat}/${c.lon}`);
    const angle=Number(data.data.direction);
    $("#qiblaAngle").textContent=`Direction de la Qibla : ${angle.toFixed(1)}° depuis le nord`;
    $("#qiblaCompass .needle").style.transform=`rotate(${angle}deg)`;
    $("#qiblaStatus").textContent="Boussole indicative basée sur la position de la ville. Oriente ton téléphone vers le nord réel pour utiliser l’angle.";
  }catch(e){$("#qiblaStatus").textContent="Direction indisponible. Vérifie ta connexion."}
}

const verses=[
 {ar:"فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",fr:"À côté de la difficulté est, certes, une facilité.",ref:"Coran, 94:6"},
 {ar:"إِنَّ اللَّهَ مَعَ الصَّابِرِينَ",fr:"Allah est avec les endurants.",ref:"Coran, 2:153"},
 {ar:"فَاذْكُرُونِي أَذْكُرْكُمْ",fr:"Souvenez-vous de Moi donc, Je vous protégerai.",ref:"Coran, 2:152"},
 {ar:"وَهُوَ مَعَكُمْ أَيْنَ مَا كُنْتُمْ",fr:"Et Il est avec vous où que vous soyez.",ref:"Coran, 57:4"},
 {ar:"إِنَّ اللَّهَ يُحِبُّ الْمُحْسِنِينَ",fr:"Allah aime les bienfaisants.",ref:"Coran, 2:195"}
];
const hadiths=[
 {t:"Les actes ne valent que par les intentions.",r:"Rapporté par Al-Bukhari et Muslim"},
 {t:"La meilleure parole est le rappel d’Allah.",r:"Sens rapporté dans les recueils de hadiths"},
 {t:"Facilitez les choses et ne les rendez pas difficiles.",r:"Rapporté par Al-Bukhari et Muslim"},
 {t:"Un sourire à ton frère est une aumône.",r:"Rapporté par At-Tirmidhi"}
];
function renderDailyReminders(){
  const day=Math.floor(new Date(new Date().toDateString()).getTime()/86400000);
  const v=verses[((day%verses.length)+verses.length)%verses.length],h=hadiths[((day%hadiths.length)+hadiths.length)%hadiths.length];
  $("#dailyVerseArabic").textContent=v.ar;$("#dailyVerse").textContent=`« ${v.fr} »`;$("#dailyVerseRef").textContent=v.ref;
  $("#dailyHadith").textContent=`« ${h.t} »`;$("#dailyHadithRef").textContent=h.r;
}
renderDailyReminders();
loadSurahs();
loadPrayerData();
