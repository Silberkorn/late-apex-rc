import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
// Kursiv nur für den Namen auf der Startseite
import '@fontsource/barlow-semi-condensed/latin-500-italic.css';
import '@fontsource/barlow-semi-condensed/latin-700-italic.css';
import './style.css';
import { App } from './app';
import { loadPhotos } from './render/photos';

await loadPhotos();
new App(document.querySelector<HTMLCanvasElement>('#stage')!, document.querySelector<HTMLElement>('#overlay')!);
