package ru.oneday.psychology;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.concurrent.ThreadLocalRandom;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String TODAY = "ru.oneday.psychology.OPEN_TODAY";
    private static final int SKY = Color.rgb(244, 248, 255);
    private WebView web;
    private Progress progress;
    private boolean showTipOnLaunch;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        showTipOnLaunch = saved == null;
        progress = new Progress(this);
        progress.start();
        getWindow().setStatusBarColor(SKY);
        getWindow().setNavigationBarColor(SKY);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
            View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web = new WebView(this);
        web.setBackgroundColor(SKY);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new ReaderBridge(), "Reader");
        web.setWebViewClient(new AssetClient(getAssets()));
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onResume() {
        super.onResume();
        Reminders.schedule(this);
        web.evaluateJavascript("window.refreshReader?.()", null);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (TODAY.equals(intent.getAction())) web.evaluateJavascript("window.openToday?.()", null);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack?.() ?? false", handled -> {
            if (!"true".equals(handled)) super.onBackPressed();
        });
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        Reminders.schedule(this);
        web.evaluateJavascript("window.refreshReader?.()", null);
    }

    final class ReaderBridge {
        @JavascriptInterface public boolean showTipOnLaunch() {
            return showTipOnLaunch;
        }

        @JavascriptInterface public String appVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException impossible) {
                throw new IllegalStateException(impossible);
            }
        }

        @JavascriptInterface public synchronized int nextTip(int count) {
            if (count < 1 || count > 63) return -1;
            SharedPreferences settings = getPreferences(MODE_PRIVATE);
            long all = (1L << count) - 1;
            long seen = settings.getLong("startupTipsSeen", 0) & all;
            if (seen == all) seen = 0;
            long available = all & ~seen;
            int choice = ThreadLocalRandom.current().nextInt(Long.bitCount(available));
            while (choice-- > 0) available &= available - 1;
            int index = Long.numberOfTrailingZeros(available);
            settings.edit().putLong("startupTipsSeen", seen | (1L << index)).apply();
            return index;
        }

        @JavascriptInterface public int textSize() {
            int saved = getPreferences(MODE_PRIVATE).getInt("textSize", 2);
            return saved >= 0 && saved <= 5 ? saved : 2;
        }

        @JavascriptInterface public void saveTextSize(int index) {
            if (index >= 0 && index <= 5) {
                getPreferences(MODE_PRIVATE).edit().putInt("textSize", index).apply();
            }
        }

        @JavascriptInterface public String state() {
            LocalDate today = LocalDate.now();
            try {
                return new JSONObject().put("read", progress.readCount())
                    .put("passed", progress.passedAnswers()).put("available", progress.available(today))
                    .put("notifications", Reminders.notificationsAllowed(MainActivity.this))
                    .put("exact", Reminders.exactAllowed(MainActivity.this)).toString();
            } catch (JSONException impossible) {
                throw new IllegalStateException(impossible);
            }
        }

        @JavascriptInterface public void acceptAnswer(int index) {
            progress.acceptAnswer(index, LocalDate.now());
        }

        @JavascriptInterface public boolean markRead() {
            if (!progress.markRead(LocalDate.now())) return false;
            runOnUiThread(() -> {
                Reminders.clear(MainActivity.this);
                Reminders.schedule(MainActivity.this);
            });
            return true;
        }

        @JavascriptInterface public void enableReminders() {
            runOnUiThread(() -> {
                if (!Reminders.notificationsAllowed(MainActivity.this)) {
                    boolean asked = getPreferences(MODE_PRIVATE).getBoolean("asked", false);
                    if (Build.VERSION.SDK_INT >= 33 && !asked) {
                        getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
                        requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
                        return;
                    }
                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                } else if (Build.VERSION.SDK_INT >= 31 && !Reminders.exactAllowed(MainActivity.this)) {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + getPackageName())));
                }
            });
        }
    }

    private static final class AssetClient extends WebViewClient {
        private final AssetManager assets;

        AssetClient(AssetManager assets) { this.assets = assets; }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri location = request.getUrl();
            String name = location.getLastPathSegment();
            if ("https".equals(location.getScheme()) && HOST.equals(location.getHost()) && name != null &&
                name.matches("index\\.html|(?:reader|course|app-experience|experience-preset|experience-appearance|image-camera|launch-animation|reading-scroll)\\.js|"
                    + "(?:style|app-presentation|wave-masks)\\.css|day-[1-7]\\.(?:avif|webp|jpg|png)|literata\\.ttf|about-28[bc]\\.png")) {
                String mime = name.endsWith(".ttf") ? "font/ttf" :
                    name.endsWith(".png") ? "image/png" : name.endsWith(".avif") ? "image/avif" :
                    name.endsWith(".jpg") ? "image/jpeg" : name.endsWith(".webp") ? "image/webp" :
                    name.endsWith(".js") ? "text/javascript" :
                    name.endsWith(".css") ? "text/css" : "text/html";
                try {
                    String encoding = mime.startsWith("text/") ? "UTF-8" : null;
                    return new WebResourceResponse(mime, encoding, assets.open(name));
                } catch (IOException ignored) {
                    // A missing asset uses the same response as a disallowed URL.
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                new ByteArrayInputStream(new byte[0]));
        }
    }
}
