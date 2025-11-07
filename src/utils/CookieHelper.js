const Logger = require('./Logger');

class CookieHelper {
  static async setCookie(context, cookie) {
    if (!context) throw new Error('CookieHelper.setCookie requires a BrowserContext');
    await context.addCookies([cookie]);
    Logger.debug('Cookie set', cookie.name || cookie);
  }

  static async getCookies(context, url) {
    if (!context) throw new Error('CookieHelper.getCookies requires a BrowserContext');
    return await context.cookies(url);
  }

  static async clearCookies(context) {
    if (!context) throw new Error('CookieHelper.clearCookies requires a BrowserContext');
    await context.clearCookies();
  }

  static toCookieHeader(cookies = []) { return cookies.map((c) => `${c.name}=${c.value}`).join('; '); }

  static async syncToAxios(axiosInstance, context, url) {
    const cookies = await CookieHelper.getCookies(context, url);
    const header = CookieHelper.toCookieHeader(cookies);
    if (header) axiosInstance.defaults.headers.common['Cookie'] = header;
    Logger.debug('Cookies synced to axios', header);
  }
}

module.exports = CookieHelper;
