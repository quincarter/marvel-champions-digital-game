import type { ServerPassVia, WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import type { RoomDevice } from "@mc/sync-worker/room-protocol";
import type { RoomPicture } from "@mc/sync-worker/room-branding";
import type { AdminAction, AdminAddressResult, AdminModRule, AdminReach, AdminRole } from "../api/admin-api.types.js";
import { limitsIn } from "./rules-log.js";

const needs = {
  code: "You also need an account or a recovery code. The game helps you get one when you enter the address.",
  account: "You also need an account. Sign in with the profile button on the game's title screen.",
} satisfies Record<ServerPassVia, string>;

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export const en = {
  nav: {
    label: "Admin",
    overview: "Overview",
    people: "People",
    rooms: "Rooms",
    network: "Network",
    content: "Content",
    admins: "Admins",
    settings: "Settings",
    more: "More",
  },
  skip: "Skip to content",
  signedInAs: (name: string) => `Signed in as ${name}`,
  role: { owner: "Owner", moderator: "Moderator" } satisfies Record<AdminRole, string>,
  signOut: "Sign out",
  loading: "Loading...",
  offline: "The server isn't answering. This is the last it said; trying again.",
  noWorker: "The panel could not start. Reload the page, or try a newer browser.",
  missing: { title: "Nothing here", subtitle: "There is no page at this address." },
  account: { title: "More", subtitle: "Your account on this server." },
  signIn: {
    title: "Room server",
    intro: "Sign in to manage this room server.",
    name: "User name",
    nameHelp: "First time here? It is admin.",
    password: "Password",
    help: "The first time, use the one-time password in the server's log.",
    button: "Sign in",
    lost: "Lost your password?",
    lostHelp: "Run this on the server's machine, in the folder you start it from. It prints a new one-time password.",
    inWindows: "With the Windows download",
    inMac: "With the macOS download",
    inLinux: "With the Linux download",
    downloadHelp: "In a terminal, in the folder you start the server from.",
    inDocker: "With Docker Compose",
    inNode: "With Node",
    nodeHelp: "Use the same path to room-server.mjs, and the same DATA_DIR, as when you start the server.",
  },
  choose: {
    title: "Choose a password",
    intro: "Set your own password to open the admin panel.",
    next: "New password",
    again: "New password again",
    help: "At least 12 characters. A few random words work well.",
    button: "Save and continue",
  },
  setup: {
    steps: "Setup steps",
    step: {
      own: "Account",
      name: "Name",
      network: "Network",
      password: "Access",
      join: "Who can join",
      branding: "Make it yours",
      invite: "Invite",
    },
    name: { title: "Name your server", intro: "Players see this name when they add your server." },
    network: { title: "How players reach it", intro: "You can change this later under Network." },
    password: {
      title: "A password for players",
      intro: "Nobody gets in without it. Keep the one the server made, or type your own.",
    },
    join: { title: "Who can join", intro: "Choose what players need besides the password." },
    branding: {
      title: "Make it yours",
      intro: "Optional. Players see your logo and background in the lobby. The game table stays as it is.",
    },
    invite: { title: "Invite your friends", intro: "Send them this. You will find it again under Settings." },
    back: "Back",
    skip: "Skip setup",
    next: "Continue",
    finish: "Open the panel",
  },
  settings: {
    title: "Settings",
    subtitle: "Changes work at once, without a restart.",
    server: "This server",
    name: "Server name",
    nameHelp: "Up to 40 characters.",
    reach: "Who will connect?",
    reaches: {
      internet: { label: "Friends over the internet", detail: "You need a web address with HTTPS." },
      home: {
        label: "Only people on my home network",
        detail: "Nothing to open on your router. Players use the desktop app with this server's home address.",
      },
    } satisfies Record<AdminReach, { label: string; detail: string }>,
    reachHelp: "The game's website and phone apps only connect over HTTPS, even at home.",
    address: { internet: "Your web address", home: "This server's home address" } satisfies Record<AdminReach, string>,
    addressHelp: {
      internet: "Such as https://rooms.example.com. You can fill this in later.",
      home: "Such as http://192.168.1.20:8787. You can fill this in later.",
    } satisfies Record<AdminReach, string>,
    addressContainer:
      'Such as http://192.168.1.20:8787. In Docker, open the port to your network first: publish it as "8787:8787", without 127.0.0.1.',
    addressFound: (addresses: string) => `This machine seems to be at ${addresses}`,
    password: "Password for players",
    passwordHelp:
      "At least 8 characters. When you change it, everyone has to enter the new one, also in the middle of a game.",
    join: {
      label: "Who can join?",
      intro: "Everyone needs a name, whichever you pick. The password is asked too.",
      options: {
        name: { label: "Anyone with a name", detail: "Simplest for friends. Nothing but the password is checked." },
        code: {
          label: "Account or recovery code",
          detail: "Players prove they have one or the other. A block then covers it too, not just their address.",
        },
        account: { label: "Account only", detail: "Players must sign in to an account." },
      } satisfies Record<WhoCanJoin, { label: string; detail: string }>,
      help: "The last two ask the official service to confirm the player, so your server needs the internet. A change asks players who no longer meet it to come in again, also in the middle of a game.",
      noService:
        "This server doesn't know the official service's address, so the last two can't be chosen. OFFICIAL_SERVICE_URL sets it where the server is started.",
    },
    locked: (variable: string) => `Set by ${variable} where the server is started. Change it there.`,
    save: "Save changes",
    saved: "Saved.",
    networkNote: "How players reach this server, and who can find it, is under Network.",
    networkLink: "Open Network",
  },
  branding: {
    title: "Branding",
    logo: {
      title: "Logo",
      noun: "logo",
      help: "Square PNG, JPEG or WebP, up to 20 MB. It is shrunk to fit 512 by 512.",
    },
    background: {
      title: "Background",
      noun: "background",
      help: "PNG, JPEG or WebP, up to 20 MB. 1920 by 1080 looks best; a larger one is shrunk to that.",
    },
    choose: "Choose",
    replace: "Replace",
    remove: "Remove",
    chooseNamed: (noun: string) => `Choose ${noun}`,
    replaceNamed: (noun: string) => `Replace ${noun}`,
    removeNamed: (noun: string) => `Remove ${noun}`,
    none: "None",
    saving: { logo: "Saving the logo...", background: "Saving the background..." } satisfies Record<
      RoomPicture,
      string
    >,
    removing: {
      logo: "Removing the logo...",
      background: "Removing the background...",
    } satisfies Record<RoomPicture, string>,
    saved: { logo: "Logo saved.", background: "Background saved." } satisfies Record<RoomPicture, string>,
    removed: { logo: "Logo removed.", background: "Background removed." } satisfies Record<RoomPicture, string>,
    note: "Only upload pictures you may use. Anyone who can reach this server can see them, signed in or not. Players can turn server branding off in their own settings.",
    problem: {
      "not-picture": "That is not a PNG, JPEG or WebP picture.",
      "too-big": "That picture is too big. Use one up to 20 MB and about 8000 by 6000 pixels.",
      unreadable: "The picture could not be read. Try another file.",
      unsupported: "This browser can't prepare pictures. Use a current Chrome, Edge, Firefox or Safari.",
      "still-too-large": "That picture is still too large once it is shrunk. Try a simpler one.",
      "upload-failed":
        "The picture did not get through. The server may have refused it, or it stopped answering. Try a smaller one.",
      "server-too-large": "The server won't take a picture that large. Try a smaller one.",
    },
  },
  network: {
    title: "Network",
    subtitle: "How players reach this server, at home and from outside.",
    address: "Public address",
    on: "On",
    off: "Off",
    test: {
      button: "Test the address",
      again: "Test again",
      running: "Testing...",
      runningNote: "Testing the address. This can take up to 15 seconds.",
      noAddress: "Save an address first. Then you can test it.",
      results: "Results",
      tested: (address: string, when: string) => `Tested ${address}, ${when}`,
      marks: { ok: "OK", check: "Check", failed: "Failed", skipped: "Not tried" } satisfies Record<
        AdminAddressResult,
        string
      >,
      failedNote:
        "The server tried this from inside your network, and some routers don't allow that. Try the address from a phone on mobile data too.",
      failedNoteDocker:
        "In Docker the server can't see your home network from inside, so a failure here may not mean anything.",
      busy: "A test is already running. Wait a moment and try again.",
    },
    checks: {
      name: {
        ok: (to: string) => ({ title: `The name points to ${to}`, detail: "Players' devices can find this address." }),
        check: (to: string) => ({
          title: `The name points to ${to}`,
          detail: "Make sure that is your router or this machine.",
        }),
        failed: {
          title: "The name doesn't lead anywhere",
          detail: "Check its DNS record. A new one can take a while to spread.",
        },
        skipped: { title: "The name was not tried", detail: "" },
      },
      https: {
        ok: (until: string) => ({
          title: until === "" ? "HTTPS works" : `HTTPS works. The certificate is valid until ${until}`,
          detail: "Browsers trust it, so the game's website and phone apps can connect.",
        }),
        check: (until: string) => ({
          title: `HTTPS works. The certificate runs out on ${until}`,
          detail: "Renew it soon. Caddy and Cloudflare do this by themselves.",
        }),
        failed: {
          title: "HTTPS doesn't work at this address",
          detail: "The certificate is missing, wrong or not trusted. The game's website and phone apps need HTTPS.",
        },
        skipped: { title: "HTTPS was not tried", detail: "The name has to work first." },
      },
      server: {
        ok: { title: "This server answers at this address", detail: "" },
        check: { title: "This server answers at this address", detail: "" },
        failed: {
          title: "Nothing answers at this address",
          detail: "Check that your router or proxy sends it to this machine.",
        },
        other: {
          title: "Something else answers at this address",
          detail: "Another program or server replied. Check that your router or proxy points here.",
        },
        skipped: { title: "The server was not tried", detail: "HTTPS has to work first." },
      },
      live: {
        ok: { title: "Live connections get through", detail: "Rooms can stay open at this address." },
        check: { title: "Live connections get through", detail: "" },
        failed: {
          title: "Live connections don't get through",
          detail: "The address answers, but live connections are closed or blocked. Allow WebSockets in your proxy.",
        },
        skipped: { title: "Live connections were not tried", detail: "The server has to answer first." },
      },
      proxy: {
        ok: { title: "Behind a proxy is set the right way", detail: "" },
        check: { title: "Behind a proxy is set the right way", detail: "" },
        header: {
          title: "Your proxy doesn't say who is connecting",
          detail:
            "Make it send the X-Forwarded-For header, then turn on Behind a proxy. Until then everyone looks like the same address, so blocking one person blocks everyone.",
        },
        on: {
          title: "Players' addresses are hidden by your proxy. Turn on Behind a proxy.",
          detail: "Until then everyone looks like the same address, so blocking one person blocks everyone.",
        },
        off: {
          title: "Behind a proxy is on, but the connection came straight in. Turn it off.",
          detail: "Anyone who connects directly could claim any address.",
        },
        failed: { title: "Players' addresses could not be checked", detail: "" },
        skipped: { title: "Players' addresses were not checked", detail: "Live connections have to work first." },
      },
      port: (port: number) => ({
        title: `Port ${port} also answers here without HTTPS`,
        detail:
          "The server can only try this from inside. Make sure your router or firewall keeps the port closed, or people could connect without encryption, passwords included.",
      }),
    },
    access: {
      heading: "Set up outside access",
      question: "How will players get in from outside?",
      options: {
        caddy: { label: "Caddy", detail: "A small web server that gets the HTTPS certificate for you." },
        tunnel: { label: "Cloudflare Tunnel", detail: "Nothing to open on your router. Cloudflare connects to you." },
        home: { label: "Home network only", detail: "No outside access. Players must be on your network." },
      },
      proxyNext: "Once it works and it is the only way in, turn on Behind a proxy on this page.",
      caddy: {
        intro: (host: string) =>
          `Point ${host} at your home's public address, and forward ports 80 and 443 on your router to the machine that runs Caddy. Then add this to its Caddyfile.`,
        file: "Caddyfile",
        fileHelp: (port: number) =>
          `This is for Caddy in the same Docker Compose file. If it runs on the machine itself, use localhost:${port}.`,
      },
      tunnel: {
        intro: (target: string) =>
          `In Cloudflare's dashboard, make a tunnel and add a published application to it, with your domain and the service URL ${target}. Then run the tunnel next to this server with this service.`,
        introHost: (target: string) =>
          `In Cloudflare's dashboard, make a tunnel and add a published application to it, with your domain and the service URL ${target}. Then run the tunnel on this machine with this command.`,
        command: "Command",
        file: "Docker Compose service",
        token:
          "Paste the token Cloudflare shows you in place of paste-your-token-here. Keep it private, and never enter it in this panel.",
      },
      home: {
        intro: "Nothing to open on your router. Players on your network connect straight to this machine.",
        port: "Docker Compose port",
        portHelp: "Publish the port to your network, without 127.0.0.1.",
        address: "Address for players",
        addressHelp: "Players use the desktop app with this address.",
      },
    },
    find: {
      heading: "Who can find it",
      label: "Live now list",
      on: "Hosts can list their rooms for everyone using this server.",
      off: "No room on this server is listed.",
      official: "Rooms here never appear on the official Live now list.",
      home: {
        label: "Find on home network",
        on: "Games on your network list this server in Play online, under LAN games. Players still need its password.",
        off: "Players type this server's address.",
        portTaken:
          "Not yet: another program on this computer uses UDP port 47624, maybe a LAN game. The server tries again every half minute.",
        docker: "It only works on a server that runs without Docker.",
        oneAddress: "It only works while the server listens on every network. HOST names one address.",
        reach: "It only works for a server on your home network. Yours is not set up as one.",
      },
    },
    connections: {
      heading: "Connections",
      proxy: "Behind a proxy",
      proxyHelp:
        "Turn this on only when your proxy is the only way in. Otherwise anyone who connects directly can claim any address.",
      origins: "Websites allowed to connect",
      originsDefault: "The game's sites and apps",
      originsSet: (origins: string) => `${origins} (set by ALLOWED_ORIGINS)`,
      panel: "Admin panel port",
      panelHelp:
        "It is set in the Docker or server settings, not here. It is best reached over a VPN, not from the internet.",
    },
  },
  invite: {
    title: "Invite players",
    /** `desktopOnly`: no browser page or phone app can reach the address. */
    message: (name: string, address: string, password: string, desktopOnly: boolean, join: WhoCanJoin = "name") =>
      [
        `Play Marvel Champions on my room server, ${name}.`,
        "In the game, open Play online, press Change server and choose Custom. Then enter:",
        ...(address === "" ? [] : [`Address: ${address}`]),
        `Password: ${password}`,
        ...(join === "name" ? [] : [needs[join]]),
        ...(desktopOnly ? ["It only works in the game's desktop app, on my home network."] : []),
      ].join("\n"),
    noAddress: "The address is still missing. Players need it to find your server: add it, then send this.",
    copy: "Copy",
    copyNamed: (name: string) => `Copy ${name}`,
    copied: "Copied.",
  },
  error: {
    empty: "Fill this in.",
    wrong: "That name and password don't match.",
    tries: (minutes: number) => `Too many tries. Wait ${count(minutes, "minute", "minutes")} and try again.`,
    busy: "The server is busy. Try again in a moment.",
    tooShort: "Use at least 12 characters.",
    tooLong: "Use at most 128 characters.",
    same: "That is the password you were given. Choose another.",
    nameLong: "Use at most 40 characters.",
    welcomeLong: "Use at most 280 characters.",
    tooManyMods: "You can choose up to 100 mods. Take one out first.",
    limitRange: (min: string, max: string) => `Use a whole number from ${min} to ${max}.`,
    reach: "Choose who will connect first. It decides what the address has to look like.",
    address:
      "Players can't use that address. Over the internet it has to start with https:// and work outside your home.",
    noService: "This server doesn't know the official service's address. Set OFFICIAL_SERVICE_URL where it is started.",
    ownAddress: "That address only works on this machine. Players need the one it has on your network.",
    noPort: "Add the port you published in Docker, as in 192.168.1.20:8787.",
    joinShort: "Use at least 8 characters.",
    differ: "The two passwords aren't the same.",
    gone: "That is gone already.",
    noAddress: "They have just left, so there is no address to block.",
    roomPasswordLong: "Use at most 64 characters.",
    roomPasswordBlank: "Type a password with at least one visible character.",
    roomPasswordBad: "That password has characters that can't be used. Try another.",
    noCode: "Only a room with a code can have a name or a password.",
    offline: "The server isn't answering. Check that it's running and try again.",
    server: "Something went wrong on the server. Its log says more.",
    lastOwner: "There has to be an owner who can sign in. Make someone else an owner first.",
    badName: "Use 2 to 32 letters, digits, dots, dashes or underscores, starting with a letter or a digit.",
    nameTaken: "There is already an admin with that name.",
    wrongCurrent: "That is not your password now.",
    sameCurrent: "That is your password now. Choose another.",
  },
  content: {
    title: "Content",
    subtitle: "What this server stores, and what players see when they join.",
    welcome: {
      heading: "Welcome message",
      label: "Shown when someone joins a room",
      help: "Up to 280 characters. Players see it once, in the lobby chat.",
      save: "Save message",
      saved: "Message saved.",
      removed: "Message removed.",
    },
    mods: {
      heading: "Mods in rooms",
      label: "Which mods can a host allow?",
      options: {
        any: { label: "Any mod", detail: "Hosts choose freely." },
        chosen: { label: "Only mods I choose", detail: "Hosts choose from your list." },
        none: { label: "No mods", detail: "Every room plays with the game's own content." },
      } satisfies Record<AdminModRule, { label: string; detail: string }>,
      note: "This limits what a host can pick. Mods still download from the mod store, not from this server. Rooms already open keep the mods they have.",
      chosen: "Your list",
      empty: "Nothing yet, so hosts can't allow any mod.",
      by: (creator: string) => `By ${creator}`,
      byId: "Not in the mod store. Added by its ID.",
      brings: (names: string, count: number) =>
        count === 1 ? `Adds ${names} too, which it needs` : `Adds the ${count} mods it needs too`,
      lacks: (names: string) => `Needs mods that aren't on your list: ${names}`,
      remove: "Remove",
      removeName: (name: string) => `Remove ${name}`,
      find: "Find a mod by name or ID",
      clear: "Clear the search",
      add: "Add",
      addName: (name: string) => `Add ${name}`,
      loading: "Reading the mod store...",
      away: "The server can't read the mod store right now. Type a mod's exact ID to add it.",
      none: "No mod like that. You can type a mod's exact ID to add it.",
      all: "Every mod in the store is on your list.",
      more: (n: number) => `${count(n, "more mod", "more mods")}. Search to find the one you want.`,
    },
    rooms: {
      heading: "Stored rooms",
      none: "No rooms are stored.",
      failed: "What this server stores can't be shown right now. Its log may say why.",
      lastUsed: "Last used",
      now: "Now",
      size: "Size",
      actions: "Actions",
      open: "Open",
      openNamed: (room: string) => `Open ${room}`,
      unreadable: "Damaged room",
      unreadableHelp: "Its data can't be read, so it is in no backup.",
      note: "A room is erased from this server when it closes.",
    },
    backups: {
      heading: "Backups",
      daily: "Back up every day",
      dailyOn: (time: string, keep: number) =>
        `At ${time}, when a room is open. ${keep === 1 ? "The last one is" : `The last ${keep} are`} kept.`,
      dailyOff: "Off. Backups are made only when you ask for one.",
      keep: "Backups to keep",
      keepDetail: "Daily ones and your own together. A new backup removes the oldest past this number.",
      save: "Save",
      leftOut: (names: string) =>
        `The last backup is without ${names}: the data there is damaged, so a restore would not bring it back.`,
      failed: (when: string, why: string) => `The daily backup failed (${when}). ${why}`,
      none: "No backups yet.",
      unavailable: "The server can't use its backups folder. Its log says why.",
      saved: "Saved",
      download: "Download",
      downloadNamed: (when: string) => `Download the backup from ${when}`,
      now: "Back up now",
      restore: "Restore from a file",
      file: "Backup file",
      making: "Backing up...",
      reading: "Checking the file...",
      note: "Backups hold rooms and chat. Admin users and passwords are not in them. A room's own password stays with it, but can't be read there.",
    },
    backedUp: "The rooms are backed up.",
    problem: {
      "no-rooms": "No room is open, so there is nothing to back up.",
      "all-damaged": "The data of every open room is damaged, so there is nothing to back up.",
      "no-space": "The server's disk is almost full. Make room on it, or keep fewer backups, and try again.",
      failed: "The server's log says more.",
      busy: "A backup is being made or read already. Try again in a moment.",
      "not-a-backup": "That file is not a backup of a room server.",
      "newer-backup": "That backup is from a newer version of the server. Update this one first.",
      damaged: "That backup is damaged or not complete. Try downloading or copying it again.",
      "upload-failed": "The file did not reach the server. Try again.",
    },
    restore: {
      title: "Replace every room?",
      holds: (when: string, rooms: number) => `The backup (${when}) holds ${count(rooms, "room", "rooms")}.`,
      elsewhere:
        "It is from another server. Hosts and players get their places back only if this server has the address that one had. A host's place is kept for 12 hours after they last played.",
      erases: (rooms: number, names: string) =>
        rooms === 1
          ? `The one room now on this server is erased for good, with its game and chat: ${names}.`
          : `All ${rooms} rooms now on this server are erased for good, with their games and chat: ${names}.`,
      erasesNone: "There are no rooms on this server now, so nothing is erased.",
      more: (rooms: number) => `${rooms} more`,
      unreadable: "a damaged room",
      cutOff:
        "Everyone connected is cut off, and comes back only to a room that is in the backup. A game that its host still has open goes on from where the host is.",
      button: "Replace every room",
      done: (when: string) => `The rooms are back as they were (${when}).`,
      changed: "Another room has opened meanwhile. Read the list again before you go on.",
      over: "The server no longer has that file ready. Close this and pick it again.",
    },
  },
  admins: {
    title: "Admins",
    subtitle: "People who can sign in to this panel.",
    add: "Add admin",
    user: "User",
    role: "Role",
    lastSignIn: "Last signed in",
    actions: "Actions",
    you: "You",
    notYet: "Has not signed in yet",
    off: "Turned off",
    now: "Now",
    never: "Never",
    changePassword: "Change password",
    reset: "Reset password",
    resetName: (name: string) => `Reset the password of ${name}`,
    oneTime: "New one-time password",
    oneTimeName: (name: string) => `New one-time password for ${name}`,
    turnOff: "Turn off",
    turnOffName: (name: string) => `Turn off ${name}`,
    turnOn: "Turn on",
    turnOnName: (name: string) => `Turn on ${name}`,
    makeOwner: "Make owner",
    makeOwnerName: (name: string) => `Make ${name} an owner`,
    makeModerator: "Make moderator",
    makeModeratorName: (name: string) => `Make ${name} a moderator`,
    remove: "Remove",
    removeName: (name: string) => `Remove ${name}`,
    passwordChanged: "Password changed.",
    roles: {
      heading: "What each role can do",
      action: "Action",
      yes: "Yes",
      no: "No",
      see: "See people and rooms",
      block: "Remove and block people",
      chat: "Read and remove chat",
      rooms: "Close and delete rooms",
      settings: "Change network, content and server settings",
      admins: "Add and remove admins",
    },
    log: {
      heading: "Admin log",
      /** The server's `LOG_KEPT_MS` (`@mc/room-server`'s `store.ts`). */
      kept: "Kept for 90 days",
    },
    addDialog: {
      title: "Add an admin",
      body: "They get a one-time password, and choose their own when they first sign in.",
      name: "User name",
      nameHelp: "2 to 32 lower-case letters, digits, dots, dashes or underscores, starting with a letter or a digit.",
      role: "Role",
      moderator: "Looks after people and rooms.",
      owner: "Can also change the server and its admins.",
      button: "Add admin",
    },
    secret: {
      title: (name: string) => `One-time password for ${name}`,
      added: (name: string) => `${name} was added.`,
      body: "It is shown only once. Send it to them: they must choose their own the first time they sign in.",
      label: "One-time password",
      done: "Done",
    },
    own: {
      title: "Change your password",
      body: "Anywhere else you are signed in is signed out.",
      current: "Password now",
      button: "Change password",
    },
    resetDialog: {
      title: (name: string) => `Reset the password of ${name}?`,
      oneTimeTitle: (name: string) => `New one-time password for ${name}?`,
      body: "Their password stops working and they are signed out. You get a one-time password to send them.",
    },
    removeDialog: {
      title: (name: string) => `Remove ${name}?`,
      body: "They are signed out and can't sign in again. The admin log keeps what they did.",
      button: (name: string) => `Remove ${name}`,
    },
    turnOffDialog: {
      title: (name: string) => `Turn off ${name}?`,
      body: "They are signed out and can't sign in until you turn them on again.",
      button: (name: string) => `Turn off ${name}`,
    },
  },
  duration: (days: number, hours: number, minutes: number) =>
    days > 0
      ? `${days} d ${hours} h`
      : hours > 0
        ? `${hours} h ${minutes} min`
        : minutes > 0
          ? `${minutes} min`
          : "< 1 min",
  since: (when: string) => `Since ${when}`,
  today: (time: string) => `Today, ${time}`,
  yesterday: (time: string) => `Yesterday, ${time}`,
  updates: {
    heading: "Updates",
    running: "Running version",
    check: "Tell me when a new version is out",
    on: "The Overview tells owners when there is one. Nothing is installed by itself.",
    off: "The server doesn't look for new versions.",
    asks: "It asks GitHub every 12 hours, and sends nothing about your server or its players.",
    notRelease: "This is not a released version, so it doesn't look for newer ones.",
    out: (version: string) => `Version ${version} is out`,
    runs: (version: string) => `This server runs ${version}.`,
    command: "To update, run this in the folder with your docker-compose.yml",
    commandHelp:
      "Rooms are kept, and players reconnect. If your file names a version instead of latest, change it there first. Started it with docker run? Pull the image, remove the container and run your docker run line again.",
    download:
      "To update, stop the server, get the new room server from the page linked here, unpack it and start that one. Your settings and rooms are kept.",
    noCommand:
      "To update, build the new version the way you built this one, then start it again with the same data folder.",
    notes: (version: string) => `What's new in ${version}`,
  },
  overview: {
    title: "Overview",
    subtitle: "Everything is running.",
    people: "People in rooms",
    peopleDetail: (seated: number, watching: number) => `${seated} seated, ${watching} watching`,
    rooms: "Open rooms",
    roomsDetail: (playing: number, lobby: number) => `${playing} playing, ${lobby} in lobby`,
    uptime: "Time running",
    version: "Version",
    connections: (n: number) => count(n, "connection open", "connections open"),
    allRooms: "All rooms",
    activity: "Admin activity",
    noActivity: "Nothing yet.",
  },
  activity: { when: "When", who: "Who", what: "What" },
  action: {
    "sign-in": () => "Signed in",
    "change-password": () => "Chose a new password",
    "add-user": (target) => `Added ${target}`,
    "change-role": (target) => `Changed the role of ${target}`,
    "turn-off-user": (target) => `Turned off ${target}`,
    "turn-on-user": (target) => `Turned on ${target}`,
    "reset-password": (target) => `Reset the password of ${target}`,
    "remove-user": (target) => `Removed ${target}`,
    "rename-server": (target) => `Named the server ${target}`,
    "change-network": () => "Changed how players reach the server",
    "change-live-list": () => "Changed the Live now list",
    "change-findable": () => "Changed Find on home network",
    "change-proxy": () => "Changed Behind a proxy",
    "change-update-check": (target): string =>
      target === "on" ? "Turned on update notices" : "Turned off update notices",
    "change-join-password": () => "Changed the password for players",
    "change-who-can-join": () => "Changed who can join",
    "remove-person": (target) => `Removed ${target}`,
    "block-from-room": (target) => `Blocked ${target} from the room`,
    "block-from-server": (target) => `Blocked ${target} from the server`,
    unblock: (target) => `Unblocked ${target}`,
    "remove-chat-line": (target) => `Removed a chat line by ${target}`,
    "close-room": (target) => `Closed room ${target}`,
    "rename-room": (target) => `Renamed room ${target}`,
    "set-room-password": (target) => `Set a password on room ${target}`,
    "remove-room-password": (target) => `Removed the password from room ${target}`,
    // The server logs "on" or "off".
    // ...or the numbers it was saved with ("maxRoomParticipants=30 roomsPerIpPerDay=50").
    "change-room-rules": (target): string => {
      if (target === "on") return "Made a password required in new rooms";
      if (target === "off") return "Made a password optional in new rooms";
      const said = limitsIn(target).map(([key, n]) => {
        const shown = n.toLocaleString("en");
        return key === "maxRoomParticipants"
          ? `${shown} people in a room`
          : key === "roomsPerIpPerDay"
            ? `${shown} rooms a day per network`
            : `${shown} room code lookups an hour per network`;
      });
      return said.length > 0
        ? `Changed the rules for new rooms: ${said.join(", ")}`
        : "Changed the rules for new rooms";
    },
    "change-welcome": () => "Changed the welcome message",
    "remove-welcome": () => "Removed the welcome message",
    // The server logs the rule.
    "change-room-mods": (target): string =>
      target === "none"
        ? "Allowed no mods in rooms"
        : target === "chosen"
          ? "Changed the mods allowed in rooms"
          : "Allowed any mod in rooms",
    "set-logo": () => "Changed the logo",
    "set-background": () => "Changed the background",
    "remove-logo": () => "Removed the logo",
    "remove-background": () => "Removed the background",
    "back-up": () => "Backed up the rooms",
    "download-backup": () => "Downloaded a backup",
    "restore-backup": () => "Replaced every room with a backup",
    // The server logs what is now so: "daily=on keep=7".
    "change-backups": (target): string => {
      const keep = /keep=(\d+)/.exec(target)?.[1];
      const daily = /daily=on/.test(target) ? "every day" : "only when asked";
      return keep ? `Set backups: ${daily}, ${keep} kept` : "Changed the backups";
    },
  } satisfies Record<AdminAction, (target: string) => string>,
  rooms: {
    title: "Rooms",
    subtitle: (open: number) => `${open} open now. A room closes by itself 12 hours after its host was last active.`,
    none: "No rooms are open.",
    room: "Room",
    scenario: "Scenario",
    host: "Host",
    people: "People",
    state: "State",
    openFor: "Open for",
    access: "Access",
    seated: (taken: number, seats: number) => `${taken} of ${seats} seated`,
    watching: (n: number) => `${n} watching`,
    lookingFor: (n: number) => `Looking for ${n} more`,
    full: "Full",
    watchRoom: "Watch room",
    noScenario: "Not chosen yet",
    scenarioUnknown: "Unknown",
    noHost: "Away",
    listed: "On Live now",
    listedLocked: "On Live now, with a password",
    codeOnly: "Code only",
    codeAndPassword: "Code and password",
    locked: "Password",
    hostsRoom: (host: string) => `${host}'s room`,
    rules: {
      heading: "Rules for new rooms",
      note: "Rooms already open keep theirs",
      needPassword: "Every game room needs a password",
      needPasswordDetail:
        "Hosts choose the password when they open a game room. Rooms that only stream a game to watchers are not covered.",
      limits: {
        maxRoomParticipants: {
          label: "People in one room",
          detail: (standard: string, min: string, max: string) =>
            `Default ${standard}, from ${min} to ${max}. A room already open keeps its number until the server restarts.`,
        },
        roomsPerIpPerDay: {
          label: "Rooms one network can open per day",
          detail: (standard: string, min: string, max: string) =>
            `Default ${standard}, from ${min} to ${max}. Applies from the next room opened.`,
        },
        roomLookupsPerIpPerHour: {
          label: "Room code lookups per network per hour",
          detail: (standard: string, min: string, max: string) =>
            `Default ${standard}, from ${min} to ${max}. Applies from the next lookup.`,
        },
      },
      save: "Save rules",
      saved: "Rules saved.",
    },
    states: { lobby: "In lobby", playing: "Playing", ended: "Ended" },
  },
  room: {
    closed: "This room has closed.",
    people: "People",
    noPeople: "Nobody is connected right now.",
    about: "About this room",
    hostActive: "Host last active",
    ago: (duration: string) => `${duration} ago`,
    justNow: "Just now",
    mode: "Mode",
    modes: { standard: "Standard", epic: "Epic Multiplayer", competitive: "Competitive" },
    rules: "Rules",
    playModes: { strict: "Strict rules", host: "Host control" },
    back: "All rooms",
    closeHeading: "Close this room",
    closeNote:
      "This ends the room and deletes its game log and chat from the server. Each player keeps the game as a single-player save.",
    close: "Close and delete",
    nameHeading: "Name",
    nameNote: "Players see the name in the lobby and on Live now, with the code. Only a room with a code can have one.",
    nameLabel: "Room name",
    nameHelp: "Up to 40 characters. Leave it empty for none.",
    saveName: "Save name",
    removeName: "Remove name",
    nameSaved: "Name saved.",
    nameRemoved: "Name removed.",
    passwordHeading: "Password",
    passwordOpen: "Anyone with the code can join",
    passwordAsked: "Joining asks for a password",
    passwordNote: "The host can change it in the lobby too. People already in the room stay in.",
    passwordLabel: "Room password",
    passwordHelp: "Up to 64 characters. Share it with your players yourself.",
    setPassword: "Set password",
    changePassword: "Change password",
    removePassword: "Remove password",
    passwordSaved: "Password saved.",
    passwordRemoved: "Password removed.",
  },
  chat: {
    title: "Chat",
    last: (lines: number) => `Last ${lines} lines`,
    empty: "Nobody has said anything.",
    note: "The lobby tells players that this server's admins can read the chat.",
    remove: (name: string) => `Remove this line from ${name}`,
    removedBy: (admin: string) => `Removed by ${admin}`,
  },
  dialog: {
    cancel: "Cancel",
    removeTitle: (name: string) => `Remove ${name}?`,
    remove: (name: string) => `Remove ${name}`,
    removeSeated: (name: string, seat: number) => `${name} leaves the room and seat ${seat} opens for someone else.`,
    removeWatching: (name: string) => `${name} leaves the room.`,
    removeAway: (name: string, seat: number) => `${name} isn't connected. Seat ${seat} opens for someone else.`,
    removeHost: (name: string) =>
      `${name} hosts this room, so it closes for everyone. Each player keeps the game as a single-player save.`,
    removeTableHost: (name: string) =>
      `${name} hosts one of this room's tables. If its game has started, it can't go on, even if they come back.`,
    blockRoom: (name: string) => `Keep ${name} out of this room`,
    blockServer: (name: string) => `Also block ${name} from this server`,
    viaCode: (name: string) =>
      `${name} came in with a recovery code. The block covers that code too, from any address.`,
    viaAccount: (name: string) =>
      `${name} came in with an account. The block covers that account too, from any address.`,
    shared: (others: number) =>
      `This also keeps out ${count(others, "other person", "other people")} at the same address.`,
    sharedHosts: (names: string, hosts: number) =>
      `${names} ${hosts === 1 ? "hosts a game, which stops" : "host games, which stop"} until you unblock the address.`,
    sharedByAll:
      "Everyone here has the same address, so this keeps all of them out. If the server is behind a proxy or a tunnel, set TRUST_PROXY first.",
    closeTitle: (room: string) => `Close ${room}?`,
    closeBody:
      "The room ends for everyone in it, and its game log and chat are deleted from the server. Each player keeps the game as a single-player save.",
    close: "Close and delete",
  },
  blocked: {
    title: "Blocked people",
    none: "Nobody is blocked.",
    note: "Blocking an address also blocks everyone else on that network, such as the rest of a household. A block also covers the account or recovery code the player came in with. They could still make a new one and come in from another address; a new password stops that.",
    via: { code: "Recovery code", account: "Account" } satisfies Record<ServerPassVia, string>,
    name: "Name",
    what: "Blocked from",
    by: "Blocked by",
    when: "When",
    server: "The whole server",
    room: (code: string) => `Room ${code}`,
    unblock: "Unblock",
    unblockName: (name: string) => `Unblock ${name}`,
  },
  people: {
    title: "People",
    subtitle: (people: number, rooms: number) =>
      `${count(people, "person", "people")} in ${count(rooms, "room", "rooms")}.`,
    find: "Find a person",
    clear: "Clear the search",
    filters: "Show",
    filter: {
      all: (n: number) => `All ${n}`,
      seated: (n: number) => `Seated ${n}`,
      watching: (n: number) => `Watching ${n}`,
    },
    none: "Nobody is in a room right now.",
    noMatch: "Nobody matches.",
    note: "People choose their own names, so two can use the same one. IP addresses are kept only while someone is connected, or blocked.",
    actions: "Actions",
    remove: "Remove",
    removeName: (name: string) => `Remove ${name}`,
    block: "Block",
    blockName: (name: string) => `Block ${name}`,
    name: "Name",
    device: "Device",
    game: "Game",
    ping: "Ping",
    address: "IP address",
    via: { code: "Recovery code", account: "Account" } satisfies Record<ServerPassVia, string>,
    room: "Room",
    noName: "No name",
    away: "Not connected",
    unknown: "Unknown",
    ms: (ms: number) => `${ms} ms`,
    slow: (ms: number) => `${ms} ms, slow`,
    seat: (n: number) => `Seat ${n}`,
    seatHost: (n: number) => `Seat ${n}, host`,
    hostOnly: "Host",
    watching: "Watching",
  },
  platform: {
    web: "Web",
    windows: "Windows",
    macos: "macOS",
    linux: "Linux",
    android: "Android",
    ios: "iOS",
  } satisfies Record<RoomDevice["platform"], string>,
  form: { desktop: "desktop", tablet: "tablet", phone: "phone" } satisfies Record<RoomDevice["form"], string>,
};
