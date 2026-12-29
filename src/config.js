// Origine canonica del sito e base path di pubblicazione (issue #55).
// SITE_URL è usata dal pre-rendering per canonical e URL assolute;
// BASE_PATH resta "/" perché il sito è servito dalla radice del dominio.
export const SITE_URL = (import.meta.env?.VITE_SITE_URL || 'https://www.turnifarmacieumbria.it').replace(/\/+$/, '')
export const BASE_PATH = import.meta.env?.VITE_BASE_PATH || '/'
