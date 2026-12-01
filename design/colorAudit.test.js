// Unit tests for colorAudit.js. Run: node colorAudit.test.js (or load both files in a browser and check the console).
if (typeof require !== 'undefined' && !globalThis.ColorAudit) require('./colorAudit.js');
(function () {
  const A = globalThis.ColorAudit, fails = [];
  const near = (v, r, t, m) => { if (Math.abs(v - r) > t) fails.push(m + ': got ' + v.toFixed(3) + ', expected ' + r); };
  const ref = [['#CDA33F',.736,.126,86,2.36,8.91],['#D4B038',.769,.139,92,2.09,10.07],['#D3AF56',.768,.116,87,2.09,10.04],['#DEB834',.794,.147,92,1.91,11.01],['#F0CB51',.852,.144,92,1.57,13.37],['#FED105',.874,.178,93,1.46,14.34],['#05294B',.277,.074,251,14.73,1.43],['#0F365C',.328,.080,251,12.33,1.70],['#163B6D',.355,.096,257,11.17,1.88],['#184268',.370,.080,249,10.41,2.02],['#80C8F0',.800,.092,234,1.84,11.44],['#9D9D9D',.696,0,null,2.71,7.74]];
  ref.forEach(([h, L, C, H, w, b]) => { const o = A.oklch(h); near(o.l, L, .002, h + ' OKLCH L'); near(o.c, C, .002, h + ' OKLCH C'); if (H != null) near(o.h, H, 1, h + ' OKLCH H'); near(A.contrast(h, '#FFFFFF'), w, .02, h + ' vs white'); near(A.contrast(h, '#000000'), b, .02, h + ' vs black'); });
  [['CDA33F','D4B038',4.6],['CDA33F','D3AF56',3.7],['CDA33F','DEB834',6.8],['CDA33F','F0CB51',10.7],['CDA33F','FED105',14.0],['D4B038','D3AF56',4.0],['D4B038','DEB834',2.5],['D4B038','F0CB51',6.9],['D4B038','FED105',10.0],['D3AF56','DEB834',5.6],['D3AF56','F0CB51',8.2],['D3AF56','FED105',12.5],['DEB834','F0CB51',4.8],['DEB834','FED105',7.5],['F0CB51','FED105',5.3],['05294B','0F365C',4.3],['05294B','163B6D',6.7],['05294B','184268',8.2],['0F365C','163B6D',3.0],['0F365C','184268',4.0],['163B6D','184268',3.6],['DEB834','80C8F0',49.0],['DEB834','9D9D9D',28.2],['80C8F0','9D9D9D',20.9]]
    .forEach(([a, b, v]) => near(A.deltaE2000('#' + a, '#' + b), v, .2, a + '–' + b + ' ΔE00'));
  [['#CDA33F','#184268',4.41],['#FED105','#05294B',10.06],['#163B6D','#9D9D9D',4.12],['#184268','#9D9D9D',3.84],['#80C8F0','#9D9D9D',1.48]].forEach(([a, b, v]) => near(A.contrast(a, b), v, .02, a + '/' + b + ' contrast'));
  console[fails.length ? 'error' : 'log'](fails.length ? fails.length + ' color audit test(s) failed:\n' + fails.join('\n') : 'colorAudit: all tests passed');
  if (typeof module !== 'undefined') module.exports = fails;
})();
