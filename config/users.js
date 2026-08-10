// Predefined username/password list the host maintains. No registration,
// no password reset — intentionally simple per the SRS.
//
// ⚠️ Edit this list before deploying to your group of friends.
export const USERS = [
  { username: "Asgari", password: "123456" },
  { username: "Riyaz", password: "admin123" },
  { username: "Tasin", password: "123456" },
  { username: "Arbaz", password: "123456" },
  { username: "Femida", password: "123456" },
  { username: "Kausar", password: "123456" },
  { username: "ArbazKhan", password: "123456" },
  { username: "Noor", password: "123456" },
  { username: "Guest1", password: "123456" },
  { username: "Guest2", password: "123456" },
  { username: "Guest3", password: "123456" },
  // { username: "host", password: "admin123" },
];

// The very first entry in the list (or the user named below) is treated as
// the host — the only player who sees the Host Control Panel.
export const HOST_USERNAME = "Riyaz";

export function verifyUser(username, password) {
  return USERS.some((u) => u.username === username && u.password === password);
}

export function isHost(username) {
  return username === HOST_USERNAME;
}
