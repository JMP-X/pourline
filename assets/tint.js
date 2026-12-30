'use strict';
// Runs in the browser page only, before the first paint. iOS colors the bar behind its clock from the page,
// so the page has to start in the chosen scheme. app.js keeps the two papers, day then night, in 'paper'.
if (!window.Native && location.protocol === 'http:') {
  const root = document.documentElement; root.classList.add('web');
  let papers = ['#fbfcfd', '#14236a'];
  try { papers = JSON.parse(localStorage.getItem('paper')) || papers; } catch (e) {}
  const c = papers[matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0];
  if (/^#[0-9a-f]{6}$/.test(c)) root.style.setProperty('--paper', c);
}
