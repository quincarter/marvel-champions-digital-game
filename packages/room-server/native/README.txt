MARVEL CHAMPIONS ROOM SERVER {{VERSION}}
Your own server for the game's online rooms, without Docker.

(Español más abajo.)

START IT
{{START_EN}}

The window shows three things to keep:
  - the password your players type
  - the admin panel's address on this computer: http://localhost:8788
  - at the first start, a one-time password for the panel's first owner, "admin"
Open the panel, sign in, choose your own password, then answer its questions.
Leave the window open while people play. Close it, or press Ctrl+C, to stop.

Your firewall may ask about "Node.js" at the first start: allow it on private
networks, or nobody else can reach the server.

YOUR DATA
It is not in this folder, so you can replace the folder with a newer version:
  {{DATA}}
To update, stop the server, unpack the new download and start that one.

FORGOT THE PANEL'S PASSWORD
Stop the server and run this in a terminal, in this folder:
  {{RESET}}

SETTINGS
The panel holds the ones most people need. PORT, HOST (an IP address),
ADMIN_PORT, DATA_DIR and the rest are environment variables. The full guide:
https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/self-hosted-room-server.md

----------------------------------------------------------------------------

SERVIDOR DE SALAS DE MARVEL CHAMPIONS {{VERSION}}
Tu propio servidor para las salas en línea del juego, sin Docker.

INICIARLO
{{START_ES}}

La ventana muestra tres cosas que debes guardar:
  - la contraseña que escriben tus jugadores
  - la dirección del panel de administración en este equipo: http://localhost:8788
  - en el primer inicio, una contraseña de un solo uso para el primer
    propietario del panel, "admin"
Abre el panel, inicia sesión, elige tu contraseña y responde a sus preguntas.
Deja la ventana abierta mientras se juega. Ciérrala o pulsa Ctrl+C para parar.

El cortafuegos puede preguntar por "Node.js" en el primer inicio: permítelo en
redes privadas o nadie más podrá llegar al servidor.

TUS DATOS
No están en esta carpeta, así que puedes cambiarla por una versión nueva:
  {{DATA}}
Para actualizar, para el servidor, descomprime la nueva descarga e inicia esa.

SI OLVIDAS LA CONTRASEÑA DEL PANEL
Para el servidor y ejecuta esto en una terminal, en esta carpeta:
  {{RESET}}

AJUSTES
El panel tiene los que casi todos necesitan. PORT, HOST (una dirección IP),
ADMIN_PORT, DATA_DIR y los demás son variables de entorno. La guía completa (en
inglés):
https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/self-hosted-room-server.md
