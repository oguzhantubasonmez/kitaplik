import * as nav from './scene/nav';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './styles.css';
import { App } from './ui/App';
import { registerSW } from 'virtual:pwa-register';
import { useLib } from './store/lib';
import { useUi } from './store/ui';
import { world } from './scene/layout';
import { audio } from './audio/ambience';

registerSW({ immediate: true });
(window as unknown as { __kt: unknown }).__kt = { lib: useLib, ui: useUi, world, audio, nav };
createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
