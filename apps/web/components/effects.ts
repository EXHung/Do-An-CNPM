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
