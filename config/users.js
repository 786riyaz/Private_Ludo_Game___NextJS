// config/users.js
// Predefined username/password list the host maintains. No registration,
// no password reset — intentionally simple per the SRS.
//
// ⚠️ Edit this list before deploying to your group of friends.
export const USERS = [
  { username: "riyaz", password: "123456" },
  { username: "rahul", password: "123456" },
  { username: "aman", password: "123456" },
  { username: "priya", password: "123456" },
  { username: "sara", password: "123456" },
  { username: "vikram", password: "123456" },
  { username: "neha", password: "123456" },
  { username: "kabir", password: "123456" },
  { username: "host", password: "admin123" },
];

// The very first entry in the list (or the user named below) is treated as
// the host — the only player who sees the Host Control Panel.
export const HOST_USERNAME = "host";

export function verifyUser(username, password) {
  return USERS.some((u) => u.username === username && u.password === password);
}

export function isHost(username) {
  return username === HOST_USERNAME;
}
