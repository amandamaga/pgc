// Moeda do jogo, vista de cima: borda escura, aro interno e brilho no canto.
// Continua sendo uma moeda por elemento (pedido da Luiza): só muda o desenho.
// Desenho simples de propósito: precisa funcionar de 9 px (faixa do placar) a 34 px.
export function Coin({ size }: { size: number }) {
  const small = size < 12;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flexShrink: 0, display: "block" }}>
      <circle cx="12" cy="12" r="11.2" fill="#F5B800" stroke="#B88400" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="7.6" fill="#FFD900" stroke="#E0A200" strokeWidth={small ? 0 : 1.3} />
      {!small && <ellipse cx="8.4" cy="7.8" rx="2.6" ry="1.5" fill="#FFF6C2" opacity="0.9" transform="rotate(-35 8.4 7.8)" />}
    </svg>
  );
}
