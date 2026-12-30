/* Placeholder portraits for preview mode only (drawn, not real people). */
window.RBZ_DEMO_PHOTO = function (i) {
  var bg = ['#3b3426', '#2d3a3a', '#3a2d33', '#2f3340', '#3d3a2a', '#2a3a2f'][i % 6];
  var skin = ['#c68e64', '#a8714c', '#d9a77f', '#8d5a3b', '#b98059', '#e0b08a'][i % 6];
  var hair = ['#1c1611', '#2b1d14', '#120e0b', '#3a2a1c', '#1a1a1a', '#24170f'][i % 6];
  var shirt = ['#111', '#1d1d1d', '#0f1a1a', '#1a1111', '#121620', '#161410'][i % 6];
  var long = i % 3 === 1;
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">' +
    '<rect width="300" height="400" fill="' + bg + '"/>' +
    (long ? '<path d="M78 170 Q70 300 95 330 L205 330 Q230 300 222 170 Z" fill="' + hair + '"/>' : '') +
    '<path d="M40 400 Q45 300 150 290 Q255 300 260 400 Z" fill="' + shirt + '"/>' +
    '<path d="M128 255 h44 v45 q-22 14 -44 0 z" fill="' + skin + '"/>' +
    '<ellipse cx="150" cy="185" rx="62" ry="78" fill="' + skin + '"/>' +
    '<path d="M86 175 Q88 100 150 100 Q214 100 214 175 Q200 130 150 128 Q102 130 86 175 Z" fill="' + hair + '"/>' +
    '<path d="M120 300 L150 330 L180 300" fill="none" stroke="#d4af37" stroke-width="5"/>' +
    '</svg>';
  return 'data:image/svg+xml;base64,' + btoa(svg);
};
