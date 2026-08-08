// lib/colors.js
export const COLOR_HEX = {
  red: "#e6483a", green: "#26a65b", yellow: "#f0b429", blue: "#2f7bd6",
  orange: "#f2782f", purple: "#8b5cf6", teal: "#14b8a6", pink: "#ec4899",
};
export const COLOR_LIGHT = {
  red: "#ff9a8f", green: "#8fe3b3", yellow: "#ffe08a", blue: "#a9c9f5",
  orange: "#ffbb8a", purple: "#c7b3fb", teal: "#8fe9dd", pink: "#f9a8d4",
};
export const COLOR_DARK = {
  red: "#8f1f16", green: "#0f5c33", yellow: "#a66d05", blue: "#0f3f7a",
  orange: "#973c0c", purple: "#4c2c9c", teal: "#0b6e63", pink: "#9c1c5c",
};
export const COLOR_NAME = {
  red: "Red", green: "Green", yellow: "Yellow", blue: "Blue",
  orange: "Orange", purple: "Purple", teal: "Teal", pink: "Pink",
};
export function textOn(color) {
  return ["yellow", "teal"].includes(color) ? "#2a1a02" : "#ffffff";
}
