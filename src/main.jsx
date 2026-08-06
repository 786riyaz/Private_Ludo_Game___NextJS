import React from "react";
import { createRoot } from "react-dom/client";
import LudoGame from "./LudoGame.jsx"; // adjust name/path if different

const root = createRoot(document.getElementById("root"));
root.render(<LudoGame />);
