// Sprachen: Deutsch, Türkçe, English.
// Nur Oberflaeche, Warnungen und Sprechblasen werden uebersetzt –
// Schilder IN der Spielwelt bleiben deutsch (das Spiel spielt in Bremen).

export const LANGS = [['de', 'Deutsch'], ['tr', 'Türkçe'], ['en', 'English']];

const S = {
  de: {
    voiceLabel: 'Warnungen und Kinderstimme',
    spokenSurprises: { pinguine: 'Vorsicht, Pinguine! Die watscheln hier zuerst.', ufo: 'Achtung, ein UFO! Na, wo ist denn das Kennzeichen?' },
    loadStages: { data: 'Strecke laden', sky: 'Himmel laden', ground: 'Luftbilder laden', world: 'Stadt bereit', models: 'Fahrzeuge und Figuren' },
    loadErrorTitle: 'Die Tour konnte nicht geladen werden',
    loadErrorText: 'Bitte prüfe deine Verbindung und versuche es noch einmal. Du kannst auch zum Menü zurückkehren und eine andere Strecke wählen.',
    paused: 'Pause', resume: 'Weiterfahren', steerLeft: 'Nach links lenken', steerRight: 'Nach rechts lenken',
    touchHelp: 'Pfeile halten zum Lenken · Pedal zum Beschleunigen · Bremse zum Anhalten · 3 Kanister sammeln, dann Nitro antippen',
    touchNitroReady: 'NITRO antippen!',
    lead: 'Die Radtour mit Kind – auf echten Bremer Straßen',
    level: 'Level', go: "Los geht's!", upTo: 'bis', loading: 'Bremen wird aufgebaut …', loadingSub: 'Echte Gebäude, Luftbilder und Fotos werden geladen',
    kSteer: 'Lenken', kPedal: 'Treten', kBrake: 'Bremsen', kNitro: 'Nitro (3 Kanister sammeln)', kBell: 'Klingel', kPause: 'Pause', space: 'Leertaste',
    credit: 'Kartendaten © OpenStreetMap-Mitwirkende · Luftbilder und 3D-Gebäude (LoD2): Landesamt GeoInformation Bremen (CC BY 4.0) · Fotos: Wikimedia Commons (siehe assets/photos/CREDITS*.md)',
    pause: 'Pause – P zum Weiterfahren', toGoal: 'm bis zum Ziel', sight: 'SEHENSWÜRDIGKEIT', photo: 'FOTO VON HIER', left: '← links', right: 'rechts →',
    nitroCount: 'Nitro: {n} / {m} Kanister', nitroReady: 'LEERTASTE drücken = NITRO!', nitroOn: 'NITRO!!!', tNitroReady: 'NITRO BEREIT!', tCan: 'Nitro-Kanister +1', tHeart: 'Herz +1', start: 'Los!',
    winTitle: 'Ziel erreicht! 🎉', loseTitle: 'Oh nein – Tour beendet!',
    winText: 'Du bist mit deinem Kind sicher am Ziel <b>{goal}</b> angekommen.<br>Zeit: <b>{time}</b> · Herzen: <b>{hearts}/3</b> · Nitro-Kanister: <b>{cans}</b>',
    loseText: 'Zu viele Zusammenstöße. Nach <b>{m} m</b> war Schluss.<br>Tipp: Vor Zebrastreifen und Baustellen bremsen (↓).',
    again: 'Nochmal fahren', retry: 'Neuer Versuch', next: 'Weiter zu Level {n}', menu: 'Menü', allDone: 'Alle Level geschafft – weitere folgen!',
    stats: { speed: 'Tempo', agile: 'Wendigkeit', brake: 'Bremse' },
    veh: {
      fahrrad: ['Fahrrad', 'Der Klassiker mit Kindersitz. Ausgewogen und zuverlässig.'],
      ebike: ['E-Bike', 'Mit Motor-Unterstützung: schnell am Ziel, aber schwerer zu lenken.'],
      scooter: ['E-Scooter', 'Klein und superwendig – das Kind steht vorne auf dem Trittbrett.'],
    },
    levels: {
      1: ['Überseestadt Nord', 'Vom Waller Sand über den Kommodore-Johnsen-Boulevard bis zum Europahafen'],
      2: ['Innenstadt', 'Vom Europahafen über Faulenstraße und Obernstraße bis zum Marktplatz mit Roland'],
      3: ['Bürgerpark', 'Vom Hauptbahnhof durch den Bürgerpark und den Stadtwald bis zum Universum'],
      4: ['Walle', 'Vom Waller Park über die Vegesacker Straße und am Wartburgplatz vorbei zum Kulturhaus Walle'],
    },
    warn: {
      baustelle: 'Baustelle voraus!', parked: 'Parkendes Auto!', slowcar: 'Langsames Fahrzeug – überholen!', van: 'Lieferwagen in zweiter Reihe!',
      cyclist: 'Radfahrer voraus!', pedestrian: 'Zebrastreifen! Fußgänger haben Vorrang!', pothole: 'Schlagloch!', bin: 'Mülltonne auf dem Weg!',
      oncoming: 'Gegenverkehr!', tram: 'Straßenbahn! Nach rechts!', walker: 'Fußgängerzone! Rücksicht nehmen!', ampel: 'Rote Ampel! Anhalten!', ufo: 'UNBEKANNTES FLUGOBJEKT ÜBER DER STRASSE!', affen: 'AFFEN AUF DER FAHRBAHN!',
      dino: 'EIN DINOSAURIER IN DER INNENSTADT!', pinguine: 'PINGUIN-PARADE KREUZT DIE STRASSE!',
      fil: 'ELEFANTEN AUF DEM WEG! LANGSAM!', zuerafe: 'GIRAFFEN KREUZEN – DURCH DIE LÜCKE FAHREN!',
    },
    hit: {
      baustelle: 'In die Absperrung gefahren!', parked: 'Auto gestreift!', slowcar: 'Aufgefahren!', van: 'Lieferwagen gerammt!', cyclist: 'Zusammenstoß mit Radfahrer!',
      pedestrian: 'Fußgänger angefahren – langsam am Zebrastreifen!', pothole: 'Rumms! Schlagloch erwischt.', bin: 'Mülltonne umgefahren!', oncoming: 'Frontal im Gegenverkehr!', tram: 'Von der Straßenbahn erwischt – immer rechts halten!',
      ampel: 'Bei Rot gefahren! Verwarnung von der Polizei.', beam: 'Vom Traktorstrahl erwischt!', alien: 'Außerirdischen angerempelt!', monkey: 'Affe im Weg!',
      banana: 'Auf der Bananenschale ausgerutscht!', walker: 'Fußgänger angerempelt!', dino: 'Dem Dino vor die Füße gefahren!', pinguin: 'Pinguin angerempelt!',
      fil: 'Gegen den Elefanten geprallt!', zuerafe: 'Gegen ein Giraffenbein gefahren!',
    },
    kid: {
      start: ['Los, Papa!', 'Juhu, Fahrradtour!', 'Moin Bremen!'],
      idle: ['Papa, schneller!', 'Guck mal, die Weser!', 'Sind wir bald da?', 'Ich will ein Eis!', 'Klingel mal, Papa!', 'Da ist ein Schiff!'],
      hit: ['Aua! Papa, pass auf!', 'Huch!', 'Nicht so wild, Papa!'], nitroReady: ['Papa, drück den Turbo!'], nitro: ['WUHUUU!', 'Schneller als die Straßenbahn!'],
      pickup: ['Noch einer!', 'Hab ihn!'], ufo: ['Papa!! Ein UFO!!', 'Sind das Marsmenschen?'], affen: ['Papa, guck mal, AFFEN!', 'Die klauen Bananen!'],
      dino: ['PAPA!!! EIN DINO!!!', 'Der ist ja riesig!'], pinguine: ['Oh, Pinguine! Wie süß!', 'Nicht überfahren, Papa!'],
      fil: ['PAPA! Ein ELEFANT!', 'Und ein Baby-Elefant!'], zuerafe: ['Guck mal, wie lang der Hals ist!', 'Giraffen im Bürgerpark?!'],
      landmark: ['Oh, das kenn ich!', 'Wie groß!'], win: ['Geschafft! Nochmal, Papa!'],
    },
  },
  tr: {
    voiceLabel: 'Uyarıları ve çocuğu seslendir',
    spokenSurprises: { pinguine: 'Penguenlere yol ver! Paytak paytak geçiyorlar.', ufo: 'Dikkat, UFO! Eee, bunun plakası nerede?' },
    loadStages: { data: 'Rota yükleniyor', sky: 'Gökyüzü yükleniyor', ground: 'Hava fotoğrafları yükleniyor', world: 'Şehir hazır', models: 'Araçlar ve karakterler' },
    loadErrorTitle: 'Tur yüklenemedi',
    loadErrorText: 'Bağlantını kontrol edip yeniden dene. Menüye dönerek başka bir rota da seçebilirsin.',
    paused: 'Duraklatıldı', resume: 'Devam et', steerLeft: 'Sola yönel', steerRight: 'Sağa yönel',
    touchHelp: 'Yön için okları basılı tut · Pedalla hızlan · Frenle dur · 3 tüp toplayınca Nitro’ya dokun',
    touchNitroReady: 'NİTRO düğmesine dokun!',
    lead: 'Çocukla bisiklet turu – gerçek Bremen sokaklarında',
    level: 'Bölüm', go: 'Hadi başlayalım!', upTo: 'en fazla', loading: 'Bremen kuruluyor …', loadingSub: 'Gerçek binalar, hava fotoğrafları ve fotoğraflar yükleniyor',
    kSteer: 'Yön', kPedal: 'Pedal', kBrake: 'Fren', kNitro: 'Nitro (3 tüp topla)', kBell: 'Zil', kPause: 'Duraklat', space: 'Boşluk',
    credit: 'Harita verisi © OpenStreetMap katkıcıları · Hava fotoğrafları ve 3D binalar (LoD2): Landesamt GeoInformation Bremen (CC BY 4.0) · Fotoğraflar: Wikimedia Commons (bkz. assets/photos/CREDITS*.md)',
    pause: 'Duraklatıldı – devam için P', toGoal: 'm hedefe kaldı', sight: 'GÖRÜLECEK YER', photo: 'BURADAN FOTOĞRAF', left: '← solda', right: 'sağda →',
    nitroCount: 'Nitro: {n} / {m} tüp', nitroReady: 'BOŞLUK tuşuna bas = NİTRO!', nitroOn: 'NİTRO!!!', tNitroReady: 'NİTRO HAZIR!', tCan: 'Nitro tüpü +1', tHeart: 'Kalp +1', start: 'Başla!',
    winTitle: 'Hedefe ulaştın! 🎉', loseTitle: 'Eyvah – tur bitti!',
    winText: 'Çocuğunla birlikte güvenle <b>{goal}</b> hedefine vardın.<br>Süre: <b>{time}</b> · Kalp: <b>{hearts}/3</b> · Nitro tüpü: <b>{cans}</b>',
    loseText: 'Çok fazla çarpışma. <b>{m} m</b> sonra tur bitti.<br>İpucu: Yaya geçidi ve şantiyelerden önce fren yap (↓).',
    again: 'Tekrar sür', retry: 'Yeniden dene', next: '{n}. bölüme geç', menu: 'Menü', allDone: 'Tüm bölümler tamam – yenileri gelecek!',
    stats: { speed: 'Hız', agile: 'Çeviklik', brake: 'Fren' },
    veh: {
      fahrrad: ['Bisiklet', 'Çocuk koltuklu klasik bisiklet. Dengeli ve güvenilir.'],
      ebike: ['Elektrikli bisiklet', 'Motor desteğiyle hedefe hızlı varır, ama yönlendirmesi daha zor.'],
      scooter: ['Elektrikli scooter', 'Küçük ve çok çevik – çocuk önde, basamakta ayakta durur.'],
    },
    levels: {
      1: ['Überseestadt Nord', "Waller Sand'dan Kommodore-Johnsen-Boulevard üzerinden Europahafen'e"],
      2: ['Innenstadt (Şehir merkezi)', "Europahafen'den Faulenstraße ve Obernstraße üzerinden Roland heykelli Marktplatz'a"],
      3: ['Bürgerpark', "Hauptbahnhof'tan Bürgerpark ve Stadtwald içinden Universum'a"],
      4: ['Walle', "Waller Park'tan Vegesacker Straße ve Wartburgplatz çevresinden Kulturhaus Walle'ye"],
    },
    warn: {
      baustelle: 'İleride şantiye!', parked: 'Park etmiş araba!', slowcar: 'Yavaş araç – solla!', van: 'Çift sıra park etmiş kurye aracı!',
      cyclist: 'İleride bisikletli!', pedestrian: 'Yaya geçidi! Öncelik yayaların!', pothole: 'Çukur!', bin: 'Yolda çöp kutusu!',
      oncoming: 'Karşıdan araç geliyor!', tram: 'Tramvay geliyor! Sağa geç!', walker: 'Yaya bölgesi! Yayalara dikkat!', ampel: 'Kırmızı ışık! Dur!', ufo: 'YOLUN ÜSTÜNDE TANIMLANAMAYAN UÇAN CİSİM!', affen: 'YOLDA MAYMUNLAR VAR!',
      dino: 'ŞEHİR MERKEZİNDE DİNOZOR!', pinguine: 'PENGUEN GEÇİDİ YOLU KESİYOR!',
      fil: 'YOLDA FİLLER VAR! YAVAŞ!', zuerafe: 'ZÜRAFALAR GEÇİYOR – ARALARINDAN GEÇ!',
    },
    hit: {
      baustelle: 'Bariyere çarptın!', parked: 'Arabaya sürttün!', slowcar: 'Arkadan çarptın!', van: 'Kurye aracına çarptın!', cyclist: 'Bisikletliyle çarpıştın!',
      pedestrian: 'Yayaya çarptın – yaya geçidinde yavaşla!', pothole: 'Güm! Çukura girdin.', bin: 'Çöp kutusunu devirdin!', oncoming: 'Karşıdan gelen araçla kafa kafaya!', tram: 'Tramvay çarptı – raylarda hep sağdan git!',
      ampel: 'Kırmızıda geçtin! Polisten uyarı aldın.', beam: 'Çekim ışınına yakalandın!', alien: 'Uzaylıya çarptın!', monkey: 'Yolda maymun!',
      banana: 'Muz kabuğuna basıp kaydın!', walker: 'Yayaya çarptın!', dino: 'Dinozorun ayağının dibine girdin!', pinguin: 'Penguene çarptın!',
      fil: 'File çarptın!', zuerafe: 'Zürafanın bacağına çarptın!',
    },
    kid: {
      start: ['Hadi baba!', 'Yaşasın, bisiklet turu!', 'Moin Bremen!'],
      idle: ['Baba, daha hızlı!', 'Bak, Weser nehri!', 'Daha gelmedik mi?', 'Dondurma istiyorum!', 'Zili çal baba!', 'Orada gemi var!'],
      hit: ['Ay! Baba dikkat et!', 'Hoppala!', 'Bu kadar hızlı olmasın baba!'], nitroReady: ['Baba, turboya bas!'], nitro: ['VUHUUU!', 'Tramvaydan bile hızlıyız!'],
      pickup: ['Bir tane daha!', 'Yakaladım!'], ufo: ['Baba!! UFO!!', 'Bunlar Marslı mı?'], affen: ['Baba bak, MAYMUNLAR!', 'Muzları çalıyorlar!'],
      dino: ['BABA!!! DİNOZOR!!!', 'Ne kadar da kocaman!'], pinguine: ['Aa, penguenler! Çok tatlı!', 'Ezme onları baba!'],
      fil: ['BABA! FİL!', 'Bir de yavru fil var!'], zuerafe: ['Bak, boynu ne kadar uzun!', "Bürgerpark'ta zürafa mı?!"],
      landmark: ['Aa, burayı biliyorum!', 'Ne kadar büyük!'], win: ['Başardık! Bir daha baba!'],
    },
  },
  en: {
    voiceLabel: 'Spoken warnings and child dialogue',
    spokenSurprises: { pinguine: 'Watch the penguins! Waddlers have the right of way.', ufo: 'Look out, a UFO! Hang on, where’s its number plate?' },
    loadStages: { data: 'Loading route', sky: 'Loading sky', ground: 'Loading aerial imagery', world: 'City ready', models: 'Vehicles and characters' },
    loadErrorTitle: 'The ride could not be loaded',
    loadErrorText: 'Check your connection and try again. You can also return to the menu and choose another route.',
    paused: 'Paused', resume: 'Continue riding', steerLeft: 'Steer left', steerRight: 'Steer right',
    touchHelp: 'Hold arrows to steer · Pedal to accelerate · Brake to stop · Collect 3 canisters, then tap Nitro',
    touchNitroReady: 'Tap NITRO!',
    lead: 'A bike ride with your kid – on real Bremen streets',
    level: 'Level', go: "Let's go!", upTo: 'up to', loading: 'Building Bremen …', loadingSub: 'Loading real buildings, aerial imagery and photos',
    kSteer: 'Steer', kPedal: 'Pedal', kBrake: 'Brake', kNitro: 'Nitro (collect 3 canisters)', kBell: 'Bell', kPause: 'Pause', space: 'Space',
    credit: 'Map data © OpenStreetMap contributors · Aerial imagery and 3D buildings (LoD2): Landesamt GeoInformation Bremen (CC BY 4.0) · Photos: Wikimedia Commons (see assets/photos/CREDITS*.md)',
    pause: 'Paused – press P to continue', toGoal: 'm to the finish', sight: 'LANDMARK', photo: 'PHOTO FROM HERE', left: '← left', right: 'right →',
    nitroCount: 'Nitro: {n} / {m} canisters', nitroReady: 'Press SPACE = NITRO!', nitroOn: 'NITRO!!!', tNitroReady: 'NITRO READY!', tCan: 'Nitro canister +1', tHeart: 'Heart +1', start: 'Go!',
    winTitle: 'You made it! 🎉', loseTitle: 'Oh no – ride over!',
    winText: 'You and your kid arrived safely at <b>{goal}</b>.<br>Time: <b>{time}</b> · Hearts: <b>{hearts}/3</b> · Nitro canisters: <b>{cans}</b>',
    loseText: 'Too many crashes. The ride ended after <b>{m} m</b>.<br>Tip: brake (↓) before zebra crossings and roadworks.',
    again: 'Ride again', retry: 'Try again', next: 'Continue to level {n}', menu: 'Menu', allDone: 'All levels done – more to come!',
    stats: { speed: 'Speed', agile: 'Agility', brake: 'Brake' },
    veh: {
      fahrrad: ['Bicycle', 'The classic with a child seat. Balanced and reliable.'],
      ebike: ['E-bike', 'Motor assistance gets you there fast, but it is harder to steer.'],
      scooter: ['E-scooter', 'Small and very agile – the kid stands in front on the deck.'],
    },
    levels: {
      1: ['Überseestadt Nord', 'From Waller Sand along Kommodore-Johnsen-Boulevard to the Europahafen'],
      2: ['Innenstadt (city centre)', 'From the Europahafen via Faulenstraße and Obernstraße to the Marktplatz with the Roland statue'],
      3: ['Bürgerpark', 'From the main station through the Bürgerpark and the Stadtwald to the Universum'],
      4: ['Walle', 'From Waller Park along Vegesacker Straße and past Wartburgplatz to Kulturhaus Walle'],
    },
    warn: {
      baustelle: 'Roadworks ahead!', parked: 'Parked car!', slowcar: 'Slow vehicle – overtake!', van: 'Double-parked delivery van!',
      cyclist: 'Cyclist ahead!', pedestrian: 'Zebra crossing! Pedestrians have priority!', pothole: 'Pothole!', bin: 'Rubbish bin in the way!',
      oncoming: 'Oncoming traffic!', tram: 'Tram coming! Keep right!', walker: 'Pedestrian zone! Watch out for people!', ampel: 'Red light! Stop!', ufo: 'UNIDENTIFIED FLYING OBJECT OVER THE ROAD!', affen: 'MONKEYS ON THE ROAD!',
      dino: 'A DINOSAUR IN THE CITY CENTRE!', pinguine: 'PENGUIN PARADE CROSSING THE STREET!',
      fil: 'ELEPHANTS ON THE ROAD! SLOW DOWN!', zuerafe: 'GIRAFFES CROSSING – RIDE THROUGH THE GAP!',
    },
    hit: {
      baustelle: 'Crashed into the barrier!', parked: 'Scraped a car!', slowcar: 'Rear-ended it!', van: 'Hit the delivery van!', cyclist: 'Collided with a cyclist!',
      pedestrian: 'Hit a pedestrian – slow down at crossings!', pothole: 'Thump! Hit a pothole.', bin: 'Knocked over a bin!', oncoming: 'Head-on with oncoming traffic!', tram: 'Hit by the tram – always keep right!',
      ampel: 'Ran a red light! Warning from the police.', beam: 'Caught in the tractor beam!', alien: 'Bumped into an alien!', monkey: 'Monkey in the way!',
      banana: 'Slipped on a banana peel!', walker: 'Bumped into a pedestrian!', dino: 'Rode right under the dinosaur!', pinguin: 'Bumped into a penguin!',
      fil: 'Bumped into the elephant!', zuerafe: "Hit a giraffe's leg!",
    },
    kid: {
      start: ["Let's go, Dad!", 'Yay, a bike ride!', 'Moin Bremen!'],
      idle: ['Faster, Dad!', 'Look, the Weser!', 'Are we there yet?', 'I want ice cream!', 'Ring the bell, Dad!', "There's a ship!"],
      hit: ['Ouch! Dad, watch out!', 'Whoa!', 'Not so wild, Dad!'], nitroReady: ['Dad, hit the turbo!'], nitro: ['WOOHOO!', 'Faster than the tram!'],
      pickup: ['One more!', 'Got it!'], ufo: ['Dad!! A UFO!!', 'Are those Martians?'], affen: ['Dad, look, MONKEYS!', "They're stealing bananas!"],
      dino: ['DAD!!! A DINOSAUR!!!', "It's huge!"], pinguine: ['Oh, penguins! So cute!', "Don't run them over, Dad!"],
      fil: ['DAD! An ELEPHANT!', "And a baby elephant!"], zuerafe: ['Look how long its neck is!', 'Giraffes in the Bürgerpark?!'],
      landmark: ['Oh, I know that one!', 'So big!'], win: ['We did it! Again, Dad!'],
    },
  },
};

let cur = 'de';
try { const s = localStorage.getItem('lang'); cur = S[s] ? s : (S[(navigator.language || 'de').slice(0, 2)] ? navigator.language.slice(0, 2) : 'de'); } catch (e) { /* ohne Speicher: Deutsch */ }

export const lang = () => cur;
export function setLang(l) { if (S[l]) { cur = l; try { localStorage.setItem('lang', l); } catch (e) { /* egal */ } document.documentElement.lang = l; } }
// t('warn.ufo') oder t('nitroCount', {n: 1, m: 3})
export function t(key, vars) {
  let v = key.split('.').reduce((o, k) => (o == null ? o : o[k]), S[cur]);
  if (v == null) v = key.split('.').reduce((o, k) => (o == null ? o : o[k]), S.de);
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  return v;
}
