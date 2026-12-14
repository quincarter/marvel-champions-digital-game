/**
 * Dev only (`?screen=room-lobby&branding=dark|light|busy|long|off`): a self-hosted server's branding over the made-up room, drawn
 * here as gradients, so the lobby can be looked at on a plain or a busy picture and with a long name. Nothing is asked of a server.
 */
import { receiveRoomBranding } from "../../platform/room-branding.js";
import { appSession } from "../../session.js";

const blobOf = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"),
  );

function draw(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  return blobOf(canvas);
}

export async function previewBranding(kind: string, server: string): Promise<void> {
  // `off`: the player has hidden it, so the lobby offers to show it again.
  if (kind === "off") {
    appSession().settings = { ...appSession().settings, serverBranding: false };
    return;
  }
  const logo = await draw(128, 128, (g) => {
    const fill = g.createLinearGradient(0, 0, 128, 128);
    fill.addColorStop(0, "#c8102e");
    fill.addColorStop(1, "#f2b01e");
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#14110e";
    g.beginPath();
    g.arc(64, 64, 30, 0, Math.PI * 2);
    g.fill();
  });
  const background = await draw(1280, 720, (g) => {
    const fill = g.createLinearGradient(0, 0, 1280, 720);
    if (kind === "light") {
      fill.addColorStop(0, "#ffffff");
      fill.addColorStop(1, "#f4efe3");
    } else {
      fill.addColorStop(0, "#14110e");
      fill.addColorStop(1, "#1f5fa8");
    }
    g.fillStyle = fill;
    g.fillRect(0, 0, 1280, 720);
    if (kind === "busy") {
      for (let i = 0; i < 80; i++) {
        g.fillStyle = i % 2 ? "#f2b01e" : "#ffffff";
        g.fillRect((i * 97) % 1280, (i * 53) % 720, 120, 14);
      }
    }
  });
  receiveRoomBranding({
    kind: "room-branding",
    server,
    pictures: {
      name: kind === "long" ? "The Very Long Name Of A Local Game Night Group" : "Harbour Games",
      logo,
      background,
    },
  });
}
