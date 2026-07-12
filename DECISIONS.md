# Registro de Decisiones de Diseño e Implementación - Nordic Pomodoro & Music

Este documento registra las decisiones arquitectónicas, de diseño visual y de lógica de sincronización adoptadas para el desarrollo del proyecto **Nordic Pomodoro & Music**.

---

## 🎨 1. Interfaz de Usuario y Estética: Nórdico Minimalista
*   **Decisión:** Implementar un tema visual calmado, limpio y libre de distracciones (estilo nórdico).
*   **Racional de Diseño:** 
    *   **Paleta de colores:** Se usaron tonos arena/tierra suaves (`#f4f4f0` de fondo), tarjetas blancas con sombras ligeras, gris oscuro para el texto (`#2d312e`) y acentos de color orgánicos.
    *   **Indicador de Estado:** La interfaz cambia de tonalidad sutilmente según el estado activo: verde salvia (`#a5a58d`) para el modo de **Enfoque (Trabajo)** y terracota suave (`#cb997e`) para los **Descansos**.
    *   **Tipografía:** Importación de fuentes premium (`Outfit` para números/temporizador y `Inter` para interfaz y controles) desde Google Fonts para una apariencia moderna y sofisticada.

---

## 💻 2. Servidor Backend en TypeScript
*   **Decisión:** Convertir el backend original de JavaScript a un entorno estructurado con **TypeScript (Node.js + Express)**.
*   **Racional de Diseño:**
    *   **Configuración:** Configuración mediante [tsconfig.json](file:///C:/Users/user/Documents/AI-FORWARD/mymusic-pomodoro/tsconfig.json) compilando desde `src/` hacia `dist/` en modo estricto.
    *   **Ejecución de Desarrollo:** Configuración del script `npm run dev` para ejecutar secuencialmente la compilación y ejecución (`tsc && node dist/index.js`). Esto previene incompatibilidades de entorno conocidas asociadas a `ts-node` en versiones recientes de Node.js.
    *   **Arquitectura:** El servidor sirve exclusivamente archivos estáticos de la interfaz cliente situados en el directorio `/public`.

---

## 🔊 3. Sistema de Sonido de Transición (Ruido Blanco Procedural)
*   **Decisión:** Generar el ruido blanco para las alertas de transición de forma procedural usando la **API de Web Audio** de JavaScript.
*   **Racional de Diseño:**
    *   **Eficiencia:** Elimina la necesidad de descargar, almacenar y servir archivos de audio estáticos de gran tamaño (`.mp3` o `.wav`).
    *   **Compatibilidad Offline:** Permite que la alerta de sonido funcione completamente offline y sin retardos por buffer de descarga.
    *   **Calidad de Audio:** Se llena dinámicamente un buffer de audio con ruido aleatorio (`Math.random() * 2 - 1`) y se aplica un nodo de ganancia con desvanecimiento exponencial (`exponentialRampToValueAtTime`) durante 2.5 segundos para evitar pops o ruidos abruptos en los altavoces.
    *   **Integración de Volumen:** El volumen máximo del sonido se multiplica dinámicamente por la selección del volumen master.

---

## 🎵 4. Integración de Música con YouTube Iframe API y Playlist
*   **Decisión:** Integrar una lista de reproducción de YouTube interactiva usando la API de Iframe oficial.
*   **Racional de Diseño:**
    *   **Carga Asíncrona:** Inyección dinámica de la biblioteca `https://www.youtube.com/iframe_api` mediante JavaScript dentro del script del cliente. Esto asegura que el callback `window.onYouTubeIframeAPIReady` esté registrado previamente, eliminando condiciones de carrera.
    *   **Persistencia:** La lista de canciones se almacena en el `localStorage` del navegador y cuenta con un botón en la interfaz para limpiar/reiniciar todo.
    *   **Controles del listado:** La lista cargada contiene únicamente el botón de eliminar (`✕`), tal como se solicitó, eliminando controles redundantes de reproducción directa desde cada elemento.

---

## 📺 5. Sección de Reproducción y Master Volume
*   **Decisión:** Ocultar el iframe de YouTube y rediseñar la sección de reproducción para mostrar únicamente la miniatura y controles de audio globales.
*   **Racional de Diseño:**
    *   **Minimalismo Visual:** El iframe original de YouTube (que introduce distracciones como títulos, logos y anuncios de video) se desplaza fuera de la pantalla mediante posicionamiento CSS.
    *   **Visualización de Pista:** Se expone únicamente la imagen de la miniatura de YouTube de la pista activa en el contenedor sobre la playlist, usando una resolución de alta calidad (`hqdefault.jpg`). Si no hay elementos, se renderiza un placeholder SVG limpio con una nota musical.
    *   **Botón de Siguiente URL:** Se agregó un botón para saltar de forma manual al siguiente enlace de la cola de manera secuencial y cíclica.
    *   **Volumen Master Unificado:** Se añadió un control deslizante (slider) inicializado al **30%**. Este regula tanto el volumen del reproductor de YouTube como la ganancia máxima de la API de Web Audio para la emisión de ruido blanco de transición, unificando todo el control auditivo de la app en un único lugar.

---

## 🔄 6. Lógica de Sincronización del Temporizador y Audio
*   **Decisión:** Vincular estrechamente el ciclo de Pomodoro con el estado del reproductor de música.
*   **Racional de Diseño:**
    *   **Inicio Automático:** Al hacer clic en el botón de **Iniciar** del Pomodoro, la aplicación activa la reproducción automática desde el primer elemento de la playlist.
    *   **Pausa Manual:** Si el usuario pausa el temporizador Pomodoro, la música se pausa automáticamente en segundo plano.
    *   **Cambio a Descanso:** Cuando el tiempo de enfoque termina, se pausa automáticamente la música de YouTube y se dispara el ruido blanco para señalar la transición al descanso (el cual transcurre en silencio para favorecer el relax).
    *   **Regreso al Enfoque:** Al terminar el descanso, suena el ruido blanco indicando el reinicio del ciclo de trabajo, y se reanuda la música de YouTube inmediatamente.

---

## ⏱️ 7. Modificación Manual de Tiempos
*   **Decisión:** Proveer botones rápidos de `+5m` y `-5m` para modificar la duración inicial del temporizador.
*   **Racional de Diseño:**
    *   Para evitar discrepancias durante la ejecución, estos botones de ajuste solo se habilitan cuando el temporizador está pausado o en estado de reinicio (detenido).
    *   El ajuste modifica el tiempo inicial establecido, recalculando el valor actual en pantalla de forma proporcional y limitándolo a un rango seguro de entre 1 minuto y 180 minutos.
