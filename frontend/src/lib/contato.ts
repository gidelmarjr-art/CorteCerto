import { contato } from './dados';

export const linkWhatsApp = (mensagem: string) => `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(mensagem)}`;
export const linkMapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(['Barbearia CorteCerto', ...contato.endereco].join(', '))}`;
export const linkInstagram = `https://instagram.com/${contato.instagram}`;
