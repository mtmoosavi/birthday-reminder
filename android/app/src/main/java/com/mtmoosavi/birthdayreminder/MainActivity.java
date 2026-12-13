package com.mtmoosavi.birthdayreminder;

import android.os.Build;
import android.view.WindowManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(PeopleContactsPlugin.class);
        registerPlugin(BackupDocumentsPlugin.class);
        registerPlugin(DriveBackupPlugin.class);
        registerPlugin(StoreBillingPlugin.class);
        registerPlugin(TodayWidgetPlugin.class);
        super.onCreate(savedInstanceState);

        // Let content use the full display. System bars remain available on a
        // swipe and automatically recede, while Android continues to own Back
        // and the keyboard.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams attributes = getWindow().getAttributes();
            attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attributes);
            WebView webView = getBridge().getWebView();
            ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
                sendCutoutInsets(webView, insets);
                return insets;
            });
            getBridge().addWebViewListener(new WebViewListener() {
                @Override public void onPageLoaded(WebView view) {
                    WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(view);
                    if (insets != null) sendCutoutInsets(view, insets);
                }
            });
            ViewCompat.requestApplyInsets(webView);
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }

    private void sendCutoutInsets(WebView view, WindowInsetsCompat insets) {
        Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
        float density = view.getResources().getDisplayMetrics().density;
        int top = (int) Math.ceil(cutout.top / density);
        int bottom = (int) Math.ceil(cutout.bottom / density);
        int left = (int) Math.ceil(cutout.left / density);
        int right = (int) Math.ceil(cutout.right / density);
        String script = "if(document.documentElement){const s=document.documentElement.style;"
            + "s.setProperty('--native-cutout-top','" + top + "px');"
            + "s.setProperty('--native-cutout-bottom','" + bottom + "px');"
            + "s.setProperty('--native-cutout-left','" + left + "px');"
            + "s.setProperty('--native-cutout-right','" + right + "px');}";
        view.evaluateJavascript(script, null);
    }
}
