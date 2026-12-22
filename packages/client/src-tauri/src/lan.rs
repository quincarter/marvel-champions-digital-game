//! LAN games (issue #956): runs the LAN server while the player hosts on their
//! own network, and asks the network which games are there.
//!
//! The server is the room server the game ships for this
//! (packages/room-server/src/lan-main.ts), run by the Node runtime bundled
//! beside the game (scripts/lan-sidecar.mjs). Nothing starts until the player
//! hosts. It ends when its stdin does, so it never outlives the game, not even
//! one that crashed.
//!
//! What is asked and what the answers mean is the page's business
//! (packages/sync-worker/src/lan-protocol.ts): this only carries the bytes.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::io::{BufRead, BufReader};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Mutex, TryLockError};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};

/// What the server prints once it listens.
#[derive(Clone, Serialize, Deserialize)]
pub struct LanHost {
  port: u16,
  /// Where the others can probably reach it.
  addresses: Vec<String>,
  /// False when they have to type the address: the port they ask on was taken.
  discovery: bool,
}

struct Running {
  child: Child,
  host: LanHost,
}

static RUNNING: Mutex<Option<Running>> = Mutex::new(None);
/// Rises with each start and stop, so a stop still waiting gives way to what came after it.
static TURN: AtomicU64 = AtomicU64::new(0);

/// How long the server may take to listen: a cold start from a slow disk, with
/// a virus scanner reading the runtime first.
const START_TIMEOUT: Duration = Duration::from_secs(20);
/// The longest the page may have a stop wait.
const MAX_STOP_DELAY: Duration = Duration::from_secs(60);
/// The longest the page may have a probe wait for answers.
const MAX_WAIT: Duration = Duration::from_secs(5);
/// Longer than any answer (`LAN_ANNOUNCEMENT_MAX`).
const MAX_ANSWER: usize = 1024;
const MAX_ANSWERS: usize = 64;

/// The bundled runtime: Tauri puts an `externalBin` beside the game.
fn runtime() -> Option<PathBuf> {
  let name = if cfg!(windows) { "marvel-champions-node.exe" } else { "marvel-champions-node" };
  let path = std::env::current_exe().ok()?.parent()?.join(name);
  path.exists().then_some(path)
}

fn spawn(app: &AppHandle) -> Result<Running, String> {
  let node = runtime().ok_or("the LAN server's runtime is missing")?;
  let script = app
    .path()
    .resolve("lan-server.mjs", tauri::path::BaseDirectory::Resource)
    .map_err(|e| e.to_string())?;
  // Windows hands out `\\?\C:\...`, which Node can't load a module from.
  #[cfg(windows)]
  let script = PathBuf::from(script.to_string_lossy().trim_start_matches(r"\\?\"));
  let mut command = Command::new(node);
  command
    .arg(script)
    .env_remove("NODE_OPTIONS")
    .stdin(Stdio::piped())
    .stdout(Stdio::piped())
    .stderr(Stdio::null());
  #[cfg(windows)]
  {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
  }
  let mut child = command.spawn().map_err(|e| e.to_string())?;
  let stdout = child.stdout.take().ok_or("no output from the LAN server")?;
  let (tell, told) = mpsc::channel();
  std::thread::spawn(move || {
    let mut line = String::new();
    let _ = BufReader::new(stdout).read_line(&mut line);
    let _ = tell.send(line);
  });
  let host = told
    .recv_timeout(START_TIMEOUT)
    .ok()
    .and_then(|line| serde_json::from_str::<LanHost>(&line).ok());
  match host {
    Some(host) => Ok(Running { child, host }),
    None => {
      end(child);
      Err("the LAN server did not start".into())
    }
  }
}

fn end(mut child: Child) {
  let _ = child.kill();
  let _ = child.wait();
}

/// Starts the server, or says where the one already running is.
#[tauri::command(async)]
pub fn lan_host_start(app: AppHandle) -> Result<LanHost, String> {
  TURN.fetch_add(1, Ordering::SeqCst);
  let mut running = RUNNING.lock().unwrap_or_else(|e| e.into_inner());
  if let Some(current) = running.as_mut() {
    if matches!(current.child.try_wait(), Ok(None)) {
      return Ok(current.host.clone());
    }
  }
  let started = spawn(&app)?;
  let host = started.host.clone();
  *running = Some(started);
  Ok(host)
}

/// Stops the server in `after_ms`, unless the player hosts again before that.
/// Counted here, since the page may be reloaded meanwhile.
#[tauri::command]
pub fn lan_host_stop(after_ms: u64) {
  let turn = TURN.fetch_add(1, Ordering::SeqCst) + 1;
  std::thread::spawn(move || {
    std::thread::sleep(Duration::from_millis(after_ms).min(MAX_STOP_DELAY));
    let mut running = RUNNING.lock().unwrap_or_else(|e| e.into_inner());
    if TURN.load(Ordering::SeqCst) == turn {
      if let Some(current) = running.take() {
        end(current.child);
      }
    }
  });
}

/// The window closed but the game stays for a download (background.rs): a server still starting, which `on_exit` leaves
/// alone, stops as soon as it has started.
pub fn stop_soon() {
  std::thread::spawn(|| {
    if let Some(current) = RUNNING.lock().unwrap_or_else(|e| e.into_inner()).take() {
      end(current.child);
    }
  });
}

/// The server goes with the game. One still starting is left to notice by
/// itself that its stdin has ended: closing the game never waits for it.
pub fn on_exit() {
  let mut running = match RUNNING.try_lock() {
    Ok(running) => running,
    Err(TryLockError::Poisoned(e)) => e.into_inner(),
    Err(TryLockError::WouldBlock) => return,
  };
  if let Some(current) = running.take() {
    end(current.child);
  }
}

#[derive(Serialize, Debug, PartialEq)]
pub struct LanAnswer {
  /// Where the answer came from, which is where the server can be reached.
  address: String,
  text: String,
}

/// The addresses to ask from, each with its network's broadcast address. This
/// computer too: another copy of the game may host on it.
fn networks() -> Vec<(Ipv4Addr, Ipv4Addr)> {
  let mut all = vec![(Ipv4Addr::LOCALHOST, Ipv4Addr::LOCALHOST)];
  for interface in if_addrs::get_if_addrs().unwrap_or_default() {
    if let if_addrs::IfAddr::V4(v4) = interface.addr {
      if !v4.ip.is_loopback() {
        all.push((v4.ip, v4.broadcast.unwrap_or(Ipv4Addr::BROADCAST)));
      }
    }
  }
  all
}

/// Sends `text` out of every network and gathers what comes back in `wait`.
fn probe(networks: &[(Ipv4Addr, Ipv4Addr)], port: u16, text: &str, wait: Duration) -> Vec<LanAnswer> {
  // One socket per network: a broadcast leaves by the socket's own one only. A
  // network that can't be asked (a VPN's, say) is left out.
  let sockets: Vec<UdpSocket> = networks
    .iter()
    .filter_map(|(from, to)| {
      let socket = UdpSocket::bind(SocketAddr::new(IpAddr::V4(*from), 0)).ok()?;
      socket.set_broadcast(true).ok()?;
      socket.set_nonblocking(true).ok()?;
      socket.send_to(text.as_bytes(), (*to, port)).ok()?;
      Some(socket)
    })
    .collect();
  let until = Instant::now() + wait;
  let mut seen = HashSet::new();
  let mut answers = Vec::new();
  let mut buffer = [0u8; MAX_ANSWER];
  // Asked again for each packet too: a flood of them must not hold this up.
  let open = |answers: &Vec<LanAnswer>| Instant::now() < until && answers.len() < MAX_ANSWERS;
  while open(&answers) {
    for socket in &sockets {
      while open(&answers) {
        let Ok((size, from)) = socket.recv_from(&mut buffer) else { break };
        let text = String::from_utf8_lossy(&buffer[..size]).into_owned();
        let address = from.ip().to_string();
        if seen.insert((address.clone(), text.clone())) {
          answers.push(LanAnswer { address, text });
        }
      }
    }
    std::thread::sleep(Duration::from_millis(20));
  }
  answers
}

#[tauri::command(async)]
pub fn lan_probe(port: u16, text: String, wait_ms: u64) -> Vec<LanAnswer> {
  probe(&networks(), port, &text, Duration::from_millis(wait_ms).min(MAX_WAIT))
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn gathers_each_answer_once_with_where_it_came_from() {
    let server = UdpSocket::bind("127.0.0.1:0").unwrap();
    let port = server.local_addr().unwrap().port();
    let answering = std::thread::spawn(move || {
      let mut buffer = [0u8; 64];
      let (size, from) = server.recv_from(&mut buffer).unwrap();
      assert_eq!(&buffer[..size], b"hello?");
      for _ in 0..2 {
        server.send_to(b"here", from).unwrap();
      }
    });
    let local = [(Ipv4Addr::LOCALHOST, Ipv4Addr::LOCALHOST)];
    let answers = probe(&local, port, "hello?", Duration::from_millis(300));
    answering.join().unwrap();
    assert_eq!(answers, vec![LanAnswer { address: "127.0.0.1".into(), text: "here".into() }]);
  }

  #[test]
  fn a_network_that_cant_be_asked_is_left_out() {
    // TEST-NET-1: no computer has it, so binding to it fails.
    let nowhere = [(Ipv4Addr::new(192, 0, 2, 1), Ipv4Addr::new(192, 0, 2, 255))];
    assert_eq!(probe(&nowhere, 9, "hello?", Duration::from_millis(30)), vec![]);
  }
}
