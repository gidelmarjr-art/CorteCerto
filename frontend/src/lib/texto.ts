/** "Rafa, Téo e Duda" */
export const juntar = (nomes: readonly string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');
/** O tamanho do título encolhe só quando a maior palavra não caberia na coluna. A coluna precisa ser um "@container". */
export const queCabe = (texto: string, tamanho: string) => ({ fontSize: `min(${tamanho}, ${Math.round(168 / Math.max(1, ...texto.split(/\s+/).map((p) => p.length)))}cqw)` });
