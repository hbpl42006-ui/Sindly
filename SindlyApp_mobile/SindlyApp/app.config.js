// Dynamic Expo config (replaces app.json). API URL is injected at build time
// through EXPO_PUBLIC_API_BASE_URL (see eas.json); HTTPS only, no cleartext traffic.
const fs = require("fs");
const gServices = fs.existsSync("./google-services.json") ? { googleServicesFile: "./google-services.json" } : {};

module.exports = () => ({
  expo: {
    "name": "Sindly",
    "slug": "sindly",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "backgroundColor": "#FAFAFA",
    "splash": {
        "image": "./assets/splash-icon.png",
        "resizeMode": "contain",
        "backgroundColor": "#FFFFFF"
    },
    "ios": {
        "supportsTablet": true,
        "bundleIdentifier": "com.sindly.customerapp"
    },
    "android": {
        "package": "com.sindly.customerapp",
        ...gServices,
        "adaptiveIcon": {
            "backgroundColor": "#FFFFFF",
            "foregroundImage": "./assets/android-icon-foreground.png",
            "backgroundImage": "./assets/android-icon-background.png",
            "monochromeImage": "./assets/android-icon-monochrome.png"
        },
        "predictiveBackGestureEnabled": false
    },
    "web": {
        "favicon": "./assets/favicon.png"
    },
    "extra": {
      "eas": {
        "projectId": "89a8aaa0-1d7f-4dfb-a280-ecec61ef7593"
      }
    },
    "plugins": [
        "expo-secure-store",
        ["expo-notifications", { "color": "#FF6A1A" }],
        "@maplibre/maplibre-react-native",
        ["expo-location", { "locationWhenInUsePermission": "Sindly uses your location to pin your delivery address on the map so the rider can find you." }],
        ["expo-image-picker", { "photosPermission": "Sindly needs access to your photos so you can add product pictures.", "cameraPermission": "Sindly needs the camera so you can photograph your products." }]
    ]
},
});
