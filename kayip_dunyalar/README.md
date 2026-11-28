# HELL RUN — Kayıp Dünyalar FPS prototipi

ULTRAKILL'den esinlenen, ancak özgün görsel dünya ve kod kullanan hızlı retro FPS arena prototipi.

## Windows
Node.js 18+ gerekir.
1. ZIP'i çıkarın.
2. Klasör içinde CMD açın.
3. `npm install`
4. `npm start`
5. `http://localhost:3000`

## LAN
Sunucu bilgisayarının IPv4 adresini öğrenin (`ipconfig`). Diğer bilgisayarlar `http://SUNUCU-IP:3000` adresini açar. Windows Güvenlik Duvarı'nda TCP 3000'e Özel ağ profili için izin verin.

## Kontroller
- WASD: hareket
- Fare: bakış
- Sol tık: revolver ateşi
- Space: zıplama
- Shift: dash
- Ctrl: hızlı koşu
- ESC: fare kilidini bırak

## Co-op
Aynı oda koduyla en fazla 4 oyuncu katılabilir. Oyuncu hareketleri ve düşmanların canı oda içinde senkronize edilir. Bu prototipte düşmanlar arena içinde sabit konumlu hedeflerdir; düşman yapay zekâsı, oyuncu hasarı, kan efektleri, silah çeşitleri ve gelişmiş fizik sonraki geliştirme aşamalarıdır.


## v2.1 ateş düzeltmesi
- Raycast isabetleri artık düşman kök nesnesinin kimliğini doğru bulur.
- İsabet halinde düşmanın canı azalır; 0 cana inince düşman yok olur.
- Isabet edilmeyen atışlarda MISS bildirimi gösterilir.
