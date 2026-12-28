/** O símbolo: a tesoura aberta que também é um sinal de certo. */
export function Marca({ className = '', animada = false }: { className?: string; animada?: boolean }) {
  const t = animada ? { pathLength: 1, className: 'marca-traco' } : {};
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M3.5 8.2 15.6 17.4" {...t} />
      <path d="M9.2 17.6 21.5 2.6" {...t} style={animada ? { animationDelay: '380ms' } : undefined} />
      <circle cx="18" cy="19.4" r="2.7" {...t} style={animada ? { animationDelay: '260ms' } : undefined} />
      <circle cx="7.2" cy="20" r="2.7" {...t} style={animada ? { animationDelay: '260ms' } : undefined} />
    </svg>
  );
}
