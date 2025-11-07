const { request } = require('@playwright/test');
const crypto = require('crypto');
const fs = require('fs');
const Ajv = require('ajv');
const WebSocket = require('ws');
const { AllureHelper } = require('../helpers/AllureHelper');
const { RealtimeClient } = require('./RealtimeClient');
const { EnvConfig } = require('@helpers/EnvConfig');

/**
 * @typedef {Object} AuthOptions
 * @property {{user:string,pass:string}=} basicAuth - Basic authentication credentials.
 * @property {{user:string,pass:string}=} digestAuth - Digest authentication credentials.
 * @property {{tokenUrl:string,clientId:string,clientSecret:string,scope?:string}=} oauth2 - OAuth2 credentials.
 * @property {{pfxPath:string,passphrase?:string}=} clientCert - Client certificate options.
 * @property {Record<string,string>=} headers - Additional headers.
 * @property {string=} token - Bearer token for Authorization.
 * @property {Record<string,string>|Array<any>=} cookies - Cookie object or array.
 */

/**
 * ApiClient - provides API request handling via Playwright's request API.
 * Supports multiple authentication types, schema validation, multipart uploads,
 * WebSocket/SSE, and Allure logging.
 */
class ApiClient {
  /**
   * Initialize a new API client.
   * @param {string} envName - Environment name.
   * @param {string} userKey - User key.
   * @param {AuthOptions} [authOptions={}] - Authentication options.
   */
  constructor(envName, userKey, authOptions = {}) {
    const config = EnvConfig.loadEnv(envName);
    this.baseUrl = EnvConfig.getBaseUrl(envName).replace(/\/$/, '');

    const user = EnvConfig.getUser(envName, userKey);
    this.authOptions = Object.assign({}, authOptions, {
      basicAuth: authOptions.basicAuth ?? { user: user.username, pass: user.password },
    });

    this.defaultHeaders = { 'Content-Type': 'application/json' };
    this.oauthToken = undefined;
    this.oauthExpiry = undefined;
    this.ajv = new Ajv();
    this.context = undefined;
  }

  /**
   * Create a new Playwright request context.
   * @param {Record<string,string>} [extraHeaders={}] - Extra headers to include.
   * @returns {Promise<import('@playwright/test').APIRequestContext>} The new context.
   */
  async newContext(extraHeaders = {}) {
    const headers = Object.assign({}, this.defaultHeaders, extraHeaders);

    if (this.authOptions.token) {
      headers['Authorization'] = `Bearer ${this.authOptions.token}`;
    } else if (this.authOptions.basicAuth) {
      const creds = Buffer.from(`${this.authOptions.basicAuth.user}:${this.authOptions.basicAuth.pass}`).toString('base64');
      headers['Authorization'] = `Basic ${creds}`;
    } else if (this.authOptions.oauth2) {
      if (!this.oauthToken || this.isTokenExpired()) {
        this.oauthToken = await this.fetchOAuth2Token();
      }
      headers['Authorization'] = `Bearer ${this.oauthToken}`;
    }

    if (this.authOptions.headers) Object.assign(headers, this.authOptions.headers);

    let normalizedCookies = undefined;
    if (this.authOptions.cookies) {
      if (Array.isArray(this.authOptions.cookies)) {
        normalizedCookies = this.authOptions.cookies;
      } else {
        const domain = new URL(this.baseUrl).hostname;
        normalizedCookies = Object.entries(this.authOptions.cookies).map(([name, value]) => ({
          name,
          value,
          domain,
          path: '/',
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: 'Lax',
        }));
      }
    }

    const options = {
      extraHTTPHeaders: headers,
      storageState: normalizedCookies ? { cookies: normalizedCookies } : undefined,
    };

    if (this.authOptions.clientCert) {
      options.clientCertificates = [
        {
          origin: this.baseUrl,
          pfxPath: this.authOptions.clientCert.pfxPath,
          passphrase: this.authOptions.clientCert.passphrase ?? '',
        },
      ];
    }

    return await request.newContext(options);
  }

  /**
   * Perform a PATCH request.
   * @param {string} path - API path.
   * @param {any} body - Request payload.
   * @param {object=} pathParams - Path parameters.
   * @param {object=} queryParams - Query parameters.
   * @returns {Promise<import('@playwright/test').APIResponse>} Response.
   */
  async patch(path, body, pathParams, queryParams) {
    const ctx = await this.newContext();
    const response = await ctx.patch(this.buildUrl(path, pathParams, queryParams), { data: body });
    await this.logAllure('PATCH', response, body);
    return response;
  }

  /**
   * Perform a GET request.
   * @param {string} path - API path.
   * @param {object=} pathParams - Path parameters.
   * @param {object=} queryParams - Query parameters.
   * @returns {Promise<import('@playwright/test').APIResponse>} Response.
   */
  async get(path, pathParams, queryParams) {
    if (this.authOptions.digestAuth) return this.digestAuthRequest('GET', path, undefined, pathParams, queryParams);
    const ctx = await this.newContext();
    const response = await ctx.get(this.buildUrl(path, pathParams, queryParams));
    await this.logAllure('GET', response);
    return response;
  }

  /**
   * Perform a POST request.
   * @param {string} path - API path.
   * @param {any} body - Request body.
   * @param {object=} pathParams - Path parameters.
   * @param {object=} queryParams - Query parameters.
   * @returns {Promise<import('@playwright/test').APIResponse>} Response.
   */
  async post(path, body, pathParams, queryParams) {
    if (this.authOptions.digestAuth) return this.digestAuthRequest('POST', path, body, pathParams, queryParams);
    const ctx = await this.newContext();
    const response = await ctx.post(this.buildUrl(path, pathParams, queryParams), { data: body });
    await this.logAllure('POST', response, body);
    return response;
  }

  /**
   * Perform a PUT request.
   * @param {string} path - API path.
   * @param {any} body - Request body.
   * @param {object=} pathParams - Path parameters.
   * @param {object=} queryParams - Query parameters.
   * @returns {Promise<import('@playwright/test').APIResponse>} Response.
   */
  async put(path, body, pathParams, queryParams) {
    if (this.authOptions.digestAuth) return this.digestAuthRequest('PUT', path, body, pathParams, queryParams);
    const ctx = await this.newContext();
    const response = await ctx.put(this.buildUrl(path, pathParams, queryParams), { data: body });
    await this.logAllure('PUT', response, body);
    return response;
  }

  /**
   * Perform a DELETE request.
   * @param {string} path - API path.
   * @param {object=} pathParams - Path parameters.
   * @param {object=} queryParams - Query parameters.
   * @returns {Promise<import('@playwright/test').APIResponse>} Response.
   */
  async delete(path, pathParams, queryParams) {
    const ctx = await this.newContext();
    const response = await ctx.delete(this.buildUrl(path, pathParams, queryParams));
    await this.logAllure('DELETE', response);
    return response;
  }

  /**
   * Log the request and response to Allure.
   * @param {string} method - HTTP method.
   * @param {import('@playwright/test').APIResponse} response - Response object.
   * @param {any=} requestBody - Optional request body.
   */
  async logAllure(method, response, requestBody) {
    try {
      const status = response.status();
      const text = await response.text().catch(() => '(non-text response)');
      const log = [
        `➡️ [${method}] ${response.url()}`,
        requestBody ? `📦 Body: ${JSON.stringify(requestBody, null, 2)}` : '',
        `⬅️ [${status}]`,
        text.length < 5000 ? text : '(Response too large)',
      ]
        .filter(Boolean)
        .join('\n');

      AllureHelper.addBufferAttachment(`API ${method} ${response.url()}`, 'text/plain', log);
    } catch (err) {
      console.warn('[ApiClient] Allure logging failed:', err);
    }
  }
}

module.exports = { ApiClient };
