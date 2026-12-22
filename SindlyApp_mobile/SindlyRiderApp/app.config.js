// Extends app.json. Enables Firebase (needed for Android push) only when google-services.json is present.
const fs = require("fs");
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(fs.existsSync("./google-services.json") ? { googleServicesFile: "./google-services.json" } : {}),
  },
});
