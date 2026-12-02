# Selección musical inicial · beta de integración

Esta selección editorial de seis artistas conocidos no es un ranking de popularidad, una afiliación, un perfil administrado por el artista ni una insignia de verificación UADAV. Vive en archivos de frontend; no inserta registros en KV/D1.

| Artista | Canal de entrada | Procedencia revisada |
|---|---|---|
| Shakira | UCYLNGLIzMhRTi6ZOLjAPSmw | https://www.youtube.com/channel/UCYLNGLIzMhRTi6ZOLjAPSmw y https://linktr.ee/shakira |
| Soda Stereo | @sodastereo | https://sodastereo.com/ y publicación del canal oficial https://www.youtube.com/watch?v=LB6_e2uA7rE |
| Abel Pintos | @abelpintosVEVO | Sony Music: https://www.sonymusic.es/actualidad/el-artista-argentino-abel-pintos-rompe-el-hechizo-junto-a-beatriz-luengo/ vincula youtube.com/user/abelpintosVEVO |
| La K’onga | UCN1uKoxszK8mgaMvT4dBAcw | https://linktr.ee/Lakongaoficial vincula youtube.com/c/LaKonga; canal https://www.youtube.com/channel/UCN1uKoxszK8mgaMvT4dBAcw |
| Soledad Pastorutti | UCHdmFPerxgEUdLeDNO2F_NA | Canal oficial https://www.youtube.com/channel/UCHdmFPerxgEUdLeDNO2F_NA; sitio oficial https://lasole.net/ |
| Los Palmeras | UCCcMBI7rksl75yaARqnJWfQ | Canal oficial https://www.youtube.com/channel/UCCcMBI7rksl75yaARqnJWfQ; web oficial https://www.lospalmerasoficial.com/ |

Las fuentes de los cuatro artistas iniciales se revisaron el 11 de noviembre de 2026. Se revisaron los dos canales incorporados y la procedencia regional el 2 de diciembre de 2026. Un enlace de canal no garantiza reproducción o disponibilidad de su catálogo en todas las regiones. Las colecciones se consultan al abrir Playlists/Álbumes mediante el endpoint existente `youtube/channel_library`, sin descargar todas las bibliotecas al visitar Inicio. No se inventan álbumes ni IDs de playlists. La clasificación de álbumes se basa en el título o en una coincidencia exacta con un nombre editorial conocido (Las Mujeres Ya No Lloran, Nada Personal); no crea una playlist si el canal no la devuelve. La UI indica que son colecciones identificadas por título.

Admin puede ocultar la selección inicial desde Portada y secciones → Música. Un perfil guardado o excluido del mismo canal/nombre tiene prioridad; no se agrega una segunda tarjeta. Las filas manuales, automáticas e híbridas existentes continúan disponibles para la curaduría de Admin.

La política Invidious primero y YouTube API al final sigue en el Worker existente, que no se modifica ni despliega en esta pasada. Las pruebas de navegador usan API simulada y bloquean tráfico externo: no escriben en los servicios reales ni consumen cuota de YouTube.

## Procedencia regional editorial — 2 de diciembre de 2026

La etiqueta `provincia_origen` indica **origen del proyecto musical**, no residencia actual ni domicilio para contrataciones. Solo se completa cuando hay evidencia explícita; **no** se deduce de idioma, IP, ciudad declarada sin provincia, un show o la ubicación del público.

| Perfil | Provincia de origen editorial | Fuente |
|---|---|---|
| Soda Stereo | Ciudad Autónoma de Buenos Aires | Historia oficial: https://sodastereo.com/timeline/ (primeros recitales en el circuito de Buenos Aires) |
| La K’onga | Córdoba | Fundación Konex: https://www.fundacionkonex.org/b5697-la-konga (grupo formado en Córdoba) |
| Soledad Pastorutti | Santa Fe | Canal oficial: https://www.youtube.com/channel/UCHdmFPerxgEUdLeDNO2F_NA (voz de Arequito); procedencia explícita de Arequito, Santa Fe: https://www.diariolibreiglesia.com/post/soledad-pastorutti-estren%C3%B3-su-homenaje-a-san-juan-j%C3%A1chal-y-huaco-protagonistas-de-un-emotivo-recor |
| Los Palmeras | Santa Fe | Web oficial: https://www.lospalmerasoficial.com/ (cumbia santafesina) y ficha biográfica: https://www.cmtv.com.ar/biografia/show.php?bnid=1843 (originaria de Santa Fe) |

No se asigna provincia argentina a Shakira ni se deduce el domicilio actual de Abel Pintos. La sección regional **no es un registro de afiliados ni de artistas verificados por UADAV**. Es un punto de partida editorial para descubrir artistas, y cada ficha mantiene su enlace al canal reconocido. Los perfiles creados por artistas, los registros de Admin, los filtros, ocultamientos y el criterio de deduplicación tienen prioridad. La selección se oculta con el ajuste existente de Admin; no se incorpora ningún control nuevo.
