import type { NextConfig } from 'next';
import './src/lib/endereco'; // falta alguma variável na hospedagem? Para aqui, antes de gerar o site

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
};

export default config;
