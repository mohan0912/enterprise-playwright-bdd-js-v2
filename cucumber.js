// cucumber.js
module.exports = {
  default: [
    '--require src/hooks/hooks.js',
    '--require src/steps/**/*.js',
    '--format progress',
    '--publish-quiet'
  ].join(' ')
};
