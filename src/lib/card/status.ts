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

  // TODO(human): decide el tono de cada estado (2 a 10 líneas). Los textos de abajo son un
  // valor por defecto que funciona. Estados a considerar: 0 sellos (primera visita),
  // avance intermedio, a 1 sello de ganar, y premio listo. `ready` no se debe tocar.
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
