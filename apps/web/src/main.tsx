import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthenticationRoot } from "./AuthenticationRoot";
import "./styles.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element was not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <AuthenticationRoot />
  </StrictMode>,
);
