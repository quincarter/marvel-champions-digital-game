## Which download do I need? · ¿Qué descarga necesito?

One download for every language. The first time the game starts, you pick English or Spanish and it downloads the card
pictures in that language, the music and the art (about 1.4 GB, once; music and art are optional). After that it plays
fully offline. Updates are small and keep what you downloaded.

Una sola descarga para todos los idiomas. La primera vez que abres el juego eliges inglés o español y descarga las
imágenes de las cartas en ese idioma, la música y el arte (unos 1,4 GB, una sola vez; la música y el arte son
opcionales). Después se juega sin conexión. Las actualizaciones son pequeñas y conservan lo que descargaste.

| Your device · Tu dispositivo                                 | Download · Descarga                                                                                                                                  |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows (most players · la mayoría)                          | `MarvelChampions-VERSION-Windows-x64-Setup.exe`: for your user account, no admin rights · para tu usuario, sin permisos de administrador             |
| Windows (every user on the PC · todos los usuarios del PC)   | `MarvelChampions-VERSION-Windows-x64-AllUsers.msi`: under Program Files, needs admin rights · en Archivos de programa, con permisos de administrador |
| Mac with an Apple chip (M1 or later) · Mac con chip Apple    | `MarvelChampions-VERSION-macOS-AppleSilicon-arm64.dmg`                                                                                               |
| Mac with an Intel processor · Mac con procesador Intel       | `MarvelChampions-VERSION-macOS-Intel-x64.dmg`                                                                                                        |
| Linux: Ubuntu, Debian, Mint, Pop!_OS                         | `MarvelChampions-VERSION-Linux-x64.deb`                                                                                                              |
| Linux: Fedora, RHEL, openSUSE                                | `MarvelChampions-VERSION-Linux-x64.rpm`                                                                                                              |
| Linux: any other distro · cualquier otra distribución        | `MarvelChampions-VERSION-Linux-x64.AppImage`                                                                                                         |
| Android phone or tablet · teléfono o tableta Android         | `MarvelChampions-VERSION-Android.apk`                                                                                                                |
| iPhone or iPad (sideload it: see below · instalación manual) | `MarvelChampions-VERSION-iOS-unsigned.ipa`                                                                                                           |

The files with `-EN-` or `-ES-` in their names are the same installers, kept so versions from before VERSION find
their update. You don't need them. · Los archivos con `-EN-` o `-ES-` en el nombre son los mismos instaladores, para que
las versiones anteriores encuentren su actualización. No los necesitas.

**iPhone and iPad:** the game isn't on the App Store, so the `.ipa` is installed with a free tool and your own Apple ID
(SideStore, AltStore or Sideloadly), no jailbreak. Step by step: [how to install it on an iPhone or iPad](https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/project/ios-install.md)
([en español](https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/project/ios-install.es.md)). Saves carry over when you install a new version the same way.

**Your own room server** (optional, to host online rooms yourself) · **Tu propio servidor de salas** (opcional): `RoomServer-VERSION-Windows-x64.zip`,
`RoomServer-VERSION-macOS.tar.gz` or `RoomServer-VERSION-Linux.tar.gz`, no Docker needed · sin Docker. [How it works](https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/self-hosted-room-server.md#without-docker).

To play from Steam (library art, Big Picture, Steam Deck): run your system's `MarvelChampions-*-Install-for-Steam` script.
It installs the latest version for you, and the game can then update itself through it (on Windows, double-click the
`.cmd`; on Linux, extract the `.tar.gz` and run the script inside). [How](https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/project/downloads.md#play-it-from-steam).
Not sure which Mac you have? Apple menu → About This Mac: "Chip" means Apple chip, "Processor" means Intel.
`SHA256SUMS.txt` lists every file's checksum. The `.app.tar.gz` files are the bare macOS apps; most players want the `.dmg`.

Chat about the game on the [community Discord](https://discord.gg/tCy5tqu46j). Found a bug or have an idea? [Open an issue](https://github.com/quincarter/marvel-champions-digital-game/issues/new/choose).
