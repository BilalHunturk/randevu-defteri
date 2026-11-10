# Randevu Defteri — Tasarım (ilk sürüm)

Tarih: 2026-11-10
Durum: onay bekliyor
"Randevu Defteri" çalışma adıdır (Claude'un kararı), kesin ad değil.

Bu belgede "kullanıcının kararı" diye işaretlenmeyen her seçim Claude'un
kararıdır ve itiraz edilebilir.

## 1. Amaç ve neden

Randevularını bugün kâğıt deftere yazan küçük işletmeler için, defterin
yerini alacak bir telefon uygulaması.

Rakip diğer randevu uygulamaları değil, defterin kendisi. Defter hızlıdır,
öğrenmesi gerekmez, internetsiz çalışır. Uygulama bu üçünden birinde
defterden kötüyse kimse geçmez. Bu yüzden her tasarım kararında ölçü
şudur: **bir randevuyu girmek, kalemle yazmaktan uzun sürmemeli.**

Kullanıcının kararları:

- Arayüz aşırı basit olacak.
- Tek bir sektöre özel olmayacak; berber, ilaçlama firması, danışman,
  küçük klinik aynı uygulamayı kullanabilmeli.
- Hedef çok küçük işletmeler; genelde tek kullanıcı.
- Önce tanıdık belirli işletmeler için yapılıyor. İyi bir seviyeye gelirse
  satılan bir ürüne çevrilebilir.
- İlk sürüm sunucusuz, sadece telefonda çalışır. Sunucu gerektiren her şey
  (müşterinin linkten randevu alması, birden fazla cihaz, bulut yedeği)
  ileride ücretli sürüme ayrılır.
- Teknoloji seçimi Claude'a bırakıldı; React Native kullanıcının önerisi.

## 2. İlk kullanıcılar

- **Kesin:** bir ilaçlama firması. Müşterinin adresine gidilir, işin süresi
  değişkendir, adres ve telefon önemlidir.
- **Test için:** kullanıcının tanıdığı birkaç berber. Müşteri dükkâna
  gelir, işler kısa ve benzer sürelidir, çoğu müşteri tanıdıktır.

İkisi de aynı uygulamayı, aynı ekranlarla kullanır. Sektöre özel ekran,
etiket ya da şablon yoktur; fark sadece hangi isteğe bağlı alanların
doldurulduğundadır.

## 3. Başarı ölçüsü

- İlaçlamacı uygulamayı iki hafta boyunca defterin yerine kullanır ve
  deftere geri dönmez.
- Tipik bir randevu ("16:30 İlhan abi") şu adımlarla girilir: boş saate
  dokun, yaz, kaydet. Araya başka ekran, zorunlu alan ya da seçim girmez.
- Uygulama ilk açılışta hiçbir kurulum, hesap ya da tanıtım ekranı
  göstermeden doğrudan bugünün sayfasını açar.

## 4. Kapsam

### 4.1 İlk sürümde var

**Gün sayfası (ana ekran).** Defter sayfası gibi: yukarıdan aşağı saat
dilimleri, her dilimde o saatteki randevu ya da boşluk. Uygulama her
açılışta bugünü gösterir. Sağa-sola kaydırarak önceki/sonraki güne
geçilir. "Bugün"e tek dokunuşla dönülür.

**Hafta şeridi.** Gün sayfasının üstünde haftanın yedi günü. Her günün
ne kadar dolu olduğu şeritte görünür (örn. randevu sayısı). Bir güne
dokununca o günün sayfası açılır. Şerit kaydırılarak başka haftalara
geçilir; uzak bir tarihe atlamak için takvimden tarih seçilebilir.

**Randevu girme.** Boş bir saat dilimine dokununca o saat hazır dolu
gelir, klavye açılır, kullanıcı tek satır serbest yazı yazar ("Niyazi saç
sakal") ve kaydeder. Zorunlu olan sadece saat ve bu yazıdır. Yazı alanlara
bölünmez; ad, hizmet ve not aynı satırdadır.

Ekranda ayrıca her zaman görünen bir "ekle" düğmesi vardır. Dokunulacak
boş dilim olmadığında (dolu bir saate ikinci randevu, çalışma saatleri
dışı, başka bir gün) randevu buradan, saat seçilerek girilir.

Gün sayfası çalışma saatlerini gösterir; o gün çalışma saatleri dışında
randevu varsa sayfa onu da kapsayacak şekilde uzar. Geçmiş günler de
açılabilir ve düzenlenebilir.

**Saat ve süre, randevuya özel (kullanıcının kararı).** Her randevunun
başlangıç saati ve süresi giriş sırasında o randevu için ayarlanabilir.
Bu ayar çok pratik olmalı, vakit almamalı ve kullanıcıyı yormamalıdır.
Nasıl yapılacağı Claude'un kararıdır:

- Giriş satırının hemen altında hazır süre düğmeleri durur: 15 dk, 30 dk,
  45 dk, 1 sa, 1,5 sa, 2 sa. Varsayılan süre (ayarlardaki dilim uzunluğu)
  seçili gelir. Farklı bir süre tek dokunuştur; varsayılan uygunsa hiçbir
  şeye dokunulmaz. Listede olmayan süre için "diğer" seçeneği vardır.
- Başlangıç saati, dokunulan dilimden hazır gelir. Değiştirmek için saate
  dokunulur ve 5 dakikalık adımlarla ayarlanır.
- Önceki girişlerden bir öneri seçilirse o satırın son kullanılan süresi
  de gelir ("Selin Hanım boya" seçilince 2 saat kendiliğinden gelir).
- Ayar yapmak ayrı bir ekrana geçmeyi ya da klavyeyi kapatmayı
  gerektirmez. Hiç ayar yapmayan kullanıcı için giriş hâlâ "dokun, yaz,
  kaydet"tir.

**İsteğe bağlı alanlar.** Giriş sırasında ya da sonradan, istenirse
açılır; hiçbiri zorunlu değildir, boşken yer kaplamaz:

- Telefon
- Adres
- Ücret (sadece bir sayı; raporlama yok)

**Hızlı eylemler.** Telefon varsa tek dokunuşla arama ve WhatsApp'ta
sohbeti açma. Adres varsa tek dokunuşla harita uygulamasında açma.

**Önceki girişlerden öneri.** Yazarken, daha önce girilmiş benzer
satırlar önerilir. Öneri seçilirse o satırın telefonu, adresi ve süresi
de gelir. Ayrı bir "müşteriler" ekranı ya da müşteri kaydı yoktur; müşteri
geçmişi bu öneri ve aramadan ibarettir.

**Durum.** Her randevu tek dokunuşla şu durumlardan birine alınır:
tamamlandı, gelmedi, iptal. İptal edilen randevu silinmez, üstü çizili
kalır (defterdeki gibi). Ayrıca kalıcı silme de vardır. Durum her zaman
geri alınabilir. İptal edilen randevu o saati doldurmuş sayılmaz: çakışma
uyarısına ve hafta şeridindeki doluluğa girmez.

**Düzenleme ve taşıma.** Randevuya dokununca ayrıntısı açılır; yazı,
saat, tarih ve isteğe bağlı alanlar değiştirilebilir. Başka güne/saate
taşımak tarih ve saati değiştirerek yapılır.

**Çakışma.** Aynı saate ikinci bir randevu girilirse uygulama uyarır ama
engellemez. Defter de engellemez; karar kullanıcınındır.

**Arama.** Tüm randevularda yazıya, telefona ve adrese göre arama.

**Ayarlar.** Çalışma saatleri (varsayılan 09:00–19:00), saat dilimi
uzunluğu (15/30/60 dk, varsayılan 30) ve yedekleme. Çalışma saatleri
dışına da randevu girilebilir. Buradaki değerler sadece varsayılandır;
her randevunun saati ve süresi girişte ayrıca ayarlanabilir (yukarıda).

**Yedekleme.** Tüm veriyi tek bir dosyaya dışa aktarma (telefonun
paylaşım menüsüyle gönderilebilir) ve o dosyadan geri yükleme. Sunucu
olmadığı için telefon kaybolur ya da bozulursa verinin tek güvencesi
budur; ayarlarda görünür bir yerde durur.

**Dil.** Arayüz Türkçe. Metinler ileride çevrilebilecek şekilde tek
yerde tutulur.

### 4.2 İlk sürümde yok (bilinçli olarak)

- Hesap, giriş, şifre, sunucu, eşitleme
- Müşterinin linkten kendi randevusunu alması
- Birden fazla cihaz, birden fazla kullanıcı, personel, şube, yetki
- Otomatik hatırlatma (SMS, WhatsApp, bildirim)
- Tekrarlayan randevular ("her ay ilaçlama")
- Randevu olmayan notlar ("Pazartesi kapalıyız")
- Ödeme alma, gelir raporu, istatistik
- Sektöre özel şablon ya da etiket
- Tablet ve web arayüzü
- Sürükleyip bırakarak taşıma

### 4.3 Bunlar olursa uygulama çalışsa bile başarısızdır

- Randevu girmek kalemle yazmaktan yavaşsa.
- Saat ve yazı dışında herhangi bir alan zorunluysa.
- İlk randevudan önce kurulum, hesap açma ya da tanıtım adımı varsa.
- İnternet yokken herhangi bir şey çalışmıyorsa.
- Veri kullanıcı fark etmeden kayboluyorsa.
- Bir sektöre uydurmak için eklenen şey diğerlerinin ekranını
  kalabalıklaştırıyorsa.

## 5. Nasıl yapılacak

- **Uygulama:** React Native + Expo, TypeScript. Tek kod tabanıyla iOS ve
  Android.
- **Veri:** telefonda, yerel bir veritabanında (SQLite). İnternet hiçbir
  işlem için gerekmez.
- **Sunucuya hazırlık:** veri baştan ileride sunucuya taşınabilecek
  biçimde tutulur: her kaydın cihazdan bağımsız benzersiz kimliği,
  oluşturulma ve değiştirilme zamanı olur; silinen kayıt hemen yok
  edilmez, silindi diye işaretlenir. İlk sürümde bunların kullanıcıya
  görünen bir etkisi yoktur.
- **Saat:** randevular telefonun yerel saatine göredir. Saklama biçimi
  yapımcıya bırakılmıştır; tek şart, veri sunucuya taşındığında ya da
  yedekten geri yüklendiğinde saatlerin kaymamasıdır.
- **Test:** tarih, saat dilimi, süre ve çakışma hesapları otomatik testle
  doğrulanır.

## 6. Yapımcıya bırakılanlar

- Ekranların görsel tasarımı: renk, yazı tipi, boşluklar, simgeler.
  Tek kısıt bölüm 3 ve 4.3'tür. Açık/koyu tema telefonun ayarını izler.
- Aynı saatte iki randevu olduğunda gün sayfasında nasıl gösterileceği.
- Uzun süren bir randevunun gün sayfasında nasıl yer kaplayacağı.
- Öneri eşleştirmesinin kuralı (baştan mı, içinden mi eşleşir; kaç öneri).
- Yedek dosyasının biçimi ve geri yüklemenin mevcut veriyle nasıl
  birleşeceği (üstüne yazmadan önce kullanıcıya sorulmalıdır).
- Kütüphane seçimleri ve klasör yapısı.

## 7. Sonraki adım (bu belgenin kapsamı dışında, yön göstermek için)

Ücretli sürüm, sunucu gerektiren özellikleri ekler: hesap, bulut yedeği,
birden fazla cihaz ve müşterinin paylaşılan bir linkten, üye olmadan boş
saat seçip randevu alması. Bu aşama için üzerinde anlaşılan kurallar:

- Linkten gelen randevu anında kesinleşir, onay beklemez.
- İşletme internetsizken girdiği randevu "eşitlenmedi" diye işaretlenir.
- İnternet gelince çakışma çıkarsa uygulama iki randevuyu yan yana
  gösterir; hangisinin kaydırılacağına işletme karar verir. Uygulama
  kendi başına randevu silmez.
- Her işletmenin verisi ayrı hesapta tutulur.

## 8. Açık konu

İlaçlamacının telefonu Android mi iPhone mu, bilinmiyor. Geliştirme
sırasında ikisi de Expo Go ile denenebilir, yani yapıma engel değil.
Uygulamayı ona kalıcı olarak kurarken fark eder: Android'e kurulum
dosyası doğrudan gönderilebilir; iPhone için ücretli Apple geliştirici
hesabı gerekir.
