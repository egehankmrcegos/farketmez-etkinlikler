# Etkinlik akışı

Herkese açık belediye kaynaklarını okuyup uygulamanın kullandığı `events.json` dosyasını üretir. Günde dört kez çalışacak şekilde ayarlıdır. API anahtarı, üyelik veya başvuru gerekmez.

| Dosya | Kaynak |
|---|---|
| `canakkale.mjs` | Çanakkale Belediyesi aylık kültür sanat programı. Yeni ayın sayfası site haritasından bulunur. |
| `izmir.mjs` | İzmir Büyükşehir Belediyesi açık verisi, Bergama ve Dikili. |

Denemek için: `node build-feed.mjs`

## Kurulum

1. Bu klasörün içeriğini herkese açık ayrı bir depoya koy. GitHub Pages ücretsiz planda bunu ister, uygulama deposu ise özeldir.
2. Depo ayarlarında **Pages → Source** değerini **GitHub Actions** yap.
3. **Settings → Secrets and variables → Actions → Variables** altında `FEED_URL` değişkenine yayımlanan `events.json` adresini yaz.
4. Aynı adresi uygulamadaki `src/config.mjs` dosyasına yaz.

GitHub, 60 gün hareketsiz kalan herkese açık depolarda zamanlanmış görevleri durdurur. Durduğunda Actions sekmesinden yeniden açılır. Uygulama üç günden eski listede kullanıcıyı uyarır.

## Kurallar

- Adı, tarihi, saati veya yeri okunamayan kayıt alınmaz. Kaynakta olmayan bilgi boş bırakılır.
- Süresi geçenler ve metninde "iptal" ya da "ertelendi" geçenler düşer.
- Bitiş saati bilinmeyen etkinlik başlayınca listeden çıkar. Süren sergiler için eski ayın sayfası yeniden okunur.
- Bir kaynak yanıt vermez veya sayfa düzeni değişirse görev hata verip durur, son tam liste yayında kalır.
- Sokak adresi yalnızca belediyenin mekân sayfalarında yazıyorsa eklenir.
