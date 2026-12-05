package com.gddentallab.manager;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CaseRemindersPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (getBridge() == null) {
            return;
        }

        WebView webView = getBridge().getWebView();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            private boolean dispatchingBack;

            @Override
            public void handleOnBackPressed() {
                if (dispatchingBack) {
                    return;
                }
                dispatchingBack = true;
                webView.evaluateJavascript(
                    "window.dispatchEvent(new Event('gd-android-back', { cancelable: true }))",
                    result -> {
                        dispatchingBack = false;
                        if ("false".equals(result)) {
                            return;
                        }
                        if (webView.canGoBack()) {
                            webView.goBack();
                        } else {
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            setEnabled(true);
                        }
                    }
                );
            }
        });
    }
}
