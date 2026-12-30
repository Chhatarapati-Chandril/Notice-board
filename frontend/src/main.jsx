import React from "react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/source-serif-4";
import "./index.css";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import SignOutProvider from "./components/SignOutProvider.jsx";
import { Provider } from "react-redux";
import { store } from "./redux/store.js";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Provider store={store}>
        <SignOutProvider>
          <App />
        </SignOutProvider>
      </Provider>
    </BrowserRouter>
  </StrictMode>,
);
