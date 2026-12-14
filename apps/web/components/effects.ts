export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i=0; i<48; i++) {
    const bit = document.createElement('i');
    bit.className = 'orbit-confetti';
    bit.style.backgroundColor = ['#8060ff','#40c3d8','#ffba53','#ef77ab'][i%4];
    document.body.appendChild(bit);
    const x = (Math.random() - .5)*85;
    const animation = bit.animate([
      {transform:'translate(0,0)'},
      {transform:'translate('+x*.7+'vw,-'+(10+Math.random()*28)+'vh) rotate(210deg)',offset:.38},
      {transform:'translate('+x+'vw,55vh) rotate(650deg)',opacity:0}
    ], {duration:850+Math.random()*450, easing:'ease-out'});
    animation.finished.finally(()=>bit.remove());
  }
}

export function sparkle(source: Element | null) {
  if (!source || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = source.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ['#8060ff', '#40c3d8', '#ffba53', '#ef77ab'];
  for (let i = 0; i < 12; i++) {
    const spark = document.createElement('i');
    spark.className = 'orbit-spark';
    const color = colors[i % colors.length];
    spark.style.color = color;
    spark.style.backgroundColor = color;
    spark.style.left = `${cx - 3}px`;
    spark.style.top = `${cy - 3}px`;
    document.body.appendChild(spark);
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35;
    const dist = 22 + Math.random() * 22;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const animation = spark.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0 },
      ],
      { duration: 480 + Math.random() * 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    animation.finished.finally(() => spark.remove());
  }
}
