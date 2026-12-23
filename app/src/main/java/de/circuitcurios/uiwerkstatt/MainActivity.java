package de.circuitcurios.uiwerkstatt;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** An offline shell; only the bundled, trusted editor receives the bridge. */
public final class MainActivity extends Activity {
    private static final String HOME = "https://ui-workshop.local/index.html";
    private static final int OPEN = 10, SAVE = 11;
    private static final int MAX_EXPORT = 24 * 1024 * 1024;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private File pendingFile;
    private boolean saveInProgress;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null && state.getBoolean("saveInProgress")) {
            String name = state.getString("pendingFile");
            if (name != null && name.matches("export-[A-Za-z0-9._-]+\\.tmp")) {
                pendingFile = new File(getCacheDir(), name);
                saveInProgress = pendingFile.exists();
            }
        }
        web = new WebView(this);
        web.setBackgroundColor(0xff181a1d);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // Only user-selected SAF files.
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        web.addJavascriptInterface(new AppBridge(), "AndroidWerkstatt");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !HOME.equals(req.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                if (HOME.equals(req.getUrl().toString()) && "GET".equals(req.getMethod())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                          Collections.singletonMap("Cache-Control", "no-store"), getAssets().open("index.html"));
                    } catch (IOException ignored) { }
                }
                // No network access, and no direct file access via this origin.
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
                try { startActivityForResult(intent, OPEN); }
                catch (ActivityNotFoundException e) { fileCallback.onReceiveValue(null); fileCallback = null; show("Keine Dateiauswahl verfügbar."); }
                return true;
            }
        });
        // The WebView itself must have a smaller *measured* viewport: padding a
        // WebView does not reliably move its HTML viewport away from system UI.
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff181a1d);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            // Explicit ownership: the decor does not apply the same safe area.
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                // Immersive bars are hidden during normal work. Always preserve
                // the physical cutout; respect visible bars/caption and keyboard.
                android.graphics.Insets cutout = insets.getInsetsIgnoringVisibility(
                        WindowInsets.Type.displayCutout());
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                android.graphics.Insets safe = android.graphics.Insets.max(cutout, bars);
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(Math.max(safe.left, ime.left), Math.max(safe.top, ime.top),
                        Math.max(safe.right, ime.right), Math.max(safe.bottom, ime.bottom));
                return WindowInsets.CONSUMED;
            });
        }
        // API 26–29 use the standard decor fitting/adjustResize behavior.
        setContentView(root);
        root.requestApplyInsets();
        enterFullscreen();
        web.loadUrl(HOME);
    }

    // Edge swipes can reveal the system navigation temporarily; don't force
    // bars closed while the user is interacting with the system overlay.
    @SuppressWarnings("deprecation")
    private void enterFullscreen() {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterFullscreen();
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        if (hasWindowFocus()) enterFullscreen();
    }

    private void show(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }

    private final class AppBridge {
        @JavascriptInterface public void saveFile(String suggestedName, String content, String type) {
            final String mime = type != null && type.startsWith("text/html") ? "text/html" : "application/json";
            final String suffix = mime.equals("text/html") ? ".html" : ".ui.json";
            String name = (suggestedName == null ? "Entwurf" : suggestedName)
                .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
            if (name.length() > 200) name = name.substring(0, 180) + suffix;
            if (name.isEmpty() || !name.endsWith(suffix)) name = "Entwurf" + suffix;
            final String filename = name;
            if (content == null || content.length() > MAX_EXPORT) { runOnUiThread(() -> show("Datei zu groß.")); return; }
            final byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_EXPORT) { runOnUiThread(() -> show("Datei zu groß.")); return; }
            runOnUiThread(() -> {
                if (saveInProgress) { show("Eine Dateiauswahl ist bereits geöffnet."); return; }
                try {
                    pendingFile = File.createTempFile("export-", ".tmp", getCacheDir());
                    try (OutputStream out = new FileOutputStream(pendingFile)) { out.write(bytes); }
                    saveInProgress = true;
                    Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    save.addCategory(Intent.CATEGORY_OPENABLE);
                    save.setType(mime);
                    save.putExtra(Intent.EXTRA_TITLE, filename);
                    startActivityForResult(save, SAVE);
                } catch (Exception e) { clearSave(); show("Speichern nicht möglich."); }
            });
        }
    }

    private void clearSave() {
        if (pendingFile != null) pendingFile.delete();
        pendingFile = null;
        saveInProgress = false;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == OPEN) {
            ValueCallback<Uri[]> callback = fileCallback; fileCallback = null;
            if (callback != null) callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
        } else if (requestCode == SAVE) {
            Uri uri = data == null ? null : data.getData();
            if (resultCode == RESULT_OK && uri != null && pendingFile != null) {
                try (InputStream in = new FileInputStream(pendingFile); OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("No output stream");
                    byte[] buffer = new byte[16384]; int n;
                    while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                    show("Datei gespeichert.");
                } catch (IOException e) { show("Datei konnte nicht gespeichert werden."); }
            }
            clearSave();
        }
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("saveInProgress", saveInProgress);
        if (pendingFile != null) out.putString("pendingFile", pendingFile.getName());
    }

    @Override protected void onPause() {
        if (web != null) web.evaluateJavascript("if(window.androidPersist)window.androidPersist()", null);
        super.onPause();
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("Boolean(window.androidBack && window.androidBack())", value -> {
            if ("true".equals(value)) return;
            new AlertDialog.Builder(this).setTitle("UI-Werkstatt schließen?")
                .setMessage("Der Entwurf bleibt lokal auf diesem Gerät gespeichert.")
                .setNegativeButton("Weiterarbeiten", null).setPositiveButton("Schließen", (d, w) -> finish()).show();
        });
    }
    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (isFinishing()) clearSave();
        if (web != null) { web.removeJavascriptInterface("AndroidWerkstatt"); web.destroy(); web = null; }
        super.onDestroy();
    }
}
