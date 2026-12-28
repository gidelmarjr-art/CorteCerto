import { contato } from './dados';

export const linkWhatsApp = (mensagem: string) => `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(mensagem)}`;
export const linkMapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(['Barbearia CorteCerto', ...contato.endereco].join(', '))}`;
export const linkInstagram = `https://instagram.com/${contato.instagram}`;

/** Escreve o número como se lê, também enquanto a pessoa digita: "(11) 99999-8888" */
export function mascaraTelefone(t: string) {
  let d = t.replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.slice(0, 11);
  const corte = d.length > 10 ? 7 : 6;
  if (d.length < 3) return d;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}${d.length > corte ? `-${d.slice(corte)}` : ''}`;
}
