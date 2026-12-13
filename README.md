# Vito Store · Caja, stock y presupuestos

Sistema de **Vito Store** (Av. Cangallo 136, Corrientes Capital): caja con lector de código de barras que **funciona sin internet**, stock por talle y color, etiquetas, clientes con cuenta corriente, presupuestos por WhatsApp, compras, gastos y reportes. Lo hace Litoral Dev, a partir del sistema de Dayser (que a su vez viene de MegaCel+).

**Stack:** Next.js 16 (App Router, Server Actions), Postgres en Supabase y deploy en Vercel (región São Paulo). Usuario y contraseña propios; sesiones en cookie firmada.

## Puesta en marcha

1. **Supabase:** creá un proyecto (región São Paulo) y conectalo a Vercel con la integración de Supabase (deja `POSTGRES_URL`), o cargá `DATABASE_URL` en modo *Transaction pooler* (puerto 6543).
2. **Vercel:** importá el repo y cargá las variables:
   - `CLAVE_INSTALACION`: una clave para la instalación (al menos 8 caracteres).
   - `SESSION_SECRET` y `CLAVE_CIFRADO`: 32+ caracteres al azar cada una (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`).
   - `SHEET_ID`, `CLIENT_EMAIL` y `PRIVATE_KEY`: **las mismas que usa la web** (vitoo-store). Con eso, el sistema lee la planilla del catálogo (solo lectura).
3. **Instalar:** entrá a `https://<tu-dominio>/instalar`, poné la clave, tu usuario y contraseña. Crea las tablas, el local, la administradora y el logo.
4. **Traer el catálogo:** Configuración → **Traer productos de la web** → «Leer la planilla de la web» → «Traer a la caja». Después, **Imprimir las etiquetas**.
5. **Actualizaciones de la base:** cuando haya migraciones nuevas, entrá a `/instalar` como administración y tocá «Aplicar actualizaciones».

En la computadora (desarrollo): copiá `.env.example` a `.env.local`, `npm install`, `npm run dev` y abrí `/instalar`.

## Lo propio de Vito Store

### Catálogo desde la web
- La web lee su catálogo de una planilla de Google (columnas A–N: ID, nombre, categoría, precio, imagen, stock, talle, color, cantidad, precios por cantidad, descripción). El sistema lee esa misma planilla: `src/lib/hoja-google.ts` (cuenta de servicio, solo lectura, sin la librería de Google) y `src/lib/web-vito.ts` (lectura de filas).
- **Cada producto de la web es un artículo de la caja**, unido por el **ID de la columna A** (`articulos.web_id`). Cada talle × color de la fila es una variante con su **propio código de barras EAN-13** interno (rango 20…), que sale en la etiqueta.
- Talles: entiende «S, M, L», «S al XL», «85 / 90 / 95» y «Único». Colores separados por coma o barra.
- Volver a traer la web **no duplica**: actualiza nombre, categoría y precio de todas las variantes y suma los talles o colores nuevos. **El stock de la caja nunca se pisa**: solo se carga en variantes nuevas, y solo si el producto tiene un único talle y color (la columna I no dice cuántas hay de cada talle). El resto queda en 0 para contarlo con el lector en Ajustes de stock.
- Si las variables de Google no están, se puede subir la planilla descargada (.xlsx o .csv).
- Etiquetas: `/etiquetas?web=1` carga todo lo traído de la web, una etiqueta por unidad (mínimo una).

### Caja sin conexión
- El catálogo completo se guarda en el navegador (IndexedDB) y se actualiza cada 5 minutos. La búsqueda y el escaneo son locales: instantáneos, con o sin internet.
- Un service worker (`public/sw.js`) guarda la pantalla `/vender` y los archivos de la app, así la caja abre aunque no haya internet.
- Sin conexión, la venta se guarda en la computadora con un número `SC-AAMMDD-NNN`, se imprime un ticket «no válido como factura» y se sube sola cuando vuelve internet (cada venta lleva un `id_local`, no se duplica).
- Conviene **instalar la app** en la PC de la caja (Chrome/Edge → Instalar). Abre directo en Vender.

### Lo que no se usa
- **Factura electrónica (ARCA):** el código sigue, pero está fuera del menú y desactivada. Se activa desde `/facturacion` si algún día hace falta.
- Presupuestos: solo el común (las columnas de lista escolar quedan en la base sin uso).

## Pruebas

```bash
TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/vito_test npm test
```

`tests/web.test.ts` cubre la lectura de la planilla (precios, talles, avisos) y la importación (códigos por variante, stock inicial, reimportar sin duplicar ni pisar stock, talles nuevos).
