# Moin Bremen! – Die Radtour

Bremen'de geçen, birinci şahıs bir bisiklet oyunu. Sürücü önünde çocuğuyla gerçek Bremen sokaklarında ilerler,
trafikteki engellerden kaçar, üç nitro tüpü toplayınca hızlanır. Her bölümde iki sürpriz vardır.

- **Bölüm 1 – Überseestadt Nord:** Waller Sand → Kommodore-Johnsen-Boulevard → Konsul-Smidt-Straße → Europahafen (UFO ve maymunlar)
- **Bölüm 2 – Innenstadt:** Europahafen → Faulenstraße → Obernstraße → Marktplatz (penguenler ve dinozor)
- **Bölüm 3 – Bürgerpark:** Hauptbahnhof → Bürgerpark → Stadtwald → Universum (yaklaşık 4,4 km, filler ve zürafalar)
- **Bölüm 4 – Walle:** Waller Park → Vegesacker Straße → Wartburgplatz çevresi → Kulturhaus Walle (yaklaşık 2,5 km; penguenler ve UFO)
- **Araçlar:** bisiklet, elektrikli bisiklet, elektrikli scooter
- **Diller:** Deutsch, Türkçe, English (oyun dünyasındaki tabelalar Almanca kalır)

## Çalıştırma

macOS'ta `Spiel starten.command` dosyasına çift tıklayın. Elle başlatmak için:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Sonra tarayıcıda `http://127.0.0.1:8765/` adresini açın. Kurulum gerekmez; Three.js `lib/` klasöründedir.

Tuşlar: ← → yön, ↑ pedal, ↓ fren, boşluk nitro, K zil, P duraklat.

## Yapı

| Klasör | İçerik |
|---|---|
| `js/` | Oyun kodu (`levels.js` bölüm ayarları, `i18n.js` üç dilli metinler) |
| `data/` | Bölüm verileri (OpenStreetMap'ten üretilir) |
| `assets/` | Hava fotoğrafları, fotoğraflar, 3D modeller, gökyüzü, dokular |
| `tools/` | Bölüm üretici ve varlık indirici betikler |

Yeni bölüm eklemek için `tools/levelN.cfg.json` yazın, sonra:

```bash
python3 -I tools/build_level.py tools/levelN.cfg.json
python3 -I tools/fetch_assets.py N
```

`build_level.py`, `data/raw/` altında ham bir Overpass (OpenStreetMap) dışa aktarımı bekler; bu dosyalar depoya dahil değildir.

Walle bölümü mevcut `data/raw/uebersee.json` harita dökümünden üretilir:

```bash
python3 -I tools/build_level.py tools/level4.cfg.json
python3 -I tools/fetch_assets.py 4 ortho
```

`tools/level4.cfg.json` içindeki `imagery` ayarları, genel hava fotoğrafları için
512 metrelik karolar ve 1024 piksel çözünürlük seçer. Bu bölüm yeni 3D model indirmez;
mevcut penguen ve uzaylı modellerini kullanır. Park ve bisiklet yollarında araç trafiği yoktur.
Üç mekân fotoğrafının kaynakları ve lisansları `assets/photos/CREDITS_L4.md` dosyasındadır.
Yerel sunucuda `http://127.0.0.1:8765/?level=4` adresi Walle seçili menüyü açar.

## Kaynaklar ve lisanslar

Oyun kodu bu depoya aittir. Üçüncü taraf içerikler kendi lisanslarına tabidir:

- Harita verisi: © OpenStreetMap katkıcıları (ODbL). `data/` klasöründeki bölüm verileri OpenStreetMap'ten türetilmiştir ve ODbL lisansındadır.
- Hava fotoğrafları: DOP20/DOP10 2023, Quelle: Landesamt GeoInformation Bremen (CC BY)
- 3D binalar (gerçek çatı biçimleri): 3D-Gebäudemodell LoD2, Stand 2026-03, Quelle: Landesamt GeoInformation Bremen (CC BY 4.0) — `tools/lod2_buildings.py N`
- Fotoğraflar: Wikimedia Commons – ayrıntılar `assets/photos/CREDITS*.md`
- 3D modeller: Sketchfab (CC BY 4.0) ve Kenney Car Kit (CC0) – ayrıntılar `assets/photos/CREDITS.md`
- Gökyüzü, asfalt, tuğla, sıva, kaldırım, çim: Poly Haven (CC0); ofis cepheleri ve yapraklar: ambientCG (CC0)
- Gerçek dükkân adları, kafeler, bisiklet parkları ve banklar: OpenStreetMap — `python3 -I tools/fetch_poi.py N`
- Three.js (MIT)

## Yükleme ve dokunmatik kontroller

- Her bölüm yalnızca kendi sürpriz karakterlerini yükler. Başarıyla yüklenen modeller aynı oturumda tekrar kullanılır.
- Genel hava fotoğrafları başlangıçta yüklenir. Yüksek çözünürlüklü zemin ve mekân fotoğrafları, oyuncu rota üzerinde yaklaştıkça en fazla üç eşzamanlı istekle indirilir.
- Yükleme ekranı şehir ve modellerin ilerlemesini ayrı gösterir. Menü düğmesi yüklemeyi iptal eder. Zorunlu rota verisi yüklenemezse yeniden deneme ve menüye dönüş sunulur.
- Eksik isteğe bağlı harita dosyaları, doku veya modeller oyunu durdurmaz; mevcut sade görseller kullanılır. JSON istekleri 30, doku/model beklemeleri 45 saniyeyle sınırlıdır.
- Dokunmatik cihazlarda ve dar pencerelerde yön, pedal, fren, nitro, zil ve duraklatma düğmeleri görünür. Birden fazla düğme aynı anda basılı tutulabilir.
- Fren nitroyu keser. Pencere odağını kaybetmek veya sekmeyi gizlemek oyunu duraklatır; devam düğmesiyle veya P ile sürdürülür.

Kontroller (Node.js kuruluysa):

```bash
node --test tests/*.test.mjs
```
