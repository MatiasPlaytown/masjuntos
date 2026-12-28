/* País: Argentina es siempre el default. Paraguay sólo si el dominio lo dice. */
export const PAISES = {
  ar: { club: 'playar', ani: /^54\d{10}$/ },
  py: { club: 'playpy', ani: /^595\d{8,9}$/ },
};
export const esPais = l => Object.hasOwn(PAISES, l);
