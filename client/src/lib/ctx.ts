import { createContext, useContext } from 'react';
export type Me = { user: { id: number; email: string } | null; business: any | null; businesses: any[]; isAdmin?: boolean };
export type AppCtx = { me: Me; refresh: () => Promise<void>; toast: (m: string) => void; go: (v: string) => void; saved: Set<number>; toggleSave: (id: number) => Promise<void>; selectBusiness: (id: number) => void };
export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
