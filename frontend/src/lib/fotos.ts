/** Fotos em "/img" vêm com o site; em "/fotos", foram enviadas pelo painel e moram no back end. */
export const enderecoFoto = (foto: string) => (foto.startsWith('/fotos/') ? `/api${foto}` : foto);
