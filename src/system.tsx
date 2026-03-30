import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { ServerClient } from '@/protocols';

export interface System {
  serverClient: ServerClient;
}

const SystemContext = createContext<System>({} as System);

interface SystemProviderProps {
  children: ReactNode;
  serverClient: ServerClient;
}

export default function SystemProvider({ children, serverClient }: SystemProviderProps) {
  const system: System = useMemo(
    () => ({ serverClient }),
    [serverClient],
  );

  return (
    <SystemContext.Provider value={system}>
      {children}
    </SystemContext.Provider>
  );
}

export function useSystem(): System {
  return useContext(SystemContext);
}
