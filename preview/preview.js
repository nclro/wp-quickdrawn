// What the pages of the preview need of WordPress (tools/preview.php makes them): their language, wp.i18n for
// blocks/view.js, and, with ?css=…, a stylesheet of the same site loaded after the one of the extension, to
// see the colours of a theme (example-theme.css, or one of your own).
(() => {
  const asked = new URLSearchParams(location.search);
  // As Quickdrawn (src/i18n/translation.svelte.ts): the first language of the browser the preview knows,
  // unless the address asks for one.
  const languages = [asked.get('lang'), ...navigator.languages.map((tag) => tag.slice(0, 2))];
  const language = languages.find((code) => code === 'en' || code === 'fr') ?? 'en';
  document.documentElement.lang = language;
  if (language === 'fr') document.title = document.querySelector('title').dataset.fr;

  // The French of blocks/view.js (Jed, as WordPress gives it): msgid → [singular, plural].
  const messages = language === 'fr' ? JSON.parse(document.getElementById('quickdrawn-fr').textContent) : {};
  window.wp = {
    i18n: {
      __: (text) => messages[text]?.[0] || text,
      _n: (single, plural, number) => messages[single]?.[number > 1 ? 1 : 0] || (number === 1 ? single : plural),
      // What blocks/view.js writes: %s in their order, and %1$s… by their rank.
      sprintf: (format, ...values) => {
        let next = 0;
        return format.replace(/%(?:(\d+)\$)?s/g, (match, rank) => {
          const index = rank === undefined ? next++ : Number(rank) - 1;
          return String(values[index]);
        });
      },
    },
  };

  // By its full address, so that ./example-theme.css is the choice example-theme.css too.
  const sheetOf = (css) => {
    const address = css ? URL.parse(css, location.href) : null;
    return address?.origin === location.origin ? address.href : '';
  };
  const sheet = sheetOf(asked.get('css'));
  // Written by the parser, as the sheets of a theme: blocks/view.js waits for it, and reads the --quickdrawn-trait-* variables.
  // outerHTML escapes the address: a blob: address of this origin can hold " < >.
  if (sheet) document.write(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: sheet }).outerHTML);

  // The links between the pages, and those of the choices, keep what the address asks; an empty value
  // (?css=) takes it away.
  document.addEventListener('DOMContentLoaded', () => {
    for (const link of document.querySelectorAll('a[href^="?"], a[href$=".html"]')) {
      const params = new URLSearchParams(location.search);
      const asks = new URLSearchParams(link.search);
      if (asks.has('css') && sheetOf(asks.get('css')) === sheet) link.setAttribute('aria-current', 'true');
      asks.forEach((value, key) => (value ? params.set(key, value) : params.delete(key)));
      link.search = params.toString();
    }
  });
})();
