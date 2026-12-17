# Bachenora

Prototipo 3D de conducción para navegador: cambia de carril para esquivar baches y tráfico y conseguir la mayor distancia posible. Los modelos están construidos con geometrías sencillas en Three.js; no se necesitan modelos de Blender.

## Jugar

Necesitas Node.js y un navegador moderno compatible con WebGL. Desde esta carpeta, ejecuta:

```powershell
npm install
npm run dev
```

Abre la dirección local que muestra Vite. El juego no se ejecuta abriendo `index.html` directamente.

- Pulsa **Jugar** en el menú principal: la escena ocupa toda la ventana del navegador y se adapta al tamaño y orientación del teléfono. No oculta las barras del navegador.
- Elige **Normal** o **Difícil** antes de jugar; la elección se guarda y se conserva al repetir. Difícil empieza con un 20 % más de velocidad base y aumenta un 30 % la frecuencia programada de obstáculos, rebases, reparaciones e intersecciones (intervalos divididos entre 1,3), cuando las condiciones permiten generarlos. Ambos modos alcanzan la misma velocidad máxima y comparten récord y tabla de puntuaciones.
- El menú muestra una calle estilizada de Hermosillo desde la banqueta, con carros, camiones y peatones en movimiento y el Cerro de la Campana al fondo. Al jugar, tu carro pasa y la cámara lo sigue durante un segundo; el paisaje y el tráfico continúan en la partida, y los vehículos del menú tienen colisiones y conservan sus carriles durante el inicio. La transición está activada por defecto y puedes desactivarla en Configuración, incluso cuando el dispositivo solicita reducir el movimiento.
- El menú muestra el logo de Bachenora. El manifiesto de la aplicación web proporciona iconos para navegadores y accesos añadidos a la pantalla de inicio; la instalación depende del navegador y de servir el juego por HTTPS o localhost. Es independiente del proyecto Android.
- Usa el botón de pausa durante la partida para detenerla y elegir **Continuar** o **Finalizar partida**. Finalizar vuelve al menú; después de una colisión, usa **Menú principal**.
- Computadora: flechas izquierda y derecha.
- Celular: desliza sobre la carretera o toca los botones de dirección.
- Mantén **Espacio**, el **clic izquierdo sobre la carretera** o un **dedo sobre la carretera** para ganar un 50 % de velocidad; al soltarlo vuelves a la velocidad normal, excepto durante una persecución, que mantiene la aceleración automáticamente. Puedes cambiar de carril con las flechas, los botones laterales o deslizando el dedo/mouse sin soltar (cada desplazamiento de más de 25 píxeles permite otro cambio). No hay botón ni aviso de aceleración durante la partida. Con varios dedos, la aceleración continúa mientras alguno siga sobre la carretera. Al cancelar el gesto, salir, perder, ocultar la pestaña o perder el foco se libera el acelerador manual.
- La velocidad base aumenta durante el primer minuto de conducción, mantengas o no el acelerador. El aumento del 50 % se aplica a la base actual; al soltar no se vuelve a la velocidad del inicio. La pausa no cuenta para esta progresión.
- La indicación de controles desaparece a los tres segundos de iniciar cada partida; las flechas táctiles siguen disponibles.
- Al acelerar, la perspectiva se abre suavemente y aparecen corrientes de aire alrededor del carro. En la web, las líneas de pantalla salen del punto de fuga y dejan libre la silueta del cerro; Android usa menos estelas 3D y omite esas capas superpuestas para aligerar el renderizado. Al soltar, la cámara vuelve a su encuadre cercano y la estela se desvanece. Los efectos no bloquean los controles y también funcionan durante persecuciones. Al perder o volver al menú desaparecen. Las estrellas se distribuyen por la bóveda celeste para cubrir tanto la vista normal como la acelerada.
- El paisaje urbano incluye curvas suaves y versiones estilizadas de lugares de Hermosillo, con montañas bajas permanentes en el horizonte. El Cerro de la Campana permanece detrás de la ciudad con su base a nivel del terreno, conserva sus proporciones entre el menú y la partida y se desplaza y gira lentamente; aparece periódicamente con antenas y luces nocturnas, y su camino sigue la ladera.
- El recorrido puede mostrar la Catedral, Plaza Zaragoza y Palacio de Gobierno, Plaza Hidalgo, la capilla del Carmen, Plaza Bicentenario, MUSAS, los museos Regional y de Culturas Populares, La Ruina, Parque Madero, el Centro Ecológico, El Cárcamo, La Sauceda, el Estadio Sonora y Galerías. También hay versiones estilizadas del Metrocentro y de los dos edificios tomados como referencia en Colosio y Solidaridad. Los lugares se seleccionan al azar y no necesariamente aparecen en cada partida. Se retiraron los modelos provisionales del Bachoco y el Cerrito de la Virgen que aparecían demasiado cerca de la calle.
- El jugador conduce por tres carriles de un solo sentido. Con mayor frecuencia aparece a la izquierda una vía separada de dos o tres carriles con carros y camiones de sentido contrario; entra y sale por curvas laterales y no se puede invadir. Hay puentes con rampas, columnas y barandales: unas veces pasas por debajo y otras conduces por encima. Sobre los pasos que cruzas por debajo circulan varios carros y camiones. En los tramos elevados la vía lateral sigue la altura del puente, también entra y sale por curvas y lleva tráfico en el mismo sentido o en sentido contrario; en este último caso tiene dos o tres carriles.
- El desnivel baja suavemente la carretera hasta un túnel con paredes de colores, y después vuelve a subir; por encima circulan vehículos sobre una calle transversal. La lluvia deja de verse mientras la cámara está bajo el techo. Los semáforos no se generan durante el desnivel ni los tramos largos de vía lateral.
- La iluminación cambia gradualmente entre día, atardecer, noche y amanecer en un ciclo de 120 segundos. Hay nubes de día, un cielo de colores al atardecer y el sol baja tras las montañas; de noche aparecen la luna y las estrellas. La lluvia puede coincidir con cualquier hora y oculta los astros tras las nubes; de noche se encienden las farolas, algunas ventanas y los faros.
- La bruma diurna tiene tonos de polvo y arena, separados del azul del cielo. La calle, la base de las montañas y el horizonte comparten ese tono para fundirse gradualmente, sin superponer otro fondo de montañas azules; se conservan los colores cálidos del atardecer y la transición nocturna.
- La bruma de la carretera aparece durante la transición del menú y mantiene su alcance desde el comienzo de la partida, para ocultar el trazado lejano mientras se genera.
- El cielo, la sierra y las nubes se extienden hacia los lados para las vistas abiertas; las estrellas, el sol y la luna quedan detrás de las montañas.
- En **Configuración** puedes ocultar los dibujos de los botones laterales (sus zonas táctiles, el teclado y los gestos siguen funcionando) y activar o desactivar música y efectos por separado. Las opciones se guardan en el navegador.
- También puedes elegir el **color de tu carro**; se guarda y se aplica al iniciar o repetir partidas, sin cambiar el color de otros vehículos.
- **Radio:** elige entre **Regional** (predeterminada, polca instrumental con acordeón, tuba y batería), **Original** (la melodía sintetizada inicial de Bachenora) y **Driving** (la pista MP3 anterior). Puedes seleccionarla en Configuración o recorrer las tres estaciones con el botón **Radio** durante la partida. La selección se guarda, incluso si la música está apagada. Las configuraciones antiguas sin estación empiezan en Regional.
- El récord se guarda en el navegador cuando el almacenamiento local está disponible.
- El recorrido termina al colisionar con un peligro, no por un límite de tiempo. Todas las zonas de choque son un 20 % menores en ancho y largo que antes: rozar los bordes permite seguir jugando, pero los impactos de lleno siguen siendo mortales. El mismo margen se aplica a los carros que rebasan. La pantalla final indica la causa de la colisión.

## Usuarios, puntuaciones y Supabase

- Al abrir el juego, se crea o reutiliza una identidad anónima de Supabase con apodo automático **Invitado 1**, **Invitado 2**, etc. La numeración es global y puede tener saltos. No se pide correo para jugar ni publicar puntuaciones.
- **Mi jugador** permite cambiar el apodo sin correo y vincular opcionalmente un correo mediante enlace, sin contraseña. El apodo público admite 3–20 letras sin acentos, números, espacios y guiones.
- Cada partida registra inicio, metros, segundos de juego y final por choque o salida al menú. Una pestaña cerrada abruptamente deja una partida iniciada sin final; no se inventa un resultado ni se reintentan partidas offline. Los errores se muestran en el menú o en el resultado y no impiden jugar ni conservar el récord local.
- La **Tabla de puntuaciones** muestra los 20 mejores jugadores, incluidos los invitados, con una sola marca por identidad. Las partidas terminadas por choque publican puntuación; salir al menú únicamente registra uso.
- El correo permanece en Supabase Auth, no en las tablas públicas. El cliente del juego envía identidad, apodo y datos de partida, no añade IP, geolocalización ni huella de dispositivo; Supabase puede mantener sus propios registros técnicos. Las estadísticas de uso solo están disponibles para el administrador desde SQL Editor.
- Al vincular correo, abre el enlace en el mismo dispositivo y navegador o app desde donde lo solicitaste, dentro de una hora. Se transfiere el historial del invitado y se conserva la mayor puntuación entre invitado y cuenta existente; si la cuenta ya tiene apodo, lo conserva. Una cuenta nueva conserva el apodo del invitado. La transferencia exige un comprobante temporal guardado en el dispositivo y que el correo autenticado coincida con el solicitado; no basta conocer el identificador de otro jugador. No incluyas ese comprobante en URLs, logs o Git.
- Confirma la vinculación entre partidas para no cambiar de cuenta mientras se guarda una partida. Si la sincronización falla, el comprobante se conserva para reintentar. **Continuar sin sincronizar** permite descartarlo con confirmación explícita; no transfiere los resultados del invitado.
- Sin correo vinculado, borrar los **datos del sitio o de la app** (no solo los archivos en caché) o cambiar de dispositivo crea otro invitado. Sus resultados antiguos siguen en el servidor, pero no puedes recuperarlos sin vinculación previa. La web y la app tienen almacenamiento separado. Con correo, puedes entrar desde otro dispositivo y recuperar tu cuenta; para transferir resultados de un invitado concreto, la primera confirmación debe abrirse en el navegador o app donde se solicitó.

### Activación del proyecto

La dirección base es `https://akvvzeehnbyuqiwgtbzs.supabase.co`, sin `/rest/v1/`. El juego utiliza únicamente la clave **Publishable**, que es pública; nunca la contraseña de Postgres ni una clave `secret`/`service_role`.

1. En **SQL Editor**, ejecuta una vez el archivo completo `supabase/migrations/20261128060000_player_accounts.sql` en el proyecto nuevo. Crea perfiles, partidas, récords y funciones con permisos explícitos y RLS. Si ya tienes tablas con esos nombres, no lo ejecutes sin revisar los conflictos.
   Después ejecuta `supabase/migrations/20261128080000_guest_profiles_and_sync.sql`. Si ya aplicaste la primera migración, ejecuta **solo esta segunda**: añade apodos automáticos, ranking de invitados y sincronización por correo, recuperando los resultados de invitado guardados por la versión anterior.
2. En **Authentication → Sign In / Providers**, habilita **Email** y **Anonymous Sign-Ins**. Conserva los límites de peticiones. Para producción, configura CAPTCHA y su token en el cliente antes de exigirlo a los invitados; esta primera versión no incluye un widget CAPTCHA.
3. En **Authentication → URL Configuration**, pon la URL publicada del juego como **Site URL** y añádela también a **Redirect URLs**. Para pruebas locales añade exactamente la dirección utilizada, por ejemplo `http://127.0.0.1:5173/`. Si Vite cambia de puerto, autoriza también esa dirección. Mantén la plantilla estándar de Magic Link con `{{ .ConfirmationURL }}`.
4. Configura **SMTP propio** antes de abrir registros al público: el correo integrado de Supabase tiene restricciones de destinatarios y límites bajos. Comprueba el envío y recepción del enlace con tu correo.
5. Copia `.env.example` a `.env.local` para desarrollo. Ambas variables son públicas (`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`), y `.env.local` está ignorado por Git. En el alojamiento web configura las mismas variables **antes de compilar** y vuelve a desplegar. No agregues secretos a variables `VITE_*`: quedan visibles en el navegador.
6. Comprueba el apodo automático, cambio sin correo, puntuación de invitado y vinculación con correo nuevo/existente. Si falta una configuración, se muestra el error; no se anuncia una puntuación guardada sin confirmación del servidor.

**Conexión con GitHub:** vincular el repositorio no instala automáticamente esta integración ni aloja el juego. Las tablas se versionan como migraciones SQL en `supabase/migrations`. Para despliegues automáticos debes preparar Supabase CLI/configuración y habilitar/configurar la integración de GitHub (directorio de trabajo `.` y rama de producción apropiada). Si aplicas primero el SQL manualmente, sincroniza su historial de migraciones antes de activar despliegues para no intentar crear las mismas tablas dos veces. No subas credenciales de base de datos al repositorio. Esta versión deja la migración preparada, pero no configura por sí sola el despliegue remoto desde GitHub.

## Anuncios web

La compilación web (`npm run build`) incluye en el `<head>` el código de AdSense para verificar y monetizar `bachenora.com`. Después de desplegar la web, verifica el sitio y solicita su revisión en AdSense. La aprobación y la aparición de anuncios dependen de Google y de la configuración de anuncios; el código no crea espacios de anuncios específicos en el juego. Revisa los requisitos de privacidad y consentimiento aplicables antes de mostrar anuncios.

La app Android se compila por separado con `npm run android:sync`, que excluye ese código. No uses `cap sync android` después de una compilación web normal: copiaría el contenido de `dist` con AdSense. AdMob requiere una integración nativa independiente que todavía no está incluida.

## Privacidad y eliminación de datos

La página pública `https://bachenora.com/privacidad.html` se genera desde `public/privacidad.html` y está enlazada desde el menú. La sección `#eliminar-datos` permite solicitar por correo la eliminación de cuentas y datos, también desde la app. El administrador debe atender las solicitudes, verificar la identidad y eliminar los datos correspondientes en Supabase y con otros proveedores cuando aplique; borrar los datos locales o desinstalar no elimina los del servidor. Revisa también los perfiles de invitado transferidos, las copias de seguridad y los periodos de conservación de los proveedores.

La política describe la configuración actual: actualízala si cambian los servicios, las prácticas de conservación o los anuncios. Define un plazo de conservación y limpieza de invitados y revisa la política y las declaraciones de Seguridad de datos antes de publicar. Para que el enlace funcione en la versión instalada de Android debe incluirse el cambio en una nueva versión de la app; la URL pública debe desplegarse primero.

## Android

El proyecto usa Capacitor con el identificador `com.bachenora.game`. Incluye los archivos compilados del juego dentro de la app: no descarga el juego de Vercel al abrirlo. Los usuarios, la tabla y los enlaces de correo requieren conexión con Supabase. Si falla la conexión, se puede jugar y conservar el récord local, pero no se sincronizan automáticamente las partidas pendientes.

Necesitas Node.js 22 o superior, Android Studio y el SDK de Android. Después de instalar las dependencias y configurar `.env.local` con las variables públicas de Supabase:

```powershell
npm run android:sync
npm run android:open
```

En Android Studio, espera a que Gradle sincronice y ejecuta la app en un dispositivo o emulador. Repite `npm run android:sync` después de cambiar el juego web. La app y la web son despliegues separados.

Para habilitar los enlaces de acceso de Android, añade `com.bachenora.game://login-callback` en **Supabase → Authentication → URL Configuration → Redirect URLs**, además de las URL web existentes. El acceso móvil usa un código PKCE y debe completarse en la misma app que solicitó el correo. Comprueba el enlace real, la transferencia del invitado y el ranking en un dispositivo antes de publicar; la sesión y el récord local de la web no se copian solos a la app.

Para Play Store, crea la aplicación como juego gratuito en Play Console con el mismo identificador, completa la ficha y las declaraciones de privacidad, y genera un **Android App Bundle (AAB) firmado** desde Android Studio. Conserva la clave de firma de forma segura fuera del repositorio. Primero usa una pista de pruebas; las cuentas personales creadas después del 13 de noviembre de 2023 deben cumplir los requisitos de prueba cerrada de Google antes de solicitar acceso a producción. La app todavía no incorpora AdMob ni anuncios; intégralos y prueba sus requisitos y consentimiento antes de declararlos en Play Console.

### Consultar el uso (solo administrador)

Ejecuta en **SQL Editor** para ver los últimos 30 días, agrupados por fecha UTC:

```sql
select (started_at at time zone 'UTC')::date as dia,
  count(*) as partidas_iniciadas,
  count(*) filter (where ended_at is not null) as partidas_guardadas,
  count(*) filter (where guest) as partidas_invitado,
  count(distinct user_id) as identidades_activas,
  round((coalesce(sum(seconds), 0) / 60)::numeric, 1) as minutos_jugados,
  coalesce(sum(meters), 0) as metros
from public.game_runs
where started_at >= now() - interval '30 days'
group by 1 order by 1 desc;

select count(*) as cuentas_con_correo
from auth.users where not is_anonymous and email_confirmed_at is not null;
```

Los minutos y metros solo suman partidas con final guardado; no incluyen actividad que se cerró sin guardar. Para borrar los datos de un jugador, elimina su usuario desde **Authentication → Users**: los perfiles, partidas y récords se eliminan en cascada. Define una política de retención y limpieza de invitados antes de un lanzamiento público.

**Límite del ranking básico:** la base de datos verifica propiedad, final único, número de partidas por minuto y distancia máxima compatible con 63 m/s. No permite escribir directamente récords o partidas desde la API. Esto no es un sistema antitrampas: el juego corre en el cliente y un usuario puede falsificar resultados plausibles. No lo uses para premios o competiciones sin validación de juego en un servidor.

## Obstáculos y eventos

- **Tramos en reparación:** aparecen al azar y cierran un carril lateral completo durante 50–100 metros, a izquierda o derecha, dejando los otros dos carriles conectados. Incluyen barreras naranjas con flechas, conos, malla, cinta y trabajadores de obras municipales, con variantes de baches, socavón, inundación o desbordamiento. Todo el tramo es peligroso, no solo su entrada. Los carros y camiones evitan la obra con direccionales y pueden quedar accidentados si no tienen salida. Durante la obra se mantienen dos carriles transitables: no se generan otros peligros estáticos, intersecciones ni nuevos rebases; el tráfico normal aparece fuera del carril cerrado.

- Baches irregulares con escombros y variantes con agua; los gigantes abarcan dos carriles.
- Socavones: aparecen grietas antes de que se abra el hueco.
- La zona de choque de socavones y desbordamientos crece junto con su superficie visible; no ocupa el tamaño final mientras apenas se está formando. Los tiempos de aparición y los márgenes preventivos de maniobra de los rebases no cambian.
- Alcantarillas peligrosas: la tapa empieza a tambalearse cerca del carro antes de abrirse o desbordarse. Las alcantarillas que permanecen quietas son seguras y se pueden cruzar.
- Aguas negras: una alcantarilla desborda y el charco se extiende por dos carriles, con salpicaduras.
- El tipo y los carriles se eligen aleatoriamente. No hay avisos de peligro, marcas de ayuda ni indicaciones de carriles libres; debes observar la carretera y reaccionar a sus animaciones.
- Los obstáculos están separados para dejar tiempo de cambiar de carril, incluso a máxima velocidad. Las grietas y tapas cerradas todavía no provocan una colisión.
- La velocidad aumenta con el recorrido hasta alcanzar su límite a los 1,900 metros. La frecuencia de objetos sube progresivamente de uno cada 1.9 segundos a uno cada 1.15 segundos, sin aumentar indefinidamente.
- Los socavones empiezan a agrietarse a menos de un segundo de llegar al carro; las tapas peligrosas comienzan a moverse aproximadamente 1.25 segundos antes. No hay avisos en pantalla.
- **Lluvia:** aparece aleatoriamente, oscurece el cielo y dura entre 10 y 32 segundos según el tiempo de partida. Durante ella aumentan los charcos, los socavones inundados y los desbordamientos. Los charcos sin burbujas son transitables; los que burbujean esconden un bache mortal. También hay carros atrapados que debes esquivar.
- **Carros atrapados:** también aparecen en clima seco, hundidos en baches y echando humo; durante la lluvia se quedan en charcos.
- **Meme de la inundación:** en cada lluvia se prioriza una camioneta negra inundada con un personaje de blusa roja, siempre que la partida continúe hasta encontrarla. Al acercarte, gesticula y reproduce al azar uno de los dos audios seleccionados. Aparece una sola vez por lluvia, ocupa un carril y debes esquivarla. El inicio de la lluvia espera a que pase cualquier cruce con tráfico activo para respetar el espacio de reacción.
- **Rebases:** en cualquier clima pueden acercarse carros desde atrás. Su claxon y las luces reflejadas sobre el carril permiten apartarte antes de que pasen. Si desactivas los efectos no sonará el claxon, pero las luces permanecen. Se reserva un carril de escape para evitar bloqueos completos. Los carros intentan esquivar obstáculos visibles sin invadir tu carril mientras pasan; si el peligro está demasiado cerca o no pueden desviarse, chocan y quedan como obstáculos detenidos que echan humo.
- **Camiones urbanos:** aparecen tanto como tráfico que adelantas como en rebases, con carrocerías rojo/blanco, naranja/blanco y turquesa inspiradas en las referencias. Sus hitboxes y maniobras consideran su mayor longitud y mantienen el margen de tolerancia.
- **Direccionales:** algunos autos y camiones intentan acercarse un carril hacia el tuyo. Señalan durante un segundo y después se desplazan, como máximo una vez por vehículo. Cancelan si la ruta está bloqueada o compromete un carril reservado. Los que rebasan solo lo intentan después de pasar; tras completar la maniobra bajan la velocidad para que puedas adelantarlos. Acelerar también reduce la velocidad relativa con la que te alcanzan.
- **Semáforos:** aparecen verdes desde el horizonte y pasan a amarillo intermitente antes del rojo. Su reloj no se acelera con tu carro: el acelerón permite cruzar a tiempo. La infracción se decide por el color en el instante de cruzar la línea; un rojo posterior al cruce no te penaliza.
- **Intersecciones:** algunas tienen carros o camiones cruzando de lado. Se ven con anticipación y se evita generar nuevos obstáculos o rebases mientras te aproximas al cruce.
- **Puente 2010:** aparece con mayor frecuencia y, en el 45 % de sus apariciones, se ve un camión estrellarse contra el barandal y quedar atorado arriba, inspirado en el suceso local. Es un evento de fondo: no cae ni bloquea los carriles inferiores. La cámara se abre un poco para mostrarlo y el choque respeta la opción de efectos de sonido.
- **Persecución:** cruzar en rojo activa una patrulla durante hasta 10 segundos de juego y fuerza el acelerón mientras te persigue. La patrulla entra por un espacio libre, sigue tus cambios de carril y puede chocar con los mismos peligros, vehículos y tráfico de cruce que tú: si choca, deja de perseguirte y queda atrás echando humo. Si aguantas los 10 segundos, aparece una batería baja parpadeante sobre la patrulla mientras se detiene. En ambos casos termina la sirena y vuelve la música normal; después puedes seguir jugando. Las SUV tienen variantes claras y oscuras, franjas azul oscuro, defensa frontal y luces rojas/azules, sin nombres, marcas ni emblemas oficiales. La pausa congela la persecución y el menú y los reinicios cancelan el evento.
- En el 35 % de los rebases suena además una de sus dos voces exclusivas al azar, 1.6 segundos después del claxon para no tapar el aviso. Las voces de la señora inundada no se usan en rebases. Las voces pendientes se cancelan al volver al menú, terminar la partida o retirar su vehículo.

## Audio

La radio combina la melodía original de Web Audio con dos pistas MP3: la polca instrumental de inspiración regional y Driving. Durante las persecuciones suena la pista orquestal de peligro, independientemente de la estación; al terminar vuelve la estación seleccionada. Cambiar la radio durante una persecución no interrumpe su música. La lluvia, la sirena policial, el claxon, los choques, el movimiento de tapas y los derrumbes de socavones usan grabaciones locales en `assets/audio`; la lluvia y la sirena se reproducen como bucles. Los golpes de baches y las salpicaduras siguen siendo sintetizados. El audio empieza al pulsar **Jugar**. La música, la lluvia, las sirenas y las voces se detienen al volver al menú o perder (el golpe final sí suena); el audio se suspende cuando ocultas la pestaña. **Música** controla las tres estaciones y la pista de peligro, mientras **Efectos de sonido** controla la sirena y los demás efectos independientemente.

La pista Regional tiene una ganancia propia para compensar el menor volumen de su grabación y equilibrarla con Driving, sin aumentar las otras estaciones ni los efectos.

Los efectos de vehículos y obstáculos siguen su posición con respecto al jugador: lejos suenan bajos, aumentan al acercarse y vuelven a bajar cuando quedan atrás. La variación se suaviza para evitar saltos de volumen. La música y la lluvia ambiental no dependen de un objeto de la carretera. Al retirar un objeto también se cancelan sus sonidos activos o pendientes.

### Fuentes y permisos del audio

- `regional-music.mp3`: [Double Polka, Kevin MacLeod (incompetech.com)](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100253), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), sin editar. Polca con acordeón, tuba y batería, usada para dar un aire regional; no se presenta como una canción tradicional sonorense. El crédito aparece en Configuración.
- `driving-music.mp3`: [Driving (remastered), jeffmatthews410](https://opengameart.org/content/driving-0), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), sin editar. Se reproduce de nuevo al terminar; el autor no garantiza un bucle perfecto. El crédito aparece en Configuración.
- `chase-music.mp3`: MP3 de presentación de [Determined Pursuit, Emma_MA](https://opengameart.org/content/determined-pursuit-epic-orchestra-loop), [CC0](https://creativecommons.org/publicdomain/zero/1.0/), sin editar. La reproducción comienza en el segundo 1 para omitir el silencio inicial.
- `police-siren.mp3`: [MISC_Police_Siren_Int_Onboard_002.wav, conleec](https://freesound.org/people/conleec/sounds/159752/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Versión MP3 de una grabación a bordo con sirena y motor reales, sin editar.
- `rain.mp3`: muestra `1.mp3` de [Rain (loopable), Ylmir](https://opengameart.org/content/rain-loopable), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Grabación real de lluvia, versión MP3 del autor.
- `horn.mp3`: [Car Horn Honk, Elena Teresa (etcd_09)](https://freesound.org/people/etcd_09/sounds/435497/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Grabación de claxon con Rode NTG3 y H4n, versión MP3 de Freesound sin edición; el crédito también aparece en Configuración.
- `crash.mp3`: [Car Crash, squareal](https://freesound.org/people/squareal/sounds/237375/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Foley de impacto metálico y cristales grabados, no un choque de personas filmado.
- `manhole-open.mp3` y `manhole-rattle.mp3`: [Manhole cover (SoundAction 156), alexarje](https://freesound.org/people/alexarje/sounds/863134/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Grabación real de una tapa de alcantarilla desplazándose; apertura de 1.5 segundos desde 2.3 y tambaleo de 0.32 segundos desde 3.21, con entrada y salida gradual. El crédito y la indicación de edición aparecen también en Configuración.
- `collapse.mp3`: [Bricks/Stones/Rocks/Gravel Falling, iwanPlays](https://freesound.org/people/iwanPlays/sounds/567249/), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Mezcla de grabaciones de piedras y escombros cayendo; versión MP3 de Freesound sin edición.
- `voice-5.mp3` y `voice-6.mp3`: copias sin editar del archivo de las 06:48:16 terminado en `(1)` y el otro archivo de las 06:48:16. Antes de publicarlas debes contar con los derechos o permisos necesarios. Las demás voces anteriores ya no se usan ni se incluyen en la compilación; los archivos originales permanecen intactos.
- `overtake-voice-1.mp3` y `overtake-voice-2.mp3`: copias sin editar de los archivos suministrados de las 06:39:00 y 06:39:57. Solo se usan en rebases, nunca para la señora. Requieren los derechos o permisos de uso correspondientes.

Ejecuta `npm test` para comprobar las colisiones, los eventos y la separación de obstáculos.

Para publicar el juego, ejecuta `npm run build` y publica el contenido de `dist` en un servidor de archivos estáticos. El récord se guarda por navegador y origen, por lo que puede ser diferente entre la versión local y la publicada.

El recorrido infinito mezcla curvas, arbolado y edificios con interpretaciones 3D de lugares de Hermosillo, que aparecen esporádicamente en orden aleatorio. El centro histórico reúne la Catedral, la Plaza Zaragoza y el Palacio de Gobierno en una sola escena. No reproduce su ubicación geográfica real ni incluye todavía niveles de calles específicas. Los modelos son estilizados y pueden mejorarse con referencias y modelos propios; si se usan recursos de bibliotecas, revisa siempre sus licencias.

La silueta de Sonora del menú es una versión simplificada del límite estatal de [Natural Earth](https://www.naturalearthdata.com/), cuyos datos son de [dominio público](https://www.naturalearthdata.com/about/terms-of-use/).
