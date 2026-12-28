import type { NextConfig } from 'next';
import { API } from './src/lib/endereco';

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // O navegador só conversa com o site, que repassa ao back end. Assim o login do painel fica num cookie deste endereço.
  rewrites: async () => [{ source: '/api/:caminho*', destination: `${API}/:caminho*` }],
};

export default config;
