import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppShell } from './components/AppShell';
import './index.css';
import { getLanguage } from './lib/language';
import { startDriveCapture } from './lib/driveBackup';
import { startWidgetSync } from './lib/widgetSync';

document.documentElement.lang = getLanguage();
document.documentElement.dir = getLanguage() === 'fa' ? 'rtl' : 'ltr';
startDriveCapture();
startWidgetSync();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppShell />
  </React.StrictMode>
);
