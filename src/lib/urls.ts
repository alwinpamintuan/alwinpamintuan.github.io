export const siteOrigin = 'https://alwinpamintuan.github.io';

/** Stable résumé route shared by pages, downloads and local verification. */
export const siteBase = '/resume/';
export const sitePath = (path = ''): string => `${siteBase}${path.replace(/^\/+/, '')}`;
