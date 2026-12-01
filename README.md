# Yakıt Planlama

Filo araçları için KM bazlı yakıt tüketimi hesaplayan ve **Yakıt Onay Grubu** ile **Enlog Şoför Grubu** mesajlarını tek tıkla kopyalanabilir şekilde oluşturan sade, mobil uyumlu web uygulaması.

## Özellikler

- **Otomatik Hesaplama:** `KM × %` formülü ile kesin litre (`LT`) ve yuvarlanmış yakıt miktarını anında hesaplar.
- **Standart Çıktılar:**
  - `TANIMLANACAK YAKITLAR-1`: `35BKY107 - 100KM - 22LT`
  - `TANIMLANACAK YAKITLAR-2`: `35BKY107 - 100KM - 22LT Yakıt tanımlanmasını rica ederim`
  - **Yakıt Onay Grubu**: Tüm aktif sevkiyatları alt alta listeler ve sonuna `Yakıt tanımlanmasını rica ederim` ekler.
  - **Enlog Şoför Grubu**: Her araç için tam talep satırını üretir.
- **Filo Yönetimi:** Araç ekleme, oran (`%`) ve not düzenleme, JSON dışa/içe aktarma ve tarayıcı içi (`localStorage`) kalıcı kayıt.
- **Mobil & Gece Modu:** Tek elle kullanım için alt sekme çubuğu, sayısal klavye desteği ve göz yormayan sade arayüz.

## GitHub Pages Üzerinde Yayınlama

Bu proje tamamen istemci taraflı (statik) çalışacak şekilde yapılandırılmıştır (`vite.config.ts` içinde `base: './'`).

1. Projeyi kendi GitHub deponuza (`main` dalına) yükleyin.
2. GitHub deponuzda **Settings → Pages** bölümüne gidin.
3. **Source** olarak **GitHub Actions** seçeneğini işaretleyin.
4. `.github/workflows/deploy.yml` iş akışı otomatik çalışarak uygulamanızı yayınlayacaktır.

## Yerel Geliştirme

```bash
npm install
npm run dev
```

Üretim derlemesi için:

```bash
npm run build
```
