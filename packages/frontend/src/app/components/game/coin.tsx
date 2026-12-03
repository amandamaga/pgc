// Moeda do jogo, vista de cima: borda escura, aro interno e brilho no canto.
// Continua sendo uma moeda por elemento (pedido da Luiza): só muda o desenho.
// Desenho simples de propósito: precisa funcionar de 9 px (faixa do placar) a 34 px.
// O tamanho pode ser número (px) ou o texto de u() ("calc(11px * var(--ui, 1))").
// Vai no style, e não nos atributos width/height: alguns navegadores não aceitam
// calc()/var() em atributo de SVG, e a moeda ocupava a largura toda (moedas
// gigantes na coleta de 01/12/2026, em notebooks Windows).
export function Coin({ size }: { size: number | string }) {
  // Para o detalhe do desenho, lê o número em px de dentro do calc() (sem a escala).
  const px = typeof size === "number" ? size : parseFloat(String(size).replace(/^calc\(/, ""));
  const small = px < 12;
  return (
    <svg viewBox="0 0 24 24" aria-hidden
      style={{ width: size, height: size, flexShrink: 0, display: "block" }}>
      <circle cx="12" cy="12" r="11.2" fill="#F5B800" stroke="#B88400" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="7.6" fill="#FFD900" stroke="#E0A200" strokeWidth={small ? 0 : 1.3} />
      {!small && <ellipse cx="8.4" cy="7.8" rx="2.6" ry="1.5" fill="#FFF6C2" opacity="0.9" transform="rotate(-35 8.4 7.8)" />}
    </svg>
  );
}
