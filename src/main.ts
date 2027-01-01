import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
// Kursiv nur für den Namen auf der Startseite
import '@fontsource/barlow-semi-condensed/latin-500-italic.css';
import '@fontsource/barlow-semi-condensed/latin-700-italic.css';
import './style.css';
import { App } from './app';
import { loadPhotos } from './render/photos';

// Banner und Schilder werden auf Leinwände gemalt; ohne geladene Schrift nähmen sie eine Ersatzschrift.
await Promise.all([loadPhotos(), ...['700', 'italic 700'].map((style) => document.fonts.load(`${style} 20px "Barlow Semi Condensed"`))]);
new App(document.querySelector<HTMLCanvasElement>('#stage')!, document.querySelector<HTMLElement>('#overlay')!);
