import { createContext, type MutableRefObject } from 'react';

export const SettingsBackContext = createContext<MutableRefObject<(() => void) | null> | null>(null);
