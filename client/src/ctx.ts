import { createContext, useContext } from 'react';
export type Me = { user: { id: number; email: string } | null; business: any | null };
export type AppCtx = { me: Me; refresh: () => Promise<void>; toast: (m: string) => void; go: (v: string) => void; saved: Set<number>; toggleSave: (id: number) => Promise<void> };
export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
