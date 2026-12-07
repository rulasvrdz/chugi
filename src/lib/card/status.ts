export type CardProgress = {
  // Sellos vigentes del cliente (confirmados, sin canjear y sin vencer).
  stamps: number;
  // Sellos que pide el programa para ganar el premio.
  required: number;
  // Descripción del premio, por ejemplo "1 café gratis".
  reward: string;
};

export type CardStatus = {
  title: string;
  detail: string;
  // true cuando ya puede canjear. El botón Canjear depende solo de este valor.
  ready: boolean;
};

// Texto que encabeza la tarjeta según el avance. La regla (cuántos sellos hacen falta) vive
// en la base; aquí solo se decide cómo se le habla al cliente.
export function describeCardStatus({
  stamps,
  required,
  reward,
}: CardProgress): CardStatus {
  const ready = stamps >= required;

  // Textos provisionales: se pueden afinar (primera visita, a un sello de ganar) sin tocar
  // `ready`, que es lo único que habilita Canjear.
  if (ready) {
    return {
      title: '¡Tu premio está listo!',
      detail: `Canjéalo en caja: ${reward}.`,
      ready,
    };
  }
  return {
    title: `${stamps} de ${required} sellos`,
    detail: `Te faltan ${required - stamps} para: ${reward}.`,
    ready,
  };
}
