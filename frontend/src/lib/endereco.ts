/** Onde está o back end. No computador, o endereço padrão dele; ao publicar, defina API_URL. */
export const API = (process.env.API_URL ?? 'http://localhost:3333').replace(/\/$/, '');
