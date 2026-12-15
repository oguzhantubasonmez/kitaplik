# Kitaplık Evim – 3D kişisel kütüphane ve okuma evi

Tarayıcıda çalışan (PWA) 3 boyutlu kütüphane: odalar, raflar, kitaplar, okuma görünümü (sayfa çevirme, not, yer imi), ambiyans (şömine, kar/yağmur, ses).
Veriler **yalnızca bu cihazın tarayıcısında** (IndexedDB) tutulur; sunucu/veritabanı yoktur. Yedek: Ayarlar → Yedekle / Geri yükle.

## Windows'ta çalıştırma (en kolay yol: hazır PWA paketi)
1. `kitaplik-evim-pwa.zip` dosyasını bir klasöre çıkarın (örn. `C:\kitaplik-evim`).
2. Bir yerel sunucu ile açın (dosyaya çift tıklamak çalışmaz; PWA/ses/model yüklemesi için http gerekir). Node.js kuruluysa:
   ```
   cd C:\kitaplik-evim
   npx serve -s . -l 4173
   ```
   Tarayıcıda **http://localhost:4173** adresini açın.
3. Chrome/Edge adres çubuğunun sağındaki **"Yükle / Uygulamayı yükle"** simgesine tıklayın (veya ⋮ → *Kaydet ve paylaş → Sayfayı uygulama olarak yükle*). Uygulama kendi penceresinde, çevrimdışı da çalışır
   (ilk açılışta modeller bir kez indirilir ve önbelleğe alınır). `localhost` ve https adreslerinde yüklenebilir; düz http ile başka bir bilgisayardan erişimde yüklenemez.

## Kaynaktan çalıştırma
Node.js 20+ gerekir.
```
npm install
npm run dev          # geliştirme: http://localhost:5173
npm run build        # üretim derlemesi -> dist/
npm run preview      # derlemeyi http://localhost:4173 adresinde sun
npm run e2e          # (isteğe bağlı) uçtan uca test; Chrome gerekir
```

## Kontroller
Fare: bakış (tıklayıp sürükle) · W/A/S/D: yürü · E: kapı/etkileşim · G: kitabı al/bırak · Kitaba tıkla: aç/oku · Ambiyans panelinden kar, yağmur, saat, ışık ve **ayrı ses seviyeleri**.
Ses, "Kütüphaneye gir" tıklamasından sonra yumuşak açılır.

## Android (APK)
`android/` klasörü Capacitor ile hazırlanmıştır (`npm run build && npx cap sync android`, ardından Android Studio ile veya `gradlew assembleDebug`). Hazır debug APK varsa `kitaplik-evim-debug.apk` dosyasıdır; telefona kurmak için "bilinmeyen kaynaklardan yükleme" izni gerekir.

## Varlıklar ve lisanslar
3D modeller, dokular ve HDRI: Poly Haven (CC0). Ses kayıtları: Wikimedia Commons (CC0/kamu malı). Ayrıntı: `ASSETS.md`, `public/assets/ASSETS.json`, `public/assets/audio/ATTRIBUTION.md`.
