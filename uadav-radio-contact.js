(function (g) {
  'use strict';
  const format = /^[+0-9 ()-]+$/;
  function parse(value) {
    const raw = String(value ?? '').trim();
    if (!raw || raw.length > 40 || !format.test(raw)) return '';
    const compact = raw.replace(/[ ()-]/g, '');
    return /^\+[1-9][0-9]{7,14}$/.test(compact) ? compact : '';
  }
  function whatsappURL(value) {
    const e164 = parse(value);
    return e164 ? 'https://wa.me/' + e164.slice(1) : '';
  }
  g.UADAVRadioContact = Object.freeze({parse, whatsappURL});
})(globalThis);
