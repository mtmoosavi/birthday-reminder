import { registerPlugin } from '@capacitor/core';

export const widgetAccessChanged = 'birthday-reminder-widget-access-changed';

export const widget = registerPlugin<{
  sync(options: { data: string }): Promise<void>;
  getStoreAccess(): Promise<{ fullVersion: boolean }>;
}>('TodayWidget');
