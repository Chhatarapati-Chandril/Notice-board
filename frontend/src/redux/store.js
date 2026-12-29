import { configureStore } from "@reduxjs/toolkit";
import auth from "./authslice";
import { injectStore } from "./api";

export const store = configureStore({ reducer: { auth } });
injectStore(store);
