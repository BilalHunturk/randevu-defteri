# Ziyaret planlama — Tasarım

Tarih: 2026-12-21
Durum: onay bekliyor
Önceki belge: `2026-11-10-randevu-defteri-design.md`. Girdi notları: `2026-12-21-ziyaret-ajandasi-notlar.md`.

Bu belgede **[K]** ile işaretlenenler kullanıcının kararıdır. İşaretsiz her
seçim Claude'un kararıdır ve itiraz edilebilir.

## 1. Amaç ve neden

Randevu Defteri'nin ilk kesin kullanıcısı tek kişilik bir ilaçlama
işletmesidir. Bu işletme planını bugün kâğıt ajandada yapıyor:

- Yılın her günü için bir sayfa var. O gün gidilecek firmalar o sayfaya yazılıyor.
- Ay sonunda 2-3 saat oturulup gelecek ay planlanıyor. Geçen ay hangi gün
  kime gidildiyse, bu ay o güne yakın bir güne yazılıyor.
- Gidilen firmanın üstü çiziliyor. Gidilemeyen firmanın üstü çizilmiyor,
  firma başka bir güne taşınıyor.
- Bazı firmalara gün verilmiyor. Bunlar zihinde bir "bekleyenler"
  listesinde tutuluyor ve boşluk olunca bir güne yazılıyor.
- Firmaların çoğuna ayda bir gidiliyor. Bazılarına bir kez, bazılarına
  yalnızca yazın ya da kışın gidiliyor.

Ölçüt müşterinin kendi sorusu: **"Uygulama ajanda kadar kolay olabilir mi?"**
Bu özellik ajandanın yerini alacak. Bunun için aylık planlamayı
kâğıttakinden hızlı yaptırmalı ve ertelemeyi kâğıttaki kadar zahmetsiz
kılmalı.

Kullanıcının kararları:

- Özellik ayrı bir uygulama olmayacak, Randevu Defteri'nin içinde büyüyecek [K].
- Satılabilir ve sonra GİB fatura uygulamasına (`C:/work/gib-fatura-mobil`)
  taşınabilir olacak [K].
- Müşteri listesi JSON ya da Excel dosyasından alınabilecek. Kayıt
  eklerken bu listeden seçilebilecek [K].
- Bekleyenler ekranın yanında bir grup olacak. Bir firma oradan basılı
  tutulup sürüklenerek sayfaya eklenecek [K].
- Her firmanın bir "Her ay" anahtarı olacak ve anahtar varsayılan olarak
  **açık** gelecek. Aylık olmayan firmada müşteri anahtarı kapatacak [K].
- Bekleyenler listesi önce elle, sonra kendiliğinden dolacak [K].
- Aylık firmalar gelecek aya **soluk taslak** olarak yazılacak [K].
- Taslak, ayın **aynı gününe** düşecek [K].
- Yapım yolu C olacak: kayıt ortak, kurallar ayrı (bölüm 6) [K].
- Bölüm 4'teki firma listesi, erteleme çubuğu ve bekleyenler önerileri
  kullanıcı tarafından "doğru" diye onaylandı [K].

## 2. Başarı ölçüsü

- Müşteri gelecek ayı yarım saatten kısa sürede planlıyor (bugün 2-3 saat).
- Bir ziyareti ertelemek en fazla iki dokunuş sürüyor: basılı tut, seçeneğe kaydır ve bırak.
- Müşteri iki hafta boyunca ajandaya dönmüyor.
- Firma listesi olmayan bir kullanıcı (örneğin berber) defterde hiçbir değişiklik görmüyor.

## 3. Kapsam dışı (bilinçli olarak)

- Sunucu, hesap, birden fazla cihaz, birden fazla kullanıcı ya da teknisyen.
- Aylık dışında aralıklar (iki haftada bir, üç ayda bir) ve mevsimlik
  hatırlatma ("Haziran'da hatırlat"). Aylık olmayan firma elle planlanır.
- Ay takvimi görünümü. Planlama gün sayfası ve hafta şeridiyle yapılır.
- Rota ya da harita sıralaması.
- Fatura bağlantısı: ziyaretten fatura kesmek ya da faturadan ziyaret
  çıkarmak. Birleşme ayrı bir iştir.
- Firma şubeleri, ücret raporu, bildirim.
- Eski düz randevuların firmalara kendiliğinden bağlanması.

Önceki tasarım (4.2) "tekrarlayan randevular", "sürükleyip bırakarak
taşıma" ve "müşteriler ekranı" özelliklerini ilk sürümün dışında
bırakmıştı. Bu belge bu üçünü bilerek ekliyor. Üçü de yalnızca firma
listesi olan kullanıcıya görünüyor.

## 4. Ne yapılacak

### 4.1 Firmalar

- **Firma kaydı** şu alanlardan oluşur: ad (zorunlu), telefon, adres, not,
  "Her ay" (varsayılan açık), son gidiş ipucu (bölüm 4.3) ve bekleme işareti
  (bölüm 4.5).
- Silme, defterdeki gibi işaretle yapılır. İki silinmemiş firmanın adı aynı
  olamaz. Karşılaştırmada Türkçe büyük-küçük harf ve aksan farkı yok sayılır
  (mevcut `foldText` kullanılır).
- **Firmalar ekranı** Ayarlar'dan açılır. Ekranda arama, firma listesi,
  "Dosyadan al" ve "Yeni firma" bulunur. Listede her firmanın son gidiş
  tarihi ve "Her ay" durumu görünür.
- **Firma ekranında** alanlar düzenlenir, "Her ay" anahtarı bulunur ve
  "Bekleyenlere ekle" ile "Sil" seçenekleri yer alır. Altında o firmanın
  son ziyaretleri tarih sırasıyla listelenir (son 12 ziyaret).
- Silinen firmanın kayıtları yerinde kalır ve düz randevu gibi davranır.
  Firma bekleyenlerden ve hazırlıktan çıkar.
- **Firma şu üç yoldan biriyle oluşur:** dosyadan alarak, Firmalar
  ekranında elle girerek, ya da kayıt formundaki "Firmalara ekle"
  seçeneğiyle. Bu seçenek yalnızca yazılan ad listede yoksa görünür.
  Listede olmayan bir adla kaydedilen kayıt bugünkü gibi düz randevu
  olarak kalır. Firma kendiliğinden oluşmaz. Böylece bir berberin her
  müşterisi firma olmaz ve gelecek aya taslak olarak yazılmaz.
- **Kayıt eklerken öneri:** Ad yazmaya başlanınca öneriler önce firma
  listesinden, sonra geçmiş randevulardan gelir. Firma seçilirse kayıt o
  firmaya bağlanır ve firmanın telefonu ile adresi gelir. Kaydın yazısı
  firma adının o anki kopyasıdır ve sonradan düzenlenebilir.

### 4.2 Dosyadan alma

- Dosya, yedek geri yüklemedeki seçiciyle seçilir (`File.pickFileAsync`).
- **CSV:** Virgül ya da noktalı virgülle ayrılmış olabilir. Türkçe Excel
  noktalı virgül kullanır. UTF-8 olmalıdır, başındaki BOM yok sayılır.
- **JSON:** Nesnelerden oluşan bir dizi.
- **Excel (.xlsx):** İlk sayfası okunur.
- **Sütunlar** başlık adından tanınır. Büyük-küçük harf ve Türkçe karakter
  farkı yok sayılır:

  | Alan | Kabul edilen başlıklar | Not |
  |---|---|---|
  | ad | ad, firma, unvan, isim | zorunlu |
  | telefon | telefon, tel, gsm | |
  | adres | adres | |
  | not | not, açıklama | |
  | son gidiş | son_ziyaret, son ziyaret, son gidiş | YYYY-AA-GG ya da GG.AA.YYYY |
  | her ay | her_ay, her ay, aylık | evet/hayır, 1/0. Boşsa açık |

- Kaydetmeden önce bir **önizleme** gösterilir: "221 firma bulundu: 198
  yeni, 23 mevcut. 3 satır okunamadı". Okunamayan satırlar satır
  numarasıyla listelenir. "Ekle" denince tek işlemde kaydedilir.
- **Aynı adlı mevcut firma:** Dosyadaki dolu bir alan, firmanın yalnızca
  **boş** alanını doldurur. Elle yazılmış dolu bir alanın üstüne yazılmaz.
  Bu, fatura uygulamasındaki "elle yazılmış bilgiler kaybolmasın"
  dersinin aynısıdır. Son gidiş ipucu ise her zaman daha yeni olan tarihle
  güncellenir.
- Ayrıca "Geri al" çubuğu çıkar. Geri al, bu alımda eklenen firmaları
  siler ve güncellenen alanları eski haline döndürür.
- Fatura uygulaması ileride aynı sütunlarla bir dosya üretebilir. Son gidiş
  sütununa son fatura tarihi yazılırsa, ilk ay da hazırlığa girer (4.3).
  Bu belgenin kapsamında yalnızca okuma tarafı vardır.

### 4.3 Gelecek ayı hazırlama

- **Son gidiş:** Bir firmanın son gidişi, o firmaya bağlı ve "yapıldı"
  durumundaki silinmemiş kayıtların en yeni tarihidir. Böyle bir kayıt
  yoksa, ya da dosyadan gelen ipucu daha yeniyse, ipucu kullanılır.
- **Düğme:** "Ocak'ı hazırla" düğmesi, ayın son 7 gününde ve en az bir
  aylık firma varsa hafta şeridinin başlığında görünür. Ayarlar'daki
  Firmalar bölümünden her zaman çalıştırılabilir; orada hangi ayın
  hazırlanacağı seçilir.
- **Hesap:** Gelecek ay H, içinde bulunulan ay B olsun. Şu koşulların
  hepsini sağlayan her firma için H ayına bir taslak kayıt oluşur:
  - firma silinmemiş,
  - "Her ay" anahtarı açık,
  - son gidişi B ayında,
  - H ayında silinmemiş hiçbir kaydı yok.

  Bu kural hazırlığı tekrar çalıştırılabilir kılar: ikinci basış yalnızca
  eksik kalanları ekler.
- **Gün:** Taslak, son gidişin ay içindeki gün numarasına düşer [K]. Ay
  daha kısaysa son güne düşer (31 Ocak'tan Şubat'a: 28 ya da 29). Gün
  çalışılmayan bir güne denk gelirse en yakın iş gününe kayar. Önceki
  ve sonraki iş günü eşit uzaklıktaysa sonraki seçilir. Sonraki gün ayın
  dışında kalıyorsa önceki seçilir.
- **Taslak kayıt:** Saatsizdir. Yazısı firmanın adıdır, telefonu ve adresi
  firmadan gelir, durumu "planlandı", taslak işareti açıktır.
- Hazırlıktan sonra bir özet gösterilir: "Ocak'a 46 taslak yazıldı". Bunu
  "Geri al" izler ve bu hazırlıkta oluşan bütün taslakları tek seferde siler.
- Son gidişi B ayında olmayan aylık firmalar taslak almaz. Bu firmalar
  bekleyenlere düşer (4.5).

### 4.4 Taslak ve "Ayı onayla"

- Taslak kart soluk çizilir. Hafta şeridinde taslaklar soluk nokta olarak sayılır.
- Taslak kart normal bir kart gibi davranır: işaretlenebilir, sürüklenebilir
  ve çubuğu açılır. Taslakta bir değişiklik yapılınca (tarih, saat, durum ya
  da yazı) taslak işareti kalkar, çünkü müşteri ona bakmış olur.
- **"Ayı onayla"** düğmesi, seçili ayda en az bir taslak varsa hafta
  şeridinin başlığında görünür. Düğme o ayın bütün taslaklarının işaretini
  kaldırır. Ardından "Geri al" çıkar.
- Taslak işareti yalnızca görünüşü etkiler. Taslak kayıt aramada, sayımda
  ve son gidiş hesabında normal kayıt gibi davranır. Taslak kayıt "yapıldı"
  olmadığı için son gidişi değiştirmez.

### 4.5 Bekleyenler

- **Listeye üç türlü firma girer:**
  1. **Elle eklenenler:** Firma ekranındaki "Bekleyenlere ekle".
  2. **Atılanlar:** Bir firma kartındaki "Bekleyene" seçeneği. Kayıt silinir
     (işaretle) ve firma bekleme işareti alır.
  3. **Kendiliğinden düşenler:** Şu koşulların hepsini sağlayan aylık firmalar:
     - son gidişi var ve içinde bulunulan aydan önce,
     - bugünden sonra ya da bugün planlanmış silinmemiş bir kaydı yok.

     Hiç gidilmemiş ve ipucu olmayan firma kendiliğinden düşmez. Yoksa
     dosyadan alınan bütün firmalar ilk gün listeye dolardı.
- Bekleme işareti, firmada "beklemeye alındığı tarih" olarak tutulur.
  Kendiliğinden düşenler saklanmaz, her açılışta hesaplanır.
- Bir firma listede yalnızca bir kez görünür, birden fazla yoldan girmiş olsa bile.
- "Bekleyene"nin geri alınması kaydı geri getirir ve firmanın bekleme
  işaretini eski haline döndürür.
- **Sıralama:** Son gidişi en eski olan en üstte durur, hiç gidilmemiş
  olanlar en başta. Her satırda firma adı ve "son gidiş: 12 Kas" ya da
  "hiç gidilmedi" yazar. Kendiliğinden düşenler küçük bir "aylık"
  etiketiyle ayrılır.
- **Panel:** Gün sayfasının sağ kenarında dar bir sekmede durur ve sekmede
  bekleyenlerin sayısı yazar. Dokununca panel açılır, boşluğa dokununca ya
  da sekmeye yeniden dokununca kapanır. Liste boşsa ve hiç firma yoksa
  sekme görünmez.
- **Sürükleme:** Bir satır basılı tutulunca panel kapanır ve parmağın
  altında firmanın kartı belirir. Kart şu yerlere bırakılabilir:
  - bir saat satırı: o gün, o saat,
  - "Saatsiz" satırı: o gün, saatsiz,
  - hafta şeridindeki bir gün: o gün, saatsiz.

  Sayfanın üst ya da alt kenarına yaklaşınca sayfa kendiliğinden kayar.
  Geçerli bir yerin dışında bırakılırsa hiçbir şey olmaz.
- Bırakınca, firmadan normal (taslak olmayan) bir "planlandı" kaydı oluşur
  ve firmanın bekleme işareti kalkar. Ardından "Geri al" çıkar.
- Listede bir satıra kısa dokunmak firma ekranını açar.

### 4.6 Erteleme çubuğu

Firmaya bağlı bir kartta basılı tutunca açılan çubuk şu seçenekleri gösterir:

```
 [✓ Yapıldı] [→ Yarına] [⏸ Bekleyene] [📅 Gün seç] [🗑 Sil]
```

- **Yapıldı:** Durumu "yapıldı" yapar. Kart zaten "yapıldı" ise
  "planlandı"ya döndürür.
- **Yarına:** Kaydı bir sonraki **iş gününe** taşır, saatini korur.
  "Geri al" çubuğu nereye taşındığını söyler: "Pazartesi'ye taşındı".
- **Bekleyene:** Bölüm 4.5'teki 2. maddeyi uygular.
- **Gün seç:** Mevcut tarih seçiciyi açar (`DatePick`). Saat korunur.
- **Sil:** Bugünkü gibi çalışır.
- Firma kartlarında "Gelmedi" ve "İptal" seçenekleri yoktur, çünkü
  gidilemeyen ziyaret taşınır. Düz randevuların çubuğu değişmez.
- Seçim yöntemi bugünkünün aynısıdır: dokunmak ya da parmağı kaldırmadan
  kaydırıp bırakmak.
- Her işlemden sonra "Geri al" çıkar (`UndoBar`).
- **Kartı hafta şeridine sürükleme:** Basılı tutup çubuğu açtıktan sonra
  parmak çubuğa değil hafta şeridine doğru götürülürse çubuk kapanır,
  kart parmağı izler ve bırakılan güne taşınır (saati korunur). **Koşul:**
  Bu hareket çubuktan seçim yapmayı zorlaştırmamalıdır. Denemede ikisi
  birbirine karışıyorsa sürükleme kaldırılır ve taşıma "Gün seç" ile yapılır.

### 4.7 Saatsiz kayıt ve gün sayfası

- Bir kayıt saatsiz olabilir. Saatsiz kaydın başlangıcı da süresi de yoktur.
- Gün sayfasının en üstünde bir **"Saatsiz"** satırı bulunur. O günün
  saatsiz kayıtları bu satırda kart olarak dizilir. Boş alana dokunmak
  saatsiz bir kayıt girişi açar.
- Bu satır yalnızca en az bir firma varsa ya da o gün saatsiz bir kayıt
  varsa görünür. Firması olmayan bir kullanıcının sayfası değişmez.
- Kayıt formunda saat seçiminin yanında bir "Saatsiz" seçeneği bulunur.
  Saatsiz bir kayda saat verilebilir, saatli bir kayıt saatsiz yapılabilir.
- Saatsiz kayıtlar çakışma uyarısına girmez, hafta şeridinin sayısına girer.
- Aramada saatsiz kayıt saat yerine "saatsiz" diye görünür.

### 4.8 Ayarlar

- **Çalışılmayan günler:** Haftanın günlerinden seçilir, varsayılan Pazar.
  Hazırlık ve "Yarına" bu ayarı kullanır. Gün sayfası bu günlerde de
  açılır ve kayıt girilebilir.
- **Firmalar:** Firmalar ekranına ve hazırlığa buradan girilir.

### 4.9 Yedek

- Yedek dosyası 2. sürüme geçer. Firmalar, yeni kayıt alanları ve yeni
  ayar dosyaya eklenir.
- 1. sürüm yedekler okunmaya devam eder. Bu durumda firma listesi boş
  gelir, kayıtlar saatli ve firmasız kalır.

## 5. Kısıtlar

- Önceki belgenin 4.3'ündeki başarısızlık koşulları aynen geçerlidir.
  Özellikle internetsiz her şey çalışmalı, veri kullanıcı fark etmeden
  kaybolmamalı ve bir sektör için eklenen özellik diğerlerinin ekranını
  kalabalıklaştırmamalı.
- Mevcut kullanıcının verisi güncellemede kaybolmamalı: veritabanı geçişi
  eski kayıtları olduğu gibi korur.
- Firma adları ve diğer müşteri bilgileri cihazdan hiçbir yere gönderilmez.
  Yalnızca kullanıcı paylaşım menüsünden yedeği kendisi gönderebilir.
- Uygulama Expo 58, expo-router, reanimated 4 ve gesture-handler 3 ile
  yazılmıştır ve bunlarla devam eder.
- Fatura uygulaması Expo 56'dadır ve reanimated kullanmaz. Taşınacak
  parça bu yüzden ekranlar değil, bölüm 6'daki saf kurallardır.

## 6. Yaklaşımlar

| | Yol | Artısı | Eksisi |
|---|---|---|---|
| A | Randevu kaydını genişletip her şeyi mevcut koda yazmak | En az iş. Arama, yedek ve geri al kendiliğinden çalışır | Ziyaret kuralları defterin her yerine dağılır. Fatura uygulamasına taşımak için ayıklamak gerekir |
| B | Firmalar, ziyaretler ve bekleyenler için tamamen ayrı kayıt ve klasör | Sınır çok temiz | Gün sayfasında iki tür kart olur. Arama, yedek, geri al ve sürükleme her şeyi iki kez ele alır. En çok iş ve hata riski |
| **C** | **Kayıt ortak, kurallar ayrı** | Taşınmaya değer olan kurallar tek yerde, saf ve testli. Ekran tek tür kartla çalışır | Saatsiz kayıt yüzünden gün sayfası, çakışma kontrolü ve form güncellenmeli |

**Seçilen: C [K].** Ekranlar fatura uygulamasına zaten olduğu gibi
taşınamaz. Taşınmaya değer olan hazırlık, bekleyenler ve dosya okuma
kurallarıdır.

Yapı:

- **Kayıt:** Randevu kaydına üç alan eklenir: firma bağlantısı (boş
  olabilir), taslak işareti, ve boş bırakılabilen başlangıç ile süre
  (ikisi birlikte boş ya da birlikte dolu).
- **Firma:** Ayrı bir tablo.
- **Kurallar:** Ayrı bir klasörde (örneğin `src/visits/`) durur. Bu klasör
  React'e, veritabanına ve Expo'ya bağımlı olmaz; düz veri alır, düz veri
  döndürür. Testleri yanındadır. İçinde şunlar bulunur:
  - son gidiş hesabı,
  - hazırlık hesabı: "şu firmalar, şu kayıtlar, şu ayarlar → oluşacak
    taslaklar",
  - en yakın iş günü ve ayın aynı günü,
  - bekleyenler listesi ve sıralaması,
  - "Yarına" hedef günü,
  - dosya satırlarını firma kayıtlarına çevirme ve mevcut firmalarla
    birleştirme (önizleme sayıları dahil).
- **Dosya okuma kenarı:** CSV, JSON ve xlsx'i satır listesine çeviren kısım
  bu klasörün kenarında durur. Böylece kütüphane değişse kurallar değişmez.

## 7. Yapımcıya bırakılanlar

- Panelin, sekmenin, soluk kartın ve sürüklenen kartın görünüşü. Mevcut
  renk sistemi (`theme.ts`) kullanılır.
- Veritabanı geçişinin yapılışı. SQLite NOT NULL kısıtını değiştiremediği
  için tabloyu yeniden kurmak gerekebilir. Şart: eski veri olduğu gibi kalır.
- xlsx okuma kütüphanesinin seçimi. Lisansı ticari satışa uygun olmalı ve
  Expo'da yerel modül gerektirmemelidir.
- Sürükleme ve çubuk hareketlerinin ayrıntısı (eşikler, titreşim) ve bölüm
  4.6'daki sürüklemenin kalıp kalmayacağı.
- Hafta şeridinde taslak noktalarının ve "Saatsiz" satırının yerleşimi.
- Hazırlık ve "Ayı onayla" düğmelerinin başlıktaki tam yeri.
- Arayüz metinlerinin tam ifadesi (`src/strings/tr.ts`).

## 8. Claude'un konuşmadan sonra verdiği kararlar (kontrol için)

- **Dosyadan alma boş alanları doldurur, dolu alanın üstüne yazmaz.**
  Konuşmada "bilgileri güncellenecek" denmişti. Bu karar ondan daha temkinli.
- **Hiç gidilmemiş ve son gidiş ipucu olmayan firma ne taslak alır ne de
  kendiliğinden bekleyenlere düşer.** İlk ay için ya dosyada son gidiş
  sütunu olmalı, ya da müşteri ilk ayı elle planlamalı.
- **"Bekleyene" kaydı siler, firmayı işaretler.** Kaydın tarihi boşaltılmaz.
  Bu sayede tarih alanı hiç boş kalmaz.
- **Taslak, dokunulunca taslak olmaktan çıkar.** "Ayı onayla" geri kalanların
  hepsini tek seferde onaylar.
- **"Yarına" çalışılmayan günü atlar** (Cumartesi'den Pazartesi'ye).
- **Kartı hafta şeridine sürükleme, çubuk seçimini bozarsa kaldırılır.**
