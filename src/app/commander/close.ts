"use client";

import { createContext, useContext } from "react";

/** Fermer = revenir en arrière depuis la fenêtre, ou aller à l'accueil depuis la page seule. */
export const CloseContext = createContext<() => void>(() => {});
export const useClose = () => useContext(CloseContext);
