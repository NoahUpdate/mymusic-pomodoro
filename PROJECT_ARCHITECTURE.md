# Análisis Arquitectónico y Estrategia de Despliegue: Nordic Pomodoro & Music

## 1. Naturaleza del Proyecto
El proyecto posee una estructura **Full Stack monolítica**, pero opera bajo un modelo de **Client-Side Rendering (CSR)** con un cliente pesado y un servidor de archivos estáticos.

*   **Backend (Serving):** Node.js, Express 5.x y TypeScript. Su única función es servir los recursos crudos (`index.html`, `app.js`, `style.css`) a través del protocolo HTTP. No existe Server-Side Rendering (SSR) ni procesamiento de plantillas en el backend.
*   **Frontend (Rendering):** HTML, CSS y Vanilla JavaScript. Todo el procesamiento de lógica de negocio (reloj Pomodoro, Web Audio API, integración del reproductor de YouTube y manipulación del DOM) ocurre y se renderiza en la máquina del cliente (navegador web).

## 2. Análisis del Flujo Base (AST runtime)
El punto de entrada del backend (`src/index.ts`) se ejecuta de manera lineal:

1.  **Resolución de Dependencias:** Carga los módulos `express` (enrutamiento) y `path` (resolución de rutas en el filesystem).
2.  **Contexto e Inicialización:** Instancia la aplicación Express (`const app = express()`).
3.  **Middleware de Servido (Core):** Define la regla de enrutamiento a través de `app.use(express.static(...))`. Este middleware intercepta las peticiones y mapea la URI solicitada con los archivos físicos en la carpeta `../public`.
4.  **Binding TCP:** `app.listen()` abre el socket en el sistema operativo, permitiendo recibir peticiones HTTP entrantes.

## 3. Guía de Despliegue (Hosting)

### Requisitos Previos
1.  **Modificación de Código (`src/index.ts`):** 
    Los entornos de nube inyectan el puerto. Debe modificarse la declaración estática del puerto a dinámica:
    ```typescript
    const PORT = process.env.PORT || 3000;
    ```
2.  **Exclusión de Archivos (`.gitignore`):**
    Nunca deben subirse a producción ni al repositorio:
    ```text
    node_modules/
    dist/
    .env
    ```

### Opciones de Hosting

**Opción A: PaaS (Render, Railway, Heroku) - Recomendado**
*   **Método:** Despliegue automático vinculando el repositorio (GitHub/GitLab).
*   **Build Command:** `npm install && npm run build`
*   **Start Command:** `npm start`
*   *Nota:* El proxy inverso, la asignación de puertos y el SSL son manejados de forma automática por la plataforma.

**Opción B: IaaS / VPS (DigitalOcean, AWS EC2, Hetzner)**
*   **Método:** Despliegue manual o pipeline CI/CD.
*   **Infraestructura requerida:** Node.js, PM2 (Gestor de procesos para daemonizar la app) y Caddy/Nginx (Reverse proxy para terminar SSL y redirigir el tráfico del puerto 80/443 al puerto de Node).
*   **Artefactos:** Se debe transferir el código fuente, ejecutar dependencias (producción), compilar (`npm run build`) y mantener corriendo `dist/index.js`.
