# 🤖 ALPER — Türkçe sesli kişisel asistan

ALPER; tarayıcıda çalışan, Türkçe konuşan ve dinleyen bir kişisel asistandır. Beyni Google Gemini'dir; anahtar yoksa **DEMO modunda** hazır cevaplar ve anahtarsız gerçek verilerle çalışır. Gündem brifingi, hava, döviz, saat, kamera ile "ne görüyorsun", el hareketleriyle kontrol ve basit bir güvenlik paneli içerir.

Uyandırma / hitap kelimesi: **"Alper"**.

> Halil Özat'ın Jarvis videosundan ilham alındı; kod sıfırdan yazıldı.

---

## Ne yapar?

| Özellik | Nasıl çalışır | Anahtar gerekir mi? |
|---|---|---|
| **Sohbet** | Gemini (REST `generateContent` + function calling) | Evet (yoksa DEMO) |
| **Bas-konuş** | Boşluk tuşunu basılı tut ya da mikrofon düğmesine bas; Web Speech API, `tr-TR` | Hayır |
| **Uyanık mod** | Sürekli dinler, yalnızca "Alper …" ile başlayan cümlelere cevap verir | Hayır |
| **Sesli yanıt** | Tarayıcının `speechSynthesis` Türkçe sesi | Hayır |
| **Gündem brifingi** | TRT Haber, Anadolu Ajansı, BBC Türkçe, DW Türkçe, Hürriyet RSS başlıkları; kaynak adlarıyla, uydurma yok | Hayır (özetleme Gemini ile) |
| **Hava** | Open-Meteo (anlık + 3 gün) | Hayır |
| **Döviz** | TCMB gösterge kurları (`today.xml`) | Hayır |
| **Saat / tarih** | Sunucu saat dilimi (varsayılan Europe/Istanbul) | Hayır |
| **Kamera: "ne görüyorsun?"** | Kameradan tek kare alınır, Gemini'ye görsel olarak gönderilir; **kaydedilmez** | Evet |
| **El kontrolü** | MediaPipe HandLandmarker tarayıcıda: işaret parmağı imleç, çimdik tıklama, iki elle "L" çerçeve = tarama efekti | Hayır |
| **Güvenlik paneli** | Yerel ağ bilgisi (IP, arayüzler) + bağlantı (URL) şüphe kontrolü, sesli rapor | Hayır |

### Ekranlar / paneller

1. **Konsol** — konuşma geçmişi (tarayıcıda `localStorage`), yazı kutusu, mikrofon, sesli yanıt ve uyanık mod anahtarları.
2. **Gündem** — kaynaklardan karışık son başlıklar, "brifing al".
3. **Hava** — varsayılan şehrin anlık durumu ve 3 günlük tahmin, "sesli oku".
4. **Döviz** — TCMB döviz satış kurları ve bülten tarihi.
5. **Saat** — canlı saat ve tarih.
6. **Kamera & El** — kamera önizlemesi, "ne görüyorsun?", el kontrolünü aç/kapat.
7. **Güvenlik** — yerel ağ, bağlantı kontrolü, "araçlarım" (kendi açık kaynak araçlarını bağlayacağın yer).
8. Sağ üstte **BEYİN** rozeti: `BEYİN: gemini-…` ya da `BEYİN: DEMO`.

### Konuşma örnekleri

- "Alper, gündemi özetle"
- "İstanbul'da hava nasıl?"
- "Dolar kaç?" / "Euro ne kadar?"
- "Saat kaç?"
- "Şu bağlantıyı kontrol et: http://ornek-giris.xyz/hesap"
- "Yerel IP adresim ne?"
- (Kamera açıkken) "Ne görüyorsun?"

---

## Gemini anahtarı alma (ücretsiz)

1. **https://aistudio.google.com** adresine Google hesabınla gir.
2. Sol menüden ya da sağ üstten **Get API key** → **Create API key**.
3. Anahtarı kopyala ve `server/.env` dosyasında `GEMINI_API_KEY=` satırına yapıştır.
4. `GEMINI_MODEL` varsayılanı `gemini-3.8-flash` (Aralık 2026 itibarıyla ücretsiz katmanda olan bir Flash model). Model adları değişebilir; güncel listeye bak: https://ai.google.dev/gemini-api/docs/models — Kota sorunu yaşarsan `gemini-3.5-flash-lite` deneyebilirsin.

> ⚠️ **Gizlilik uyarısı:** Gemini API'nin **ücretsiz katmanında** gönderdiğin metinler ve görseller Google tarafından ürün geliştirmede kullanılabilir (ayrıntı: https://ai.google.dev/gemini-api/terms). Hassas bilgi yazma.
>
> ⚠️ **Kamera uyarısı:** "Ne görüyorsun?" dediğinde kameradan alınan kare Google'a gönderilir. **Kameraya kimlik, banka kartı, sözleşme gibi kişisel belgeler gösterme.** ALPER görüntüyü diske kaydetmez, geçmişe de yazmaz.
>
> ℹ️ Chrome/Edge'de ses tanıma (Web Speech API) sesi tarayıcı üreticisinin sunucularında yazıya çevirir; internet gerekir.

---

## Kurulum

Gerekenler: **Node.js 20.19+** (önerilen 22 LTS — https://nodejs.org), **Chrome** ya da **Edge** (ses tanıma için). Windows, macOS ve Linux'ta çalışır.

```bash
git clone https://github.com/YasuoBey32/alper-asistan.git
cd alper-asistan
npm run setup      # bağımlılıklar + server/.env.example → server/.env
```

İstersen `server/.env` içine Gemini anahtarını yaz (yazmazsan DEMO modunda açılır).

### Çalıştırma

```bash
npm start          # arayüzü derler, her şeyi tek porttan sunar → http://localhost:3001
npm run dev        # geliştirme: sunucu (3001) + Vite (5173, canlı yenileme) → http://localhost:5173
npm run check      # çalışan sunucuya duman testi (sağlık, hava, döviz, gündem, sohbet…)
```

### `server/.env` ayarları

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `GEMINI_API_KEY` | (boş) | Boşsa DEMO modu |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Ücretsiz katmanda bir Flash model |
| `PORT` | `3001` | Sunucu portu |
| `HOST` | `127.0.0.1` | Sadece bu bilgisayar. Telefondan açmak için `0.0.0.0` + `ACCESS_TOKEN` |
| `ACCESS_TOKEN` | (boş) | Doluysa arayüz ilk açılışta parola sorar |
| `DEFAULT_CITY` | `Afyonkarahisar` | Hava için varsayılan şehir |
| `TIMEZONE` | `Europe/Istanbul` | Saat/tarih |
| `USER_NAME` | `Yusuf` | ALPER'in sana hitabı |

> Not: Tarayıcılar kamera ve mikrofonu yalnızca `localhost` ya da HTTPS üzerinde açar. Başka bir cihazdan `http://192.168.x.x:3001` ile açarsan ses/kamera çalışmayabilir.

---

## Kullanım

- **Konuşmak:** boşluk tuşunu basılı tut, konuş, bırak. Ya da mikrofon düğmesine bir kez bas (dinler), tekrar bas (gönderir). "Alper" ile başlamak zorunlu değil.
- **Uyanık mod:** konsoldaki "uyanık mod" kutusunu işaretle. "Alper, hava nasıl?" dersen cevap verir; sadece "Alper" dersen "Efendim?" der ve sonraki cümleni bekler.
- **Susturmak:** `Esc`.
- **Kamera:** Kamera & El panelinde "kamerayı aç" → "ne görüyorsun?" (ya da sesle "ne görüyorsun").
- **El kontrolü:** "el kontrolünü aç". El modeli (~8 MB) kurulumda bir kez indirilir; indirilemezse ilk kullanımda internetten yüklenir.
  - İşaret parmağı ucu ekrandaki imleçtir; bir kartın üstüne gelince kart vurgulanır.
  - Başparmak ile işaret parmağını birleştir (çimdik) → imlecin altındaki düğmeye, yoksa kartın ana düğmesine basılır.
  - İki elinle "L" yap (başparmak ve işaret açık, diğer parmaklar kapalı), aralarında bir çerçeve kur ve ~1 saniye tut → o alan "taranır", içindeki modüller sesli söylenir.
- **Bağlantı kontrolü:** Güvenlik panelindeki kutuya şüphelendiğin adresi yapıştır. Kontrol yalnızca adres metnine bakar (punycode/IDN, IP'li adres, şüpheli uzantı, çok alt alan, `@` hilesi, marka taklidi, kısaltıcı, yem kelimeler); **siteye bağlanmaz**. "Düşük" sonuç, sitenin güvenli olduğunun garantisi değildir.

### Mimari

```
alper-asistan/
├─ scripts/          setup · dev · smoke (Node betikleri, Windows/Mac uyumlu)
├─ server/           Express API
│  └─ src/
│     ├─ brain/      gemini.js (REST + araç döngüsü) · demo.js (anahtarsız niyet eşleme) · persona.js
│     ├─ tools/      news (RSS) · weather (Open-Meteo) · fx (TCMB) · clock · index (araç kayıt defteri)
│     └─ security/   netinfo · urlcheck · integrations (kendi araçların)
└─ web/              Vite + vanilla JS arayüz
   └─ src/modules/   api · voice · camera · hands · store
```

API anahtarı yalnızca `server/.env` içinde durur ve tarayıcıya hiçbir zaman gönderilmez; tüm Gemini çağrıları sunucudan yapılır. `.env` dosyası `.gitignore` içindedir.

API uçları: `GET /api/health`, `POST /api/chat`, `GET /api/tools/{time,weather,fx,news}`, `GET /api/security/netinfo`, `POST /api/security/url-check`, `GET /api/security/integrations`.

### Kendi güvenlik aracını bağlamak

`server/src/security/integrations.js` dosyasına `{ id, name, description, status, run }` biçiminde bir kayıt ekle. Kural: yalnızca savunma/izleme amaçlı, kendi cihazların ve izin verilen sistemler için. ALPER'de saldırı ya da başkasının ağını tarama özelliği yoktur ve eklenmeyecektir.

---

## Yol haritası

- [ ] **Yüzle kilit** — arayüzü yalnızca kayıtlı yüzle açma (cihaz üstünde).
- [ ] **Sahte yüz tespiti (LivenessGuard)** — fotoğraf/ekran ile kandırma girişimlerini yakalama.
- [ ] **AlperRadar entegrasyonu** — kendi yerel ağındaki cihazları izleme, Güvenlik paneline bağlama.
- [ ] Hatırlatıcılar ve takvim.
- [ ] Gemini Live ile kesintisiz sesli konuşma.

## Bilinen sınırlar

- Ses tanıma Firefox ve Safari'nin bazı sürümlerinde yok; Chrome ya da Edge kullan.
- Türkçe okuma sesi işletim sistemine bağlıdır (Windows'ta "Microsoft Tolga/Yelda", macOS'ta "Yelda"). Türkçe ses yüklü değilse tarayıcı varsayılan sesi kullanır.
- DEMO modunda serbest sohbet ve kamera yorumu yoktur; gündem, hava, döviz, saat, yerel ağ ve bağlantı kontrolü gerçek verilerle çalışır.
- TCMB kurları iş günlerinde yaklaşık 15:30'da yayımlanır; hafta sonu son bülten görünür.

## Lisans

MIT — bkz. [LICENSE](LICENSE).

---

Geliştiren: **Yusuf Alper** — [yusufalper.com.tr](https://yusufalper.com.tr)
