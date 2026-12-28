# Bitácora de avances

Qué ha avanzado en Loft, para leer de corrido. El detalle de cada iteración está en `docs/JOURNAL.md` y `docs/journal/`, y las tareas en `ROADMAP.md`. La entrada nueva va arriba.

## 2026-12-28 · Revisión general

**En qué va:** Loft es una mensajería donde cada mensaje lo lleva una paloma, que se demora lo que demoraría de verdad y a veces no llega. Las pantallas y las reglas del vuelo están hechas. Falta conectarla a un servidor real, y sin eso todavía nadie puede usarla. El loop está detenido porque se acabó su presupuesto de iteraciones.

### Avances desde el 14 de diciembre

- 2026-12-21: el loop quedó listo para volver a trabajar por turnos (M0-23 a M0-27, #12).
- 2026-12-22: la paloma vuela de vuelta a casa (M2-01) y las que se pierden se recuerdan en el Columbario (M2-03 y M2-04).
- 2026-12-22: hay un atlas con todas las rutas (M2-05) y se puede bloquear a alguien al instante y sin aviso (M2-07).
- 2026-12-22: se abre un palomar con tres palomas con nombre (M3-02), y se ve cuál está en casa y cuál viene de vuelta (M3-04).
- 2026-12-22: dos personas se conocen solo con un enlace de invitación (M3-05 y M3-06).
- 2026-12-22: la pantalla del vuelo muestra el tiempo que falta (M5-01). Las palomas en el aire se ven desde el inicio (M5-02).
- 2026-12-22: los colores se leen mejor (M5-03), los botones son más grandes (M5-09) y funciona mejor con lector de pantalla (M5-04).
- 2026-12-23: se avisa a las dos personas cuando la paloma aterriza (M2-09). Quien recibe no ve nada antes de eso (M0-40).
- 2026-12-23: hay una lista con las cartas que han llegado (M4-03).
- 2026-12-23: desde la primera pantalla se llega a todas las demás (M6-01). Una página cuenta qué guarda la app sobre ti (M6-08).
- 2026-12-23: los avisos respetan la hora del palomar (M7-01), salen una sola vez (M7-02) y se mandan con el servicio de Expo (M7-03).

### En la rama de trabajo, todavía sin pasar a `main`

Este repo no tiene rama `dev`. Todo se junta en `claude/app-development-loop-szg7yj`, que es la rama principal en GitHub. `main` solo tiene el primer commit, del 15 de agosto. El PR #1, en borrador, lleva todo a `main` con 341 commits. Su descripción quedó antigua: habla de 33 tareas y ya hay 104 hechas.

### Trabado o a la espera de una decisión

- Q-002: falta crear el proyecto de Supabase. Sin él no se puede iniciar sesión, guardar cartas ni ver el vuelo en vivo. Es lo que frena la única tarea bloqueada (M1-11).
- Q-001: falta elegir el nombre definitivo de la app.
- Q-009: falta decidir quién responde por la app y a quién se le escribe por los datos personales.
- Q-003: GitHub Actions no corre en este repo. Las pruebas se corren a mano.
- El loop llegó a la iteración 118, que es su tope. Si se quiere seguir, el dueño tiene que subirlo.
- La app nunca se ha visto en un teléfono real ni en un simulador.

### Lo que sigue

- Crear el proyecto de Supabase y conectar la app a él (M1-11).
- Probarla en un teléfono, con dos personas que se manden una carta.
- Subir el tope del loop y decidir la próxima etapa, porque la séptima (M7) está completa.

## Hitos anteriores

- 2026-12-11: quien recibe ya no se entera si la paloma murió en el camino (M0-22).
- 2026-10-24 y 25: el loop aprende a proponer trabajo nuevo en vez de detenerse (#3).
- 2026-09: el mapa con la ruta, la pantalla para escribir y soltar la paloma, y las de llegada y pérdida. El día 10 se detiene, sin más tareas.
- 2026-08: nace el proyecto, el día 15, con el cálculo del vuelo, la base de datos y la primera versión de la app.
