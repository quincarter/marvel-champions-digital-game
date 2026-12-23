import type { ServerPassVia } from "@mc/sync-worker/server-pass-protocol";
import type { Text } from "./index.js";
import { limitsIn } from "./rules-log.js";

const needs = {
  code: "También necesitas una cuenta o un código de recuperación. El juego te ayuda a conseguirlo al escribir la dirección.",
  account: "También necesitas una cuenta. Inicia sesión con el botón de perfil de la pantalla de título del juego.",
} satisfies Record<ServerPassVia, string>;

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export const es: Text = {
  nav: {
    label: "Administración",
    overview: "Resumen",
    people: "Personas",
    rooms: "Salas",
    network: "Red",
    content: "Contenido",
    admins: "Administradores",
    settings: "Ajustes",
    more: "Más",
  },
  skip: "Ir al contenido",
  signedInAs: (name) => `Sesión de ${name}`,
  role: { owner: "Propietario", moderator: "Moderador" },
  signOut: "Cerrar sesión",
  loading: "Cargando...",
  offline: "El servidor no responde. Esto es lo último que dijo; se sigue intentando.",
  noWorker: "El panel no pudo iniciarse. Recarga la página o prueba con un navegador más reciente.",
  missing: { title: "Aquí no hay nada", subtitle: "No hay ninguna página en esta dirección." },
  account: { title: "Más", subtitle: "Tu cuenta en este servidor." },
  signIn: {
    title: "Servidor de salas",
    intro: "Inicia sesión para gestionar este servidor de salas.",
    name: "Nombre de usuario",
    nameHelp: "¿Es la primera vez? Es admin.",
    password: "Contraseña",
    help: "La primera vez, usa la contraseña de un solo uso del registro del servidor.",
    button: "Iniciar sesión",
    lost: "¿Has perdido la contraseña?",
    lostHelp:
      "Ejecuta esto en la máquina del servidor, en la carpeta desde la que lo inicias. Muestra una contraseña nueva de un solo uso.",
    inWindows: "Con la descarga para Windows",
    inMac: "Con la descarga para macOS",
    inLinux: "Con la descarga para Linux",
    downloadHelp: "En una terminal, en la carpeta desde la que inicias el servidor.",
    inDocker: "Con Docker Compose",
    inNode: "Con Node",
    nodeHelp: "Usa la misma ruta a room-server.mjs y el mismo DATA_DIR que al iniciar el servidor.",
  },
  choose: {
    title: "Elige una contraseña",
    intro: "Pon tu propia contraseña para abrir el panel.",
    next: "Contraseña nueva",
    again: "Repite la contraseña nueva",
    help: "12 caracteres como mínimo. Unas cuantas palabras al azar van bien.",
    button: "Guardar y continuar",
  },
  setup: {
    steps: "Pasos de la configuración",
    step: {
      own: "Cuenta",
      name: "Nombre",
      network: "Red",
      password: "Acceso",
      join: "Quién entra",
      branding: "Hazlo tuyo",
      invite: "Invitar",
    },
    name: { title: "Ponle nombre al servidor", intro: "Los jugadores ven este nombre cuando añaden tu servidor." },
    network: { title: "Cómo llegan los jugadores", intro: "Puedes cambiarlo más tarde en Red." },
    password: {
      title: "Una contraseña para los jugadores",
      intro: "Nadie entra sin ella. Quédate con la que creó el servidor o escribe la tuya.",
    },
    join: { title: "Quién puede entrar", intro: "Elige qué necesitan los jugadores además de la contraseña." },
    branding: {
      title: "Hazlo tuyo",
      intro: "Opcional. Los jugadores ven tu logotipo y tu fondo en el vestíbulo. La mesa de juego se queda como está.",
    },
    invite: { title: "Invita a tus amigos", intro: "Envíales esto. Lo encontrarás de nuevo en Ajustes." },
    back: "Atrás",
    skip: "Omitir",
    next: "Continuar",
    finish: "Abrir el panel",
  },
  settings: {
    title: "Ajustes",
    subtitle: "Los cambios se aplican al momento, sin reiniciar.",
    server: "Este servidor",
    name: "Nombre del servidor",
    nameHelp: "Hasta 40 caracteres.",
    reach: "¿Quién se va a conectar?",
    reaches: {
      internet: { label: "Amigos por internet", detail: "Necesitas una dirección web con HTTPS." },
      home: {
        label: "Solo gente de mi red de casa",
        detail:
          "No hay que abrir nada en el router. Los jugadores usan la aplicación de escritorio con la dirección de casa del servidor.",
      },
    },
    reachHelp: "La web del juego y las aplicaciones de móvil solo se conectan por HTTPS, también en casa.",
    address: { internet: "Tu dirección web", home: "La dirección de casa del servidor" },
    addressHelp: {
      internet: "Por ejemplo, https://rooms.example.com. Puedes rellenarla más tarde.",
      home: "Por ejemplo, http://192.168.1.20:8787. Puedes rellenarla más tarde.",
    },
    addressContainer:
      'Por ejemplo, http://192.168.1.20:8787. En Docker, abre antes el puerto a tu red: publícalo como "8787:8787", sin 127.0.0.1.',
    addressFound: (addresses) => `Parece que esta máquina está en ${addresses}`,
    password: "Contraseña para los jugadores",
    passwordHelp:
      "8 caracteres como mínimo. Cuando la cambies, todos tendrán que escribir la nueva, también en mitad de una partida.",
    join: {
      label: "¿Quién puede entrar?",
      intro: "Todos necesitan un nombre, elijas lo que elijas. La contraseña también se pide.",
      options: {
        name: {
          label: "Cualquiera con un nombre",
          detail: "Lo más sencillo entre amigos. Solo se comprueba la contraseña.",
        },
        code: {
          label: "Cuenta o código de recuperación",
          detail:
            "Los jugadores demuestran que tienen una cosa o la otra. Así, un bloqueo también la cubre, no solo su dirección.",
        },
        account: { label: "Solo cuenta", detail: "Los jugadores tienen que iniciar sesión en una cuenta." },
      },
      help: "Las dos últimas piden al servicio oficial que confirme al jugador, así que tu servidor necesita internet. Si cambias esto, los jugadores que ya no lo cumplan tendrán que volver a entrar, también en mitad de una partida.",
      noService:
        "Este servidor no conoce la dirección del servicio oficial, así que las dos últimas no se pueden elegir. OFFICIAL_SERVICE_URL la define donde se inicia el servidor.",
    },
    locked: (variable) => `Lo fija ${variable} donde se inicia el servidor. Cámbialo allí.`,
    save: "Guardar cambios",
    saved: "Guardado.",
    networkNote: "Cómo llegan los jugadores a este servidor y quién puede encontrarlo está en Red.",
    networkLink: "Abrir Red",
  },
  branding: {
    title: "Personalización",
    logo: {
      title: "Logotipo",
      noun: "logotipo",
      help: "PNG, JPEG o WebP cuadrado, de hasta 20 MB. Se reduce para caber en 512 por 512.",
    },
    background: {
      title: "Fondo",
      noun: "fondo",
      help: "PNG, JPEG o WebP de hasta 20 MB. Se ve mejor a 1920 por 1080; uno mayor se reduce a ese tamaño.",
    },
    choose: "Elegir",
    replace: "Cambiar",
    remove: "Quitar",
    chooseNamed: (noun) => `Elegir ${noun}`,
    replaceNamed: (noun) => `Cambiar ${noun}`,
    removeNamed: (noun) => `Quitar ${noun}`,
    none: "Ninguno",
    saving: { logo: "Guardando el logotipo...", background: "Guardando el fondo..." },
    removing: { logo: "Quitando el logotipo...", background: "Quitando el fondo..." },
    saved: { logo: "Logotipo guardado.", background: "Fondo guardado." },
    removed: { logo: "Logotipo quitado.", background: "Fondo quitado." },
    note: "Sube solo imágenes que puedas usar. Cualquiera que llegue a este servidor puede verlas, haya iniciado sesión o no. Los jugadores pueden ocultar la imagen del servidor en sus propios ajustes.",
    problem: {
      "not-picture": "Eso no es una imagen PNG, JPEG o WebP.",
      "too-big": "Esa imagen es demasiado grande. Usa una de hasta 20 MB y unos 8000 por 6000 píxeles.",
      unreadable: "No se pudo leer la imagen. Prueba con otro archivo.",
      unsupported:
        "Este navegador no puede preparar imágenes. Usa una versión actual de Chrome, Edge, Firefox o Safari.",
      "still-too-large": "Esa imagen sigue siendo demasiado grande incluso reducida. Prueba con una más sencilla.",
      "upload-failed":
        "La imagen no llegó. Puede que el servidor la rechazara o que dejara de responder. Prueba con una más pequeña.",
      "server-too-large": "El servidor no acepta una imagen tan grande. Prueba con una más pequeña.",
    },
  },
  network: {
    title: "Red",
    subtitle: "Cómo llegan los jugadores a este servidor, desde casa y desde fuera.",
    address: "Dirección pública",
    on: "Sí",
    off: "No",
    test: {
      button: "Probar la dirección",
      again: "Probar otra vez",
      running: "Probando...",
      runningNote: "Probando la dirección. Puede tardar hasta 15 segundos.",
      noAddress: "Guarda primero una dirección. Después podrás probarla.",
      results: "Resultados",
      tested: (address, when) => `Se probó ${address}, ${when}`,
      marks: { ok: "Bien", check: "Revisar", failed: "Fallo", skipped: "Sin probar" },
      failedNoteDocker:
        "En Docker el servidor no ve tu red de casa desde dentro, así que un fallo aquí puede no significar nada.",
      failedNote:
        "El servidor lo probó desde dentro de tu red, y algunos routers no lo permiten. Prueba también la dirección desde un móvil con datos.",
      busy: "Ya hay una prueba en marcha. Espera un momento y vuelve a intentarlo.",
    },
    checks: {
      name: {
        ok: (to) => ({
          title: `El nombre apunta a ${to}`,
          detail: "Los dispositivos de los jugadores pueden encontrar esta dirección.",
        }),
        check: (to) => ({
          title: `El nombre apunta a ${to}`,
          detail: "Comprueba que es la de tu router o la de esta máquina.",
        }),
        failed: {
          title: "El nombre no lleva a ninguna parte",
          detail: "Revisa su registro DNS. Uno nuevo puede tardar un rato en extenderse.",
        },
        skipped: { title: "No se probó el nombre", detail: "" },
      },
      https: {
        ok: (until) => ({
          title: until === "" ? "HTTPS funciona" : `HTTPS funciona. El certificado es válido hasta el ${until}`,
          detail:
            "Los navegadores confían en él, así que la web del juego y las aplicaciones de móvil pueden conectarse.",
        }),
        check: (until) => ({
          title: `HTTPS funciona. El certificado caduca el ${until}`,
          detail: "Renuévalo pronto. Caddy y Cloudflare lo hacen solos.",
        }),
        failed: {
          title: "HTTPS no funciona en esta dirección",
          detail:
            "Falta el certificado, es incorrecto o no es de confianza. La web del juego y las aplicaciones de móvil necesitan HTTPS.",
        },
        skipped: { title: "No se probó HTTPS", detail: "Primero tiene que funcionar el nombre." },
      },
      server: {
        ok: { title: "Este servidor responde en esta dirección", detail: "" },
        check: { title: "Este servidor responde en esta dirección", detail: "" },
        failed: {
          title: "Nada responde en esta dirección",
          detail: "Comprueba que tu router o tu proxy la envía a esta máquina.",
        },
        other: {
          title: "Otra cosa responde en esta dirección",
          detail: "Respondió otro programa u otro servidor. Comprueba que tu router o tu proxy apunta aquí.",
        },
        skipped: { title: "No se probó el servidor", detail: "Primero tiene que funcionar HTTPS." },
      },
      live: {
        ok: { title: "Las conexiones en vivo llegan", detail: "Las salas pueden seguir abiertas en esta dirección." },
        check: { title: "Las conexiones en vivo llegan", detail: "" },
        failed: {
          title: "Las conexiones en vivo no llegan",
          detail:
            "La dirección responde, pero cierra o bloquea las conexiones en vivo. Permite WebSockets en tu proxy.",
        },
        skipped: { title: "No se probaron las conexiones en vivo", detail: "Primero tiene que responder el servidor." },
      },
      proxy: {
        ok: { title: "Detrás de un proxy está bien configurado", detail: "" },
        check: { title: "Detrás de un proxy está bien configurado", detail: "" },
        header: {
          title: "Tu proxy no dice quién se conecta",
          detail:
            "Haz que envíe la cabecera X-Forwarded-For y después activa Detrás de un proxy. Mientras tanto todos parecen la misma dirección, y bloquear a una persona bloquea a todos.",
        },
        on: {
          title: "Tu proxy oculta las direcciones de los jugadores. Activa Detrás de un proxy.",
          detail: "Mientras tanto todos parecen la misma dirección, y bloquear a una persona bloquea a todos.",
        },
        off: {
          title: "Detrás de un proxy está activado, pero la conexión llegó directa. Desactívalo.",
          detail: "Cualquiera que se conecte directamente podría hacerse pasar por cualquier dirección.",
        },
        failed: { title: "No se pudieron comprobar las direcciones de los jugadores", detail: "" },
        skipped: {
          title: "No se comprobaron las direcciones de los jugadores",
          detail: "Primero tienen que funcionar las conexiones en vivo.",
        },
      },
      port: (port) => ({
        title: `El puerto ${port} también responde aquí sin HTTPS`,
        detail:
          "El servidor solo puede probarlo desde dentro. Comprueba que tu router o tu cortafuegos lo mantiene cerrado; si no, la gente podría conectarse sin cifrado, contraseñas incluidas.",
      }),
    },
    access: {
      heading: "Preparar el acceso desde fuera",
      question: "¿Cómo entrarán los jugadores desde fuera?",
      options: {
        caddy: { label: "Caddy", detail: "Un servidor web pequeño que consigue el certificado HTTPS por ti." },
        tunnel: {
          label: "Cloudflare Tunnel",
          detail: "No hay que abrir nada en el router. Cloudflare se conecta contigo.",
        },
        home: {
          label: "Solo red de casa",
          detail: "Sin acceso desde fuera. Los jugadores tienen que estar en tu red.",
        },
      },
      proxyNext: "Cuando funcione y sea la única entrada, activa Detrás de un proxy en esta página.",
      caddy: {
        intro: (host) =>
          `Haz que ${host} apunte a la dirección pública de tu casa y redirige los puertos 80 y 443 del router a la máquina que ejecuta Caddy. Después añade esto a su Caddyfile.`,
        file: "Caddyfile",
        fileHelp: (port) =>
          `Es para un Caddy en el mismo archivo de Docker Compose. Si se ejecuta en la propia máquina, usa localhost:${port}.`,
      },
      tunnel: {
        intro: (target) =>
          `En el panel de Cloudflare, crea un túnel y añádele una aplicación publicada, con tu dominio y la URL de servicio ${target}. Después ejecuta el túnel junto a este servidor con este servicio.`,
        introHost: (target) =>
          `En el panel de Cloudflare, crea un túnel y añádele una aplicación publicada, con tu dominio y la URL de servicio ${target}. Después ejecuta el túnel en esta máquina con este comando.`,
        command: "Comando",
        file: "Servicio de Docker Compose",
        token:
          "Pon el token que te muestra Cloudflare en lugar de paste-your-token-here. Mantenlo en privado y no lo escribas nunca en este panel.",
      },
      home: {
        intro: "No hay que abrir nada en el router. Los jugadores de tu red se conectan directamente a esta máquina.",
        port: "Puerto de Docker Compose",
        portHelp: "Publica el puerto en tu red, sin 127.0.0.1.",
        address: "Dirección para los jugadores",
        addressHelp: "Los jugadores usan la aplicación de escritorio con esta dirección.",
      },
    },
    find: {
      heading: "Quién puede encontrarlo",
      label: "Lista En vivo",
      on: "Los anfitriones pueden listar sus salas para todos los que usen este servidor.",
      off: "Ninguna sala de este servidor está en la lista.",
      official: "Las salas de aquí nunca aparecen en la lista En vivo oficial.",
      home: {
        label: "Encontrar en la red de casa",
        on: "Los juegos de tu red muestran este servidor en Jugar en línea, en Partidas LAN. Sigue haciendo falta la contraseña.",
        off: "Los jugadores escriben la dirección de este servidor.",
        portTaken:
          "Todavía no: otro programa de este equipo usa el puerto UDP 47624, quizá una partida LAN. El servidor lo intenta de nuevo cada medio minuto.",
        docker: "Solo funciona en un servidor que se ejecuta sin Docker.",
        oneAddress: "Solo funciona si el servidor escucha en todas las redes. HOST indica una sola dirección.",
        reach: "Solo funciona con un servidor de tu red de casa. El tuyo no está configurado así.",
      },
    },
    connections: {
      heading: "Conexiones",
      proxy: "Detrás de un proxy",
      proxyHelp:
        "Actívalo solo cuando tu proxy sea la única entrada. Si no, cualquiera que se conecte directamente puede hacerse pasar por cualquier dirección.",
      origins: "Sitios web que pueden conectarse",
      originsDefault: "Los sitios y las aplicaciones del juego",
      originsSet: (origins) => `${origins} (lo fija ALLOWED_ORIGINS)`,
      panel: "Puerto del panel de administración",
      panelHelp:
        "Se fija en los ajustes de Docker o del servidor, no aquí. Lo mejor es entrar por una VPN, no desde internet.",
    },
  },
  invite: {
    title: "Invitar a jugadores",
    message: (name, address, password, desktopOnly, join = "name") =>
      [
        `Juega a Marvel Champions en mi servidor de salas, ${name}.`,
        "En el juego, abre Jugar en línea, pulsa Cambiar servidor y elige Personalizado. Después escribe:",
        ...(address === "" ? [] : [`Dirección: ${address}`]),
        `Contraseña: ${password}`,
        ...(join === "name" ? [] : [needs[join]]),
        ...(desktopOnly ? ["Solo funciona en la aplicación de escritorio del juego, en mi red de casa."] : []),
      ].join("\n"),
    noAddress:
      "Todavía falta la dirección. Los jugadores la necesitan para encontrar tu servidor: añádela y envía esto.",
    copy: "Copiar",
    copyNamed: (name) => `Copiar ${name}`,
    copied: "Copiado.",
  },
  error: {
    empty: "Rellena este campo.",
    wrong: "El nombre y la contraseña no coinciden.",
    tries: (minutes) => `Demasiados intentos. Espera ${count(minutes, "minuto", "minutos")} y prueba otra vez.`,
    busy: "El servidor está ocupado. Prueba otra vez en un momento.",
    tooShort: "Usa 12 caracteres como mínimo.",
    tooLong: "Usa 128 caracteres como máximo.",
    same: "Esa es la contraseña que te dieron. Elige otra.",
    nameLong: "Usa 40 caracteres como máximo.",
    welcomeLong: "Usa 280 caracteres como máximo.",
    tooManyMods: "Puedes elegir hasta 100 mods. Quita uno antes.",
    limitRange: (min, max) => `Usa un número entero de ${min} a ${max}.`,
    reach: "Elige primero quién se va a conectar. De eso depende cómo es la dirección.",
    address:
      "Los jugadores no pueden usar esa dirección. Por internet tiene que empezar por https:// y funcionar fuera de tu casa.",
    noService:
      "Este servidor no conoce la dirección del servicio oficial. Defínela con OFFICIAL_SERVICE_URL donde se inicia.",
    ownAddress: "Esa dirección solo funciona en esta máquina. Los jugadores necesitan la que tiene en tu red.",
    noPort: "Añade el puerto que publicaste en Docker, como en 192.168.1.20:8787.",
    joinShort: "Usa 8 caracteres como mínimo.",
    differ: "Las dos contraseñas no son iguales.",
    gone: "Eso ya no está.",
    noAddress: "Acaba de irse, así que no hay ninguna dirección que bloquear.",
    roomPasswordLong: "Usa 64 caracteres como máximo.",
    roomPasswordBlank: "Escribe una contraseña con al menos un carácter visible.",
    roomPasswordBad: "Esa contraseña tiene caracteres que no se pueden usar. Prueba con otra.",
    noCode: "Solo una sala con código puede tener nombre o contraseña.",
    offline: "El servidor no responde. Comprueba que está en marcha y prueba otra vez.",
    server: "Algo ha fallado en el servidor. Su registro dice más.",
    lastOwner: "Tiene que haber un propietario que pueda iniciar sesión. Antes haz propietario a otra persona.",
    badName: "Usa de 2 a 32 letras, cifras, puntos, guiones o guiones bajos, empezando por una letra o una cifra.",
    nameTaken: "Ya hay un administrador con ese nombre.",
    wrongCurrent: "Esa no es tu contraseña actual.",
    sameCurrent: "Esa es tu contraseña actual. Elige otra.",
  },
  content: {
    title: "Contenido",
    subtitle: "Lo que guarda este servidor y lo que ven los jugadores al entrar.",
    welcome: {
      heading: "Mensaje de bienvenida",
      label: "Se muestra cuando alguien entra en una sala",
      help: "Hasta 280 caracteres. Los jugadores lo ven una vez, en el chat de la sala.",
      save: "Guardar mensaje",
      saved: "Mensaje guardado.",
      removed: "Mensaje quitado.",
    },
    mods: {
      heading: "Mods en las salas",
      label: "¿Qué mods puede permitir un anfitrión?",
      options: {
        any: { label: "Cualquier mod", detail: "Los anfitriones eligen libremente." },
        chosen: { label: "Solo los mods que yo elija", detail: "Los anfitriones eligen de tu lista." },
        none: { label: "Ningún mod", detail: "Todas las salas juegan con el contenido propio del juego." },
      },
      note: "Esto limita lo que puede elegir un anfitrión. Los mods se siguen descargando de la tienda de mods, no de este servidor. Las salas ya abiertas conservan los mods que tienen.",
      chosen: "Tu lista",
      empty: "Todavía no hay nada, así que los anfitriones no pueden permitir ningún mod.",
      by: (creator) => `De ${creator}`,
      byId: "No está en la tienda de mods. Añadido por su ID.",
      brings: (names, count) =>
        count === 1 ? `Añade también ${names}, que necesita` : `Añade también los ${count} mods que necesita`,
      lacks: (names) => `Necesita mods que no están en tu lista: ${names}`,
      remove: "Quitar",
      removeName: (name) => `Quitar ${name}`,
      find: "Busca un mod por nombre o ID",
      clear: "Borrar la búsqueda",
      add: "Añadir",
      addName: (name) => `Añadir ${name}`,
      loading: "Leyendo la tienda de mods...",
      away: "El servidor no puede leer la tienda de mods ahora mismo. Escribe el ID exacto de un mod para añadirlo.",
      none: "No hay ningún mod así. Puedes escribir el ID exacto de un mod para añadirlo.",
      all: "Todos los mods de la tienda están en tu lista.",
      more: (n) => `${count(n, "mod más", "mods más")}. Busca para encontrar el que quieres.`,
    },
    rooms: {
      heading: "Salas guardadas",
      none: "No hay ninguna sala guardada.",
      failed: "Ahora mismo no se puede mostrar lo que guarda este servidor. Puede que su registro diga por qué.",
      lastUsed: "Último uso",
      now: "Ahora",
      size: "Tamaño",
      actions: "Acciones",
      open: "Abrir",
      openNamed: (room) => `Abrir ${room}`,
      unreadable: "Sala dañada",
      unreadableHelp: "Sus datos no se pueden leer, así que no está en ninguna copia.",
      note: "Una sala se borra de este servidor cuando se cierra.",
    },
    backups: {
      heading: "Copias de seguridad",
      daily: "Hacer una copia cada día",
      dailyOn: (time, keep) =>
        `A las ${time}, si hay alguna sala abierta. Se ${keep === 1 ? "guarda la última" : `guardan las últimas ${keep}`}.`,
      dailyOff: "Desactivado. Solo se hacen copias cuando las pides.",
      keep: "Copias que se guardan",
      keepDetail: "Las diarias y las tuyas juntas. Una copia nueva quita las más antiguas que pasen de este número.",
      save: "Guardar",
      leftOut: (names) =>
        `La última copia no incluye ${names}: sus datos están dañados, así que una restauración no los recuperaría.`,
      failed: (when, why) => `La copia diaria falló (${when}). ${why}`,
      none: "Todavía no hay copias.",
      unavailable: "El servidor no puede usar su carpeta de copias. Su registro dice por qué.",
      saved: "Guardada",
      download: "Descargar",
      downloadNamed: (when) => `Descargar la copia (${when})`,
      now: "Hacer una copia ahora",
      restore: "Restaurar desde un archivo",
      file: "Archivo de la copia",
      making: "Haciendo la copia...",
      reading: "Comprobando el archivo...",
      note: "Las copias contienen las salas y su chat. Los administradores y sus contraseñas no están en ellas. La contraseña de una sala va con ella, pero ahí no se puede leer.",
    },
    backedUp: "La copia de las salas está hecha.",
    problem: {
      "no-rooms": "No hay ninguna sala abierta, así que no hay nada que copiar.",
      "all-damaged": "Los datos de todas las salas abiertas están dañados, así que no hay nada que copiar.",
      "no-space": "El disco del servidor está casi lleno. Haz sitio o guarda menos copias, y prueba otra vez.",
      failed: "El registro del servidor dice más.",
      busy: "Ya se está haciendo o leyendo una copia. Prueba otra vez en un momento.",
      "not-a-backup": "Ese archivo no es una copia de un servidor de salas.",
      "newer-backup": "Esa copia es de una versión más nueva del servidor. Actualiza este primero.",
      damaged: "Esa copia está dañada o incompleta. Prueba a descargarla o copiarla otra vez.",
      "upload-failed": "El archivo no llegó al servidor. Prueba otra vez.",
    },
    restore: {
      title: "¿Reemplazar todas las salas?",
      holds: (when, rooms) => `La copia (${when}) contiene ${count(rooms, "sala", "salas")}.`,
      elsewhere:
        "Es de otro servidor. Los anfitriones y los jugadores solo recuperan su sitio si este servidor tiene la dirección que tenía aquel. El sitio de un anfitrión se guarda 12 horas desde la última vez que jugó.",
      erases: (rooms, names) =>
        rooms === 1
          ? `La única sala que hay ahora en este servidor se borra para siempre, con su partida y su chat: ${names}.`
          : `Las ${rooms} salas que hay ahora en este servidor se borran para siempre, con sus partidas y su chat: ${names}.`,
      erasesNone: "Ahora no hay ninguna sala en este servidor, así que no se borra nada.",
      more: (rooms) => `${rooms} más`,
      unreadable: "una sala dañada",
      cutOff:
        "Se corta la conexión de todos, y solo pueden volver a una sala que esté en la copia. Una partida que el anfitrión aún tenga abierta sigue desde el punto que tenga en su dispositivo.",
      button: "Reemplazar todas las salas",
      done: (when) => `Las salas vuelven a estar como estaban (${when}).`,
      changed: "Mientras tanto se ha abierto otra sala. Vuelve a leer la lista antes de seguir.",
      over: "El servidor ya no tiene preparado ese archivo. Cierra esto y elígelo otra vez.",
    },
  },
  admins: {
    title: "Administradores",
    subtitle: "Personas que pueden iniciar sesión en este panel.",
    add: "Añadir administrador",
    user: "Usuario",
    role: "Rol",
    lastSignIn: "Último inicio de sesión",
    actions: "Acciones",
    you: "Tú",
    notYet: "Aún no ha iniciado sesión",
    off: "Desactivado",
    now: "Ahora",
    never: "Nunca",
    changePassword: "Cambiar contraseña",
    reset: "Restablecer contraseña",
    resetName: (name) => `Restablecer la contraseña de ${name}`,
    oneTime: "Nueva contraseña de un solo uso",
    oneTimeName: (name) => `Nueva contraseña de un solo uso para ${name}`,
    turnOff: "Desactivar",
    turnOffName: (name) => `Desactivar a ${name}`,
    turnOn: "Activar",
    turnOnName: (name) => `Activar a ${name}`,
    makeOwner: "Hacer propietario",
    makeOwnerName: (name) => `Hacer propietario a ${name}`,
    makeModerator: "Hacer moderador",
    makeModeratorName: (name) => `Hacer moderador a ${name}`,
    remove: "Quitar",
    removeName: (name) => `Quitar a ${name}`,
    passwordChanged: "Contraseña cambiada.",
    roles: {
      heading: "Qué puede hacer cada rol",
      action: "Acción",
      yes: "Sí",
      no: "No",
      see: "Ver personas y salas",
      block: "Expulsar y bloquear personas",
      chat: "Leer y borrar el chat",
      rooms: "Cerrar y borrar salas",
      settings: "Cambiar la red, el contenido y los ajustes del servidor",
      admins: "Añadir y quitar administradores",
    },
    log: {
      heading: "Registro de administración",
      kept: "Se guarda 90 días",
    },
    addDialog: {
      title: "Añadir un administrador",
      body: "Recibe una contraseña de un solo uso y elige la suya al iniciar sesión por primera vez.",
      name: "Nombre de usuario",
      nameHelp: "De 2 a 32 letras minúsculas, cifras, puntos, guiones o guiones bajos, empezando por letra o cifra.",
      role: "Rol",
      moderator: "Se ocupa de las personas y las salas.",
      owner: "Además puede cambiar el servidor y sus administradores.",
      button: "Añadir administrador",
    },
    secret: {
      title: (name) => `Contraseña de un solo uso para ${name}`,
      added: (name) => `Se ha añadido a ${name}.`,
      body: "Solo se muestra una vez. Envíasela: tiene que elegir la suya la primera vez que inicie sesión.",
      label: "Contraseña de un solo uso",
      done: "Listo",
    },
    own: {
      title: "Cambia tu contraseña",
      body: "Se cierra tu sesión en los demás sitios donde esté abierta.",
      current: "Contraseña actual",
      button: "Cambiar contraseña",
    },
    resetDialog: {
      title: (name) => `¿Restablecer la contraseña de ${name}?`,
      oneTimeTitle: (name) => `¿Nueva contraseña de un solo uso para ${name}?`,
      body: "Su contraseña deja de funcionar y se cierra su sesión. Recibirás una de un solo uso para enviársela.",
    },
    removeDialog: {
      title: (name) => `¿Quitar a ${name}?`,
      body: "Se cierra su sesión y no podrá volver a iniciarla. El registro conserva lo que hizo.",
      button: (name) => `Quitar a ${name}`,
    },
    turnOffDialog: {
      title: (name) => `¿Desactivar a ${name}?`,
      body: "Se cierra su sesión y no podrá iniciarla hasta que vuelvas a activarlo.",
      button: (name) => `Desactivar a ${name}`,
    },
  },
  duration: (days, hours, minutes) =>
    days > 0
      ? `${days} d ${hours} h`
      : hours > 0
        ? `${hours} h ${minutes} min`
        : minutes > 0
          ? `${minutes} min`
          : "< 1 min",
  since: (when) => `Desde: ${when}`,
  today: (time) => `Hoy, ${time}`,
  yesterday: (time) => `Ayer, ${time}`,
  updates: {
    heading: "Actualizaciones",
    running: "Versión en marcha",
    check: "Avisarme cuando salga una versión nueva",
    on: "El Resumen avisa a los propietarios cuando la hay. Nada se instala solo.",
    off: "El servidor no busca versiones nuevas.",
    asks: "Pregunta a GitHub cada 12 horas y no envía nada sobre tu servidor ni sus jugadores.",
    notRelease: "Esta no es una versión publicada, así que no busca otras más nuevas.",
    out: (version) => `Ya está la versión ${version}`,
    runs: (version) => `Este servidor usa la ${version}.`,
    command: "Para actualizar, ejecuta esto en la carpeta de tu docker-compose.yml",
    commandHelp:
      "Las salas se conservan y los jugadores se vuelven a conectar. Si tu archivo indica una versión en vez de latest, cámbiala allí antes. ¿Lo iniciaste con docker run? Descarga la imagen, borra el contenedor y vuelve a ejecutar tu línea de docker run.",
    download:
      "Para actualizar, detén el servidor, descarga el nuevo servidor de salas desde la página enlazada aquí, descomprímelo e inicia ese. Se conservan los ajustes y las salas.",
    noCommand:
      "Para actualizar, compila la versión nueva como compilaste esta y vuelve a iniciarla con la misma carpeta de datos.",
    notes: (version) => `Novedades de la ${version}`,
  },
  overview: {
    title: "Resumen",
    subtitle: "Todo está en marcha.",
    people: "Personas en salas",
    peopleDetail: (seated, watching) => `${seated} con asiento, ${watching} mirando`,
    rooms: "Salas abiertas",
    roomsDetail: (playing, lobby) => `${playing} jugando, ${lobby} en espera`,
    uptime: "Tiempo en marcha",
    version: "Versión",
    connections: (n) => count(n, "conexión abierta", "conexiones abiertas"),
    allRooms: "Todas las salas",
    activity: "Actividad de administración",
    noActivity: "Nada todavía.",
  },
  activity: { when: "Cuándo", who: "Quién", what: "Qué" },
  action: {
    "sign-in": () => "Inició sesión",
    "change-password": () => "Eligió una contraseña nueva",
    "add-user": (target) => `Añadió a ${target}`,
    "change-role": (target) => `Cambió el rol de ${target}`,
    "turn-off-user": (target) => `Desactivó a ${target}`,
    "turn-on-user": (target) => `Activó a ${target}`,
    "reset-password": (target) => `Restableció la contraseña de ${target}`,
    "remove-user": (target) => `Quitó a ${target}`,
    "rename-server": (target) => `Llamó al servidor ${target}`,
    "change-network": () => "Cambió cómo llegan los jugadores al servidor",
    "change-live-list": () => "Cambió la lista En vivo",
    "change-findable": () => "Cambió Encontrar en la red de casa",
    "change-proxy": () => "Cambió Detrás de un proxy",
    "change-update-check": (target) =>
      target === "on" ? "Activó los avisos de actualización" : "Desactivó los avisos de actualización",
    "change-join-password": () => "Cambió la contraseña de los jugadores",
    "change-who-can-join": () => "Cambió quién puede entrar",
    "remove-person": (target) => `Echó a ${target}`,
    "block-from-room": (target) => `Bloqueó a ${target} en la sala`,
    "block-from-server": (target) => `Bloqueó a ${target} en el servidor`,
    unblock: (target) => `Desbloqueó a ${target}`,
    "remove-chat-line": (target) => `Quitó un mensaje de ${target}`,
    "close-room": (target) => `Cerró la sala ${target}`,
    "rename-room": (target) => `Cambió el nombre de la sala ${target}`,
    "set-room-password": (target) => `Puso contraseña a la sala ${target}`,
    "remove-room-password": (target) => `Quitó la contraseña de la sala ${target}`,
    // El servidor registra "on" u "off".
    // ...o los números con que se guardó ("maxRoomParticipants=30 roomsPerIpPerDay=50").
    "change-room-rules": (target): string => {
      if (target === "on") return "Hizo obligatoria la contraseña en las salas nuevas";
      if (target === "off") return "Hizo opcional la contraseña en las salas nuevas";
      const said = limitsIn(target).map(([key, n]) => {
        const shown = n.toLocaleString("es");
        return key === "maxRoomParticipants"
          ? `${shown} personas por sala`
          : key === "roomsPerIpPerDay"
            ? `${shown} salas al día por red`
            : `${shown} consultas de código de sala por hora y red`;
      });
      return said.length > 0
        ? `Cambió las reglas de las salas nuevas: ${said.join(", ")}`
        : "Cambió las reglas de las salas nuevas";
    },
    "change-welcome": () => "Cambió el mensaje de bienvenida",
    "remove-welcome": () => "Quitó el mensaje de bienvenida",
    "change-room-mods": (target) =>
      target === "none"
        ? "No permitió ningún mod en las salas"
        : target === "chosen"
          ? "Cambió los mods permitidos en las salas"
          : "Permitió cualquier mod en las salas",
    "set-logo": () => "Cambió el logotipo",
    "set-background": () => "Cambió el fondo",
    "remove-logo": () => "Quitó el logotipo",
    "remove-background": () => "Quitó el fondo",
    "back-up": () => "Hizo una copia de las salas",
    "download-backup": () => "Descargó una copia de seguridad",
    "restore-backup": () => "Reemplazó todas las salas con una copia",
    "change-backups": (target): string => {
      const keep = /keep=(\d+)/.exec(target)?.[1];
      const daily = /daily=on/.test(target) ? "cada día" : "solo si se piden";
      return keep ? `Ajustó las copias: ${daily}, se guardan ${keep}` : "Cambió las copias de seguridad";
    },
  },
  rooms: {
    title: "Salas",
    subtitle: (open) =>
      `${count(open, "abierta", "abiertas")} ahora. Una sala se cierra sola 12 horas después de la última actividad de su anfitrión.`,
    none: "No hay salas abiertas.",
    room: "Sala",
    scenario: "Escenario",
    host: "Anfitrión",
    people: "Personas",
    state: "Estado",
    openFor: "Abierta desde hace",
    access: "Acceso",
    seated: (taken, seats) => `${taken} de ${seats} con asiento`,
    watching: (n) => `${n} mirando`,
    lookingFor: (n) => (n === 1 ? "Falta 1 persona" : `Faltan ${n} personas`),
    full: "Completa",
    watchRoom: "Sala para mirar",
    noScenario: "Sin elegir",
    scenarioUnknown: "Desconocido",
    noHost: "Ausente",
    listed: "Visible en En vivo",
    listedLocked: "Visible en En vivo, con contraseña",
    codeOnly: "Solo con código",
    codeAndPassword: "Código y contraseña",
    locked: "Contraseña",
    hostsRoom: (host) => `Sala de ${host}`,
    rules: {
      heading: "Reglas de las salas nuevas",
      note: "Las salas ya abiertas conservan las suyas",
      needPassword: "Todas las salas de juego necesitan contraseña",
      needPasswordDetail:
        "El anfitrión elige la contraseña al abrir una sala de juego. Las salas que solo transmiten una partida a espectadores no están incluidas.",
      limits: {
        maxRoomParticipants: {
          label: "Personas en una sala",
          detail: (standard, min, max) =>
            `Por defecto ${standard}, de ${min} a ${max}. Una sala ya abierta conserva su número hasta que se reinicia el servidor.`,
        },
        roomsPerIpPerDay: {
          label: "Salas que una red puede abrir al día",
          detail: (standard, min, max) =>
            `Por defecto ${standard}, de ${min} a ${max}. Vale desde la próxima sala que se abra.`,
        },
        roomLookupsPerIpPerHour: {
          label: "Consultas de código de sala por red y hora",
          detail: (standard, min, max) =>
            `Por defecto ${standard}, de ${min} a ${max}. Vale desde la próxima consulta.`,
        },
      },
      save: "Guardar reglas",
      saved: "Reglas guardadas.",
    },
    states: { lobby: "En espera", playing: "Jugando", ended: "Terminada" },
  },
  room: {
    closed: "Esta sala se ha cerrado.",
    people: "Personas",
    noPeople: "No hay nadie conectado ahora mismo.",
    about: "Sobre esta sala",
    hostActive: "Última actividad del anfitrión",
    ago: (duration) => `Hace ${duration}`,
    justNow: "Ahora mismo",
    mode: "Modo",
    modes: { standard: "Estándar", epic: "Multijugador épico", competitive: "Competitivo" },
    rules: "Reglas",
    playModes: { strict: "Reglas estrictas", host: "Control del anfitrión" },
    back: "Todas las salas",
    closeHeading: "Cerrar esta sala",
    closeNote:
      "Termina la sala y borra del servidor su registro de partida y su chat. Cada jugador conserva la partida como guardado de un jugador.",
    close: "Cerrar y borrar",
    nameHeading: "Nombre",
    nameNote:
      "Los jugadores ven el nombre en la sala de espera y en En vivo, junto al código. Solo una sala con código puede tenerlo.",
    nameLabel: "Nombre de la sala",
    nameHelp: "Hasta 40 caracteres. Déjalo vacío para no poner ninguno.",
    saveName: "Guardar nombre",
    removeName: "Quitar nombre",
    nameSaved: "Nombre guardado.",
    nameRemoved: "Nombre quitado.",
    passwordHeading: "Contraseña",
    passwordOpen: "Entra cualquiera que tenga el código",
    passwordAsked: "Para entrar hay que escribir una contraseña",
    passwordNote: "El anfitrión también puede cambiarla en la sala de espera. Quien ya está en la sala se queda.",
    passwordLabel: "Contraseña de la sala",
    passwordHelp: "Hasta 64 caracteres. Dísela tú a tus jugadores.",
    setPassword: "Poner contraseña",
    changePassword: "Cambiar contraseña",
    removePassword: "Quitar contraseña",
    passwordSaved: "Contraseña guardada.",
    passwordRemoved: "Contraseña quitada.",
  },
  chat: {
    title: "Chat",
    last: (lines) => `Últimos ${lines} mensajes`,
    empty: "Nadie ha dicho nada.",
    note: "La sala de espera avisa a los jugadores de que los administradores de este servidor pueden leer el chat.",
    remove: (name) => `Quitar este mensaje de ${name}`,
    removedBy: (admin) => `Quitado por ${admin}`,
  },
  dialog: {
    cancel: "Cancelar",
    removeTitle: (name) => `¿Echar a ${name}?`,
    remove: (name) => `Echar a ${name}`,
    removeSeated: (name, seat) => `${name} sale de la sala y el asiento ${seat} queda libre para otra persona.`,
    removeWatching: (name) => `${name} sale de la sala.`,
    removeAway: (name, seat) => `${name} no está en línea. El asiento ${seat} queda libre para otra persona.`,
    removeHost: (name) =>
      `${name} es el anfitrión de esta sala, así que se cierra para todos. Cada jugador conserva la partida como guardado de un jugador.`,
    removeTableHost: (name) =>
      `${name} es el anfitrión de una de las mesas de esta sala. Si su partida ya ha empezado, no podrá seguir, aunque vuelva.`,
    blockRoom: (name) => `No dejar que ${name} vuelva a esta sala`,
    blockServer: (name) => `Bloquear también a ${name} en este servidor`,
    viaCode: (name) =>
      `${name} entró con un código de recuperación. El bloqueo también cubre ese código, desde cualquier dirección.`,
    viaAccount: (name) =>
      `${name} entró con una cuenta. El bloqueo también cubre esa cuenta, desde cualquier dirección.`,
    shared: (others) =>
      `Esto también deja fuera a ${count(others, "persona más", "personas más")} con la misma dirección.`,
    sharedHosts: (names, hosts) =>
      hosts === 1
        ? `${names} es el anfitrión de una partida, que se detiene hasta que desbloquees la dirección.`
        : `${names} son anfitriones de partidas, que se detienen hasta que desbloquees la dirección.`,
    sharedByAll:
      "Todos aquí tienen la misma dirección, así que esto los deja fuera a todos. Si el servidor está detrás de un proxy o un túnel, configura antes TRUST_PROXY.",
    closeTitle: (room) => `¿Cerrar ${room}?`,
    closeBody:
      "La sala termina para todos los que están en ella, y su registro de partida y su chat se borran del servidor. Cada jugador conserva la partida como guardado de un jugador.",
    close: "Cerrar y borrar",
  },
  blocked: {
    title: "Personas bloqueadas",
    none: "No hay nadie bloqueado.",
    note: "Bloquear una dirección también bloquea a todos los demás de esa red, como el resto de una casa. Un bloqueo también cubre la cuenta o el código de recuperación con el que entró el jugador. Aun así podría crear otro y entrar desde otra dirección; una contraseña nueva lo impide.",
    via: { code: "Código de recuperación", account: "Cuenta" },
    name: "Nombre",
    what: "Bloqueo",
    by: "Quién lo bloqueó",
    when: "Cuándo",
    server: "Todo el servidor",
    room: (code) => `Sala ${code}`,
    unblock: "Desbloquear",
    unblockName: (name) => `Desbloquear a ${name}`,
  },
  people: {
    title: "Personas",
    subtitle: (people, rooms) => `${count(people, "persona", "personas")} en ${count(rooms, "sala", "salas")}.`,
    find: "Buscar a una persona",
    clear: "Borrar la búsqueda",
    filters: "Mostrar",
    filter: {
      all: (n) => `Todas ${n}`,
      seated: (n) => `Con asiento ${n}`,
      watching: (n) => `Mirando ${n}`,
    },
    none: "No hay nadie en una sala ahora mismo.",
    noMatch: "Nadie coincide.",
    note: "Cada persona elige su nombre, así que dos pueden usar el mismo. Las direcciones IP solo se guardan mientras alguien está conectado o bloqueado.",
    actions: "Acciones",
    remove: "Echar",
    removeName: (name) => `Echar a ${name}`,
    block: "Bloquear",
    blockName: (name) => `Bloquear a ${name}`,
    name: "Nombre",
    device: "Dispositivo",
    game: "Juego",
    ping: "Ping",
    address: "Dirección IP",
    via: { code: "Código de recuperación", account: "Cuenta" },
    room: "Sala",
    noName: "Sin nombre",
    away: "Sin conexión",
    unknown: "Desconocido",
    ms: (ms) => `${ms} ms`,
    slow: (ms) => `${ms} ms, lento`,
    seat: (n) => `Asiento ${n}`,
    seatHost: (n) => `Asiento ${n}, anfitrión`,
    hostOnly: "Anfitrión",
    watching: "Mirando",
  },
  platform: { web: "Web", windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" },
  form: { desktop: "escritorio", tablet: "tableta", phone: "móvil" },
};
