# Congreso bicameral · Ushnu

Página y datos de **https://congreso.proyecto-ushnu.org**: asistencia y votaciones nominales del Senado y la Cámara de Diputados del Perú (periodo 2026–2031), leídas de las actas oficiales que publica cada cámara y enlazadas con los proyectos de ley del sistema SPLEY.

Este repositorio se actualiza solo, dos veces al día. No se edita a mano: lo genera el flujo de lectura de Ushnu.

## Datos

- `datos/senado.json` y `datos/diputados.json`: parlamentarios, bancadas y, por cada llamado de asistencia o votación, su fecha, hora, asunto, totales impresos, documento y página de origen, y una letra por parlamentario (en el orden de `parlamentarios`): `S` sí, `N` no, `A` abstención, `R` sin respuesta, `P` presidencia, `p` presente, `a` ausente, `u` suspendido, `e` `o` `l` `v` `g` `c` `m` licencias (enfermedad, oficial, personal, viaje, sin goce, sesión de comisión, Mesa Directiva), `-` sin dato. La cadena `b` da la bancada impresa en esa fila (`A` = la primera de `siglas`, `B` la segunda…).
- `datos/proyectos.json`: los proyectos de ley citados en alguna votación.

Mientras una sesión no tiene versión aprobada con texto, se usa la provisional. Lo que no cuadra con los totales impresos queda marcado como «por revisar».

## Licencia

Datos y página: [Creative Commons Atribución 4.0 Internacional (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.es). Puedes reutilizarlos citando «Ushnu · Congreso bicameral (congreso.proyecto-ushnu.org)».

Un proyecto de [Ushnu · Pensando el Perú](https://proyecto-ushnu.org).
