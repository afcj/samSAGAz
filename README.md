# SamSAGAz Army Builder

**SamSAGAz Army Builder** es una aplicación web interactiva diseñada para la creación, validación y exportación de listas de ejército (Bandas) para el wargame de miniaturas *SAGA: Edad de la Magia*. Permite a los jugadores configurar rápida y visualmente sus ejércitos respetando de forma estricta todas las reglas, opciones de equipo, restricciones de facción, unidades legendarias, mercenarios y el sistema de magia del juego, calculando dinámicamente los puntos totales, los dados SAGA generados y la reserva mágica de la banda.

La aplicación está disponible online en https://samsagaz-army-builder-edad-de-la-magia.onrender.com/

Esta aplicación se ha desarrollado casi exclusivamente aplicando Vibe Coding con Antigravity y usando los modelos gratuitos que integra la herramienta. No es una aplicación profesional, sino un proyecto personal de aprendizaje, que se pone a disposición de la comunidad de forma gratuita y no guarda ninguna relación con Studio Tomahawk, creador del juego, ni con Designs & Edits o Miniaturama Publishing, sus editoras en castellano.

---

## Arquitectura Tecnológica

La aplicación se ha desarrollado siguiendo un paradigma de "cliente ligero" centrado en el rendimiento fluido y la reactividad, sin depender de ningún *framework* pesado de frontend.

*   **Backend (Python / Flask):** Escrito íntegramente en Python puro. Se encarga de cargar los datos de base de juego, fusionarlos y calcular los costes matemáticos en tiempo real. Expone una única y rapidísima API REST (`/api/calculate`, `/api/factions`) a la que se conecta el frontend.
*   **Frontend (Vanilla JS/CSS/HTML):** La interfaz visual implementa un diseño inmersivo utilizando técnicas modernas de *glassmorphism* y micro-animaciones en CSS puro. Toda la lógica de la interfaz reside en un script nativo (`app.js`) garantizando cero latencia en un navegador moderno.
*   **Estructura de Datos (JSON Modular):** La base de datos es local y 100% modular. Existe un `data/common.json` con configuraciones comunes a todas las bandas y un directorio `data/factions/*.json`, donde cada banda o facción declara de manera aislada sus atributos únicos, su árbol de opciones de equipamiento y sus accesos mágicos.

---

## Requisitos y Configuración Local

Dado su diseño sencillo, el proyecto tiene unos requerimientos extremadamente bajos, enfocados a ecosistemas Python.

### Requisitos Previos:
*   Python 3.8 o superior.
*   Las bibliotecas de `Flask` nativas.

### Cómo Arrancar el Servidor:

1. Clona o descarga el código fuente y navega al directorio del proyecto desde la consola.
2. Instala por primera vez (si no lo has hecho) el paquete web Flask:
   ```bash
   pip install flask flask-cors
   ```
3. Ejecuta el archivo de ruteo principal del servidor:
   ```bash
   python app.py
   ```
4. Abre tu navegador web favorito y entra en `http://127.0.0.1:5000/` para comenzar a crear tu banda.

---

## Tutorial de Uso Rápido

### 1. Iniciar la Banda
Nada más entrar, una ventanilla inmersiva te pedirá seleccionar tu Faccion Principal (ej: *Señores de la Naturaleza*, *Los Grandes Reinos*, etc). Si la facción admite sub-conjuntos especiales adicionales, aparecerá un selector para afinar tu decisión.

### 2. Administrar Unidades
Por diseño reglamentario de *SAGA*, serás forzado a incluir a tu Warlord (*Señor*), que aparecerá inmediatamente marcado con la corona **👑**. Usa siempre el botón grande flotante **+ Añadir Unidad** para seguir configurando al resto de tu ejército.

![Señor de la Guerra](docs/warlord.jpg)

### 3. Configuraciones, Equipamiento y Magia
*   Por cada nueva tarjeta de unidad, usa los menús desplegables para fijar su tipo (Guerreros, Levas, Monstruos...) y las opciones o equipamiento particular que desees añadirle (Montura, Arco...).
*   Aprovecha el visor dinámico (+ / -). Los topes de tamaño por modelo te limitarán obligatoriamente con el tamaño legal permitido para dicha categoría en *Edad de la Magia*.
*   Las máquinas, legendarias (⭐) y mercenarios famosos (💎) verán remarcada su excepcionalidad visualmente, y harán saltar alertas automáticas si agotas su cupo único máximo o te excedes invirtiendo más de un 50% de tus puntos en mercenarios.
*   Si una unidad tiene acceso a la regla *Magia*, el UI inyectará un selector automático (✨) para escoger tres hechizos. Las escuelas disponibles cambian para cada ejército de forma automatizada por el backend y cada hechizo te recordará visualmente ️(ej: ☀️, 💀, ⌛) a cual pertenece.

![Hechicero](docs/hechicero.jpg)

### 4. Seguimiento y Exportación Final
Fíjate constantemente en el cuadro **Panel KPI** central e inferior para calibrar si vas superando el tamaño de banda o los dados deseados (como *8 puntos totales* o *6 dados saga generados*). Cuando estés listo, puedes presionar el icono 📋 para sacar un volcado en crudo de tus unidades, o el icono 🖨️ (PDF) para generar e imprimir automáticamente la lista en tu impresora.

⚠️ La **única restricción que la aplicación no controla** es la relativa a tener que eliminar o sustituir figuras de Guardias, Guerreros, Criaturas o Levas para añadir de otros tipos. El sistema sumará el coste de cada figura pero es responsabilidad del jugador verificar que se han eliminado/sustituido las figuras correspondientes a cambio. Por ejemplo: si añadimos una Máquina de Guerra la aplicación va a sumar 0.5 puntos al total, pero no va a verificar que el jugador haya quitado 4 figuras de una unidad de Guerreros, o 6 de una de Levas de unidades previamente añadidas. Igualmente también va a permitir añadir o reducir figuras a cualquier unidad ajustando su fracción de coste, sin ir de punto saga en punto saga completo.