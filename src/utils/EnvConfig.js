require('dotenv').config();
module.exports = {
  BASE_URL: process.env.BASE_URL || 'https://testautomationpractice.blogspot.com/',
  HEADLESS: process.env.HEADLESS || 'true',
  TIMEOUT: process.env.TIMEOUT || '30000'
};
