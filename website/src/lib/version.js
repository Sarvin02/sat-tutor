// Which build of the site this is: the short id of the commit it was made from (see vite.config.js).
export const VERSION = typeof __BUILD__ === 'undefined' ? 'dev' : __BUILD__;
