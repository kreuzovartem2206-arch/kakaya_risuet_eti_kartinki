# Карта смещений грунта — демо

Готовые результаты спутникового радарного мониторинга (InSAR, Sentinel-1) на карте:
снизу OpenStreetMap, на ней оптический снимок Sentinel-2, сверху точки расчёта.
Снимок и расчёт включаются и выключаются кнопками, карту можно приближать и двигать.
Если нажать на точку, покажутся скорость, класс движения и график смещения с 2017 года.

Объекты: карьеры Юбилейный и Удачный. Новых расчётов здесь нет: данные выгружены как есть
из проекта `alrosa-winter-insar`.

## Запуск

**Вариант 1 (основной). Как на сайте, с подложкой OpenStreetMap.** Запустите `run_demo.bat`
(Windows) или `run_demo.sh`: поднимется локальный веб-сервер и откроется http://localhost:8000.
Нужен установленный Python. Вручную то же самое: `python -m http.server 8000` в папке проекта.

**Вариант 2. Один файл, двойным щелчком.** `dist/ground_motion_demo.html`. Страница, открытая
из файла, не имеет адреса сайта, и серверы OpenStreetMap и CARTO её не обслуживают
(«403 Access blocked», «API key required»). Поэтому в этом режиме подложка — Esri World Street Map.

## Встраивание в сайт

Нужны Leaflet 1.9, два файла из `src/` и папка `data/`:

```html
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<link rel="stylesheet" href="/static/ground-motion-map.css">
<div id="ground-map" style="height:600px"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="/static/ground-motion-map.js"></script>
<script>
  GroundMotionMap.mount(document.getElementById('ground-map'), { index: '/static/data/index.json' });
</script>
```

Параметры `mount`:

| Параметр | Значение |
|---|---|
| `index` | адрес `data/index.json` со списком объектов |
| `objects` | вместо `index`: уже загруженные объекты `[{meta, points, imageUrl}]` |
| `basemap` | `'auto'` (по умолчанию: OpenStreetMap на сайте, Esri при открытии из файла), `'osm'` или `'esri'` |
| `range` | граница цветовой шкалы, мм/год (по умолчанию 8) |

`mount` возвращает `{ map, select(key) }`: `map` — объект Leaflet, `select('udachny')` переключает объект.
Все CSS-классы начинаются с `gm-`, чтобы не пересекаться со стилями сайта.

Для публичного сайта с большим трафиком лучше взять свой сервер тайлов или коммерческого поставщика:
у tile.openstreetmap.org есть ограничения на использование (https://operations.osmfoundation.org/policies/tiles/).

## Данные

```
data/index.json               список объектов
data/<объект>/meta.json       название, даты съёмок, классы, снимок Sentinel-2 и его границы
data/<объект>/points.json     точки: [широта, долгота, скорость мм/год, погрешность, класс, когерентность, [смещения по датам, мм]]
data/<объект>/sentinel2.webp  снимок Sentinel-2 в проекции веб-карты (EPSG:3857)
```

Скорость — вдоль луча спутника: отрицательная — от спутника (оседание), положительная — к спутнику.
Классы: 1 — стабильно, 2 — сезонные колебания, 3 — устойчивое смещение, 4 — ускоряется.

## Пересборка

```bash
python tools/export_data.py --insar-repo ../alrosa-winter-insar   # выгрузить данные
python tools/build_standalone.py                                  # собрать dist/ground_motion_demo.html
```
