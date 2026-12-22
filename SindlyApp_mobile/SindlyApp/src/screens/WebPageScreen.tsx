import { RouteProp, useRoute } from "@react-navigation/native";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { WebView } from "react-native-webview";
import { colors } from "../theme/colors";
import { AccountStackParamList } from "../navigation/types";

// Policy pages are served by sindly.store; hide the site's own header/footer inside the app.
const HIDE_CHROME = `
  (function(){
    var s=document.createElement('style');
    s.innerHTML='header,footer,nav{display:none !important} main{padding-top:8px !important}';
    document.head.appendChild(s);
  })(); true;
`;

export function WebPageScreen() {
  const route = useRoute<RouteProp<AccountStackParamList, "WebPage">>();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <WebView
        source={{ uri: route.params.url }}
        injectedJavaScript={HIDE_CHROME}
        startInLoadingState
        renderLoading={() => (
          <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}
      />
    </View>
  );
}
