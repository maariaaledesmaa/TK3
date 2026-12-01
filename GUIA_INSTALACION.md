# TK3 – KO Cozy · Guía de instalación, arranque y prueba

Torneos de eliminación directa con minijuegos cozy.
**Angular (frontend) → HTTP/JSON → API Python (FastAPI) → base de datos (Supabase / PostgreSQL).**

---

## 0. Requisitos previos

| Herramienta | Versión | Comprobar con |
|---|---|---|
| Python | 3.11 o superior | `python --version` |
| Node.js | 22 o superior (LTS) | `node -v` |
| npm | incluido con Node | `npm -v` |

Estructura del proyecto:

```
tk3-ko-cozy/
├── backend/    API Python (FastAPI + SQLAlchemy) · reglas del torneo
│   ├── app/    models, schemas, routers (endpoints), services (reglas y estadísticas)
│   └── tests/  24 pruebas automáticas
├── frontend/   Angular 22 · pantallas, servicios, cuadro KO, minijuegos
├── database/   script SQL (schema_supabase.sql)
└── GUIA_INSTALACION.md
```

---

## 1. Base de datos

La API crea las tablas **sola** al arrancar. Solo necesitas una URL de conexión (`DATABASE_URL`).

### 1A. Supabase (PostgreSQL)

1. Crea un proyecto en https://supabase.com.
2. Ve a **Project Settings → Database → Connection string** y copia la cadena del *Session pooler*.
3. Cambia el prefijo `postgresql://` por `postgresql+psycopg://`. Resultado:
   `postgresql+psycopg://postgres.TUREF:TUPASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres`
4. (Opcional) Si prefieres crear las tablas a mano: pega `database/schema_supabase.sql` en **SQL Editor**.

### 1B. Para probar YA sin Supabase (SQLite)

Pon `DATABASE_URL=sqlite:///./tk3.db`. Sirve para ensayar sin internet; para la demo y el despliegue usa Supabase.

---

## 2. Arrancar el backend (API Python)

Desde la carpeta `backend/`:

**Windows (PowerShell)**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
**Linux / macOS**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edita `.env`: pon tu `DATABASE_URL` y una `SECRET_KEY` larga y aleatoria. Después:

```bash
uvicorn app.main:app --reload --port 8000
```

Comprueba que funciona:
- http://localhost:8000/api/health → debe devolver `{"status":"ok","database":"postgresql"}`
- http://localhost:8000/docs → documentación interactiva de todos los endpoints.

> Si `health` da error, revisa `DATABASE_URL` (usuario, contraseña, prefijo `postgresql+psycopg://`).

---

## 3. Arrancar el frontend (Angular)

En **otra terminal**, desde `frontend/`:

```bash
cd frontend
npm install
npm start
```

Abre http://localhost:4200. El archivo `proxy.conf.json` redirige `/api/...` a `http://localhost:8000`, así que **el backend debe estar arrancado**.

---

## 4. Pruebas automáticas del backend

```bash
cd backend
pytest -q
```
Resultado esperado: `24 passed`. Usan una base SQLite temporal (nunca tocan Supabase) y verifican:
participantes (crear/editar/activar/desactivar, sin borrado), solo activos en torneos, cuadros de 2 a 9 participantes con BYE, cuadro sin duplicados, validación de ganador, avance de rondas, campeón, bloqueo del torneo finalizado, estadísticas e historial.

Para validar el frontend: `cd frontend && npx ng build` (debe terminar sin errores).

---

## 5. Prueba manual del recorrido completo (checklist = guion del profesor)

Haz esto en el navegador; coincide con el contenido mínimo del vídeo.

| # | Qué hacer | Qué debe verse | Fase |
|---|---|---|---|
| 1 | **Registro** (`/registro`) con usuario, contraseña y un icono | Entras a Torneos; arriba ves tu avatar | Extra |
| 2 | **Participantes → Nuevo**: crea 5 (ej. Luna, Sol, Nube, Hada, Trébol) con distinto logo | Tarjetas con logo y chip «Activo» | 1 |
| 3 | **Editar** un nick/logo | Se actualiza al instante | 1 |
| 4 | **Desactivar** uno (ej. Trébol) | Sale en gris con chip «Inactivo»; filtro «Inactivos» lo lista | 1 |
| 5 | **Torneos → Nuevo torneo** | El selector solo ofrece activos; los inactivos aparecen aparte «en pausa» | 2 |
| 6 | Selecciona **5 participantes** (impar → habrá BYE) y crea | Estado «En preparación» | 2 |
| 7 | **Generar cuadro** | Estado «Cuadro generado»; primera ronda con etiquetas verdes **«Pase BYE»**; rondas futuras «Por determinar» | 2 |
| 8 | Intenta generar el cuadro otra vez / recarga la página | No se duplica nada | 2 |
| 9 | En un combate pulsa **Resolver → Competición**, elige minijuego, juega P1 y P2 | Muestra marcador; **no es oficial** hasta «Confirmar» (también «Descartar y repetir»; empate obliga a repetir) | 3 |
| 10 | Resuelve otro combate con **«Registrar ganador a mano»** | Ganador resaltado ✓ | 3 |
| 11 | Completa la ronda | La siguiente se genera sola, sin duplicar | 3 |
| 12 | Resuelve hasta la **Final** | Banner 🏆 campeón, estado «Finalizado 🔒», pestaña **Podio** | 3 |
| 13 | Intenta resolver/editar el torneo finalizado | No hay botones; la API devuelve 409 (probado en tests) | 3 |
| 14 | Pestaña **Historial de combates** | Ronda, rivales, ganador, minijuego, marcador, fecha; los BYE marcados | 4 |
| 15 | **Estadísticas** | Victorias, derrotas, BYE, % y torneos ganados; clic en fila → historial personal. El participante inactivo conserva sus datos | 4 |
| 16 | **Persistencia**: recarga el navegador, cierra sesión y vuelve a entrar; **para y reinicia el backend** | Todos los datos siguen ahí | 4 |
| 17 | **Practicar** | 8 tarjetas con portada (5 del guion cozy + 3 extra: campanillas, pares de tazas, cuentas de la panadería); juegas sin afectar a torneos/estadísticas; audio calmado → algo más tenso al final; botón 🔊/🔇 | Extra |
| 18 | **Perfil** | Cambias nombre, biografía y avatar; el logo del participante se actualiza | Extra |

Mensajes de carga y error: apaga el backend y recarga cualquier lista → aparece «No se puede conectar con la API…» con botón **Reintentar**.

---

## 6. Desplegar online (Supabase + Render + Vercel)

Tres piezas: **Angular en Vercel**, **API Python en Render** (gratis) y **base de datos en Supabase**.

1. **Sube el proyecto a GitHub** (sin `node_modules`, `.env` ni `.venv`; el `.gitignore` ya los excluye).
2. **API en Render** → *New Web Service* desde tu repositorio:
   - Root Directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Variables de entorno: `DATABASE_URL` (cadena del *Session pooler* de Supabase con prefijo `postgresql+psycopg://`; el pooler es necesario porque Render usa IPv4), `SECRET_KEY` (clave larga y aleatoria) y `PYTHON_VERSION=3.12.0`.
   - Comprueba `https://TU-SERVICIO.onrender.com/api/health` → `"database":"postgresql"`.
   - El plan gratuito se duerme tras unos minutos sin uso: la primera petición puede tardar ~1 minuto. Ábrela un rato antes de enseñarla.
3. **Edita `frontend/vercel.json`**: sustituye `CAMBIA-ESTO.onrender.com` por el dominio de tu servicio de Render. Ese archivo reenvía `/api/...` a la API (sin problemas de CORS) y redirige cualquier ruta a `index.html` (para que recargar `/torneos/3` no dé 404).
4. **Frontend en Vercel** → *Add New Project*:
   - Root Directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist/frontend/browser` (comprueba que esa carpeta contiene `index.html`)
   - Settings → Node.js Version: 22.x o 24.x.
5. Vercel te da una URL pública (`https://tu-proyecto.vercel.app`) para compartir.

Notas: los duelos siguen siendo por turnos en un solo dispositivo (no hay tiempo real entre pantallas). Cualquiera con el enlace puede registrarse y crear torneos, así que no lo publiques abiertamente.

Si cambias los modelos, regenera el SQL con `python export_schema.py` (desde `backend/`).

---

## 7. Guion de explicación (arquitectura y decisiones)

- **Angular** (`frontend/src/app`): `features/` = pantallas (componentes), `core/*.service.ts` = servicios que centralizan las llamadas HTTP, `core/models.ts` = modelos del JSON, `games/` = 8 minijuegos (5 originales + 3 extra), shell con cronómetro y audio. **Nunca** habla con la base de datos.
- **Python** (`backend/app`): `routers/` = endpoints REST, `schemas.py` = validación de entrada/salida, `services/tournaments.py` = **reglas del KO** (BYE, avance, campeón, bloqueo), `services/stats.py` = estadísticas, `models.py` = tablas.
- **Base de datos**: 5 tablas (`users`, `participants`, `tournaments`, `tournament_entries`, `matches`). Sin borrado de participantes: solo `active` true/false.
- **BYE**: tamaño del cuadro = siguiente potencia de 2; los huecos se reparten por el cuadro y nunca coinciden dos BYE.
- **Avance**: la ronda siguiente se crea sola cuando toda la ronda actual está resuelta; una restricción única en BD impide duplicarla.
- **Competición**: el resultado del minijuego solo se envía a la API al confirmarlo, para no ensuciar el cuadro.
- **Dificultad / mejora futura** (para el balance final): repartir los BYE de forma justa; mejora: torneos con varios minijuegos por combate o multijugador online.

---

## 8. Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| Angular muestra «No se puede conectar con la API» | Backend apagado o puerto distinto de 8000 |
| `health` falla con Supabase | Falta `+psycopg` en la URL o contraseña con caracteres especiales (codifícalos: `@` → `%40`) |
| `pip install` falla con `psycopg` | Usa Python 3.11+; `psycopg[binary]` ya incluye el driver |
| Sin sonido en minijuegos | El audio arranca al pulsar «¡Empezar!»; revisa el botón 🔇 y el volumen del navegador |
| 401 al usar la app | La sesión caduca a las 12 h: vuelve a entrar |
| Puerto 4200 u 8000 ocupado | `ng serve --port 4300` (y añade `http://localhost:4300` a `CORS_ORIGINS`) / `uvicorn ... --port 8001` (y cambia el `target` de `proxy.conf.json`) |
