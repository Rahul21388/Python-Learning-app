// Test builds (eas.json "preview" profile sets APP_VARIANT=preview) install
// as a separate app, "Learn Python (Test)", so they sit beside the Play Store
// version instead of replacing it and its saved progress. Every other build
// uses app.json unchanged.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== "preview") return config;
  return {
    ...config,
    name: `${config.name} (Test)`,
    android: { ...config.android, package: `${config.android.package}.preview` },
    ios: { ...config.ios, bundleIdentifier: `${config.ios.bundleIdentifier}.preview` },
  };
};
