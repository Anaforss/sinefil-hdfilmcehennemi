# HDFilmCehennemi · Sinefil Plugin

Sinefil'in cihaz üzerinde çalışan JavaScript plugin altyapısı için bağımsız HDFilmCehennemi sağlayıcısı. Kaynak arama istekleri kullanıcının kendi internet bağlantısından gider.

## Kurulum

Sinefil > Ayarlar > İçerik kaynakları > Plugin depoları bölümünden şu manifesti ekleyin:

`https://raw.githubusercontent.com/Anaforss/sinefil-hdfilmcehennemi/main/manifest.json`

Sayısal TMDB kimlikleri için Sinefil'e tanımlanmış TMDB API anahtarı gerekir. IMDb kimliği doğrudan desteklenir.

## Durum

Film ve dizi eşleştirme, HLS ve altyazı aktarımı temsili verilerle test edildi. Sinefil QuickJS çalışma zamanındaki uyumluluk testi başarılı. Sürüm 1.0.1, Sinefil’in Windows yerel tarayıcı desteğiyle çalışır. Canlı denemede hem film hem dizi için birer HLS manifesti HTTP 200 döndü; Türkçe ve özgün ses parçaları ile altyazılar bulundu. Sinefil oynatıcısında uçtan uca oynatma ayrıca doğrulanmalıdır.

Sürüm 1.0.2, IMDb arama kartlarındaki birleşik Türkçe ve orijinal başlıkları TMDB kimliğiyle eşleştirir.

Sürüm 1.0.3, çok parçalı adları, Latin alfabesi dışındaki orijinal adları ve gecikmeli yüklenen oynatıcı iframe adreslerini destekler. Katalog başlıkları ve yanlış eşleşme senaryoları için genişletilmiş regresyon testleri içerir.

## Test

`node --test tests/hdfilmcehennemi.test.js`

## Kaynak ve lisans

[Batuhan4/hdfilmcehennemi-stremio](https://github.com/Batuhan4/hdfilmcehennemi-stremio) commit `c8cb041dba63b472c86e2f842bd0a68d06ac9d79` üzerinden Sinefil'e uyarlandı. MIT lisansı, enXov (2024). Ayrıntılar [LICENSE](LICENSE) dosyasındadır.
