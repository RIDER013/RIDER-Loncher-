package com.rider.launcher;

import android.annotation.SuppressLint;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class LiveWallpaperService extends WallpaperService {

    private static final String VIRTUAL_HOST = "rider.local";
    private static final String LIVE_URL = "https://" + VIRTUAL_HOST + "/index.html?liveWallpaper=1";

    @Override
    public Engine onCreateEngine() {
        return new RiderLiveEngine();
    }

    private class RiderLiveEngine extends Engine {
        private final Handler mainHandler = new Handler(Looper.getMainLooper());
        private final Paint bitmapPaint = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);

        private WebView webView;
        private Bitmap fallbackBitmap;
        private boolean visible = false;
        private boolean webReady = false;
        private int surfaceWidth = 1080;
        private int surfaceHeight = 1920;

        private final BroadcastReceiver configReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                loadFallbackSnapshot();
                injectLiveConfigIntoWebView();
                drawSingleFrame();
            }
        };

        private final Runnable frameLoop = new Runnable() {
            @Override
            public void run() {
                if (!visible) return;
                drawSingleFrame();
                mainHandler.postDelayed(this, 33L);
            }
        };

        @Override
        public void onCreate(SurfaceHolder surfaceHolder) {
            super.onCreate(surfaceHolder);
            setTouchEventsEnabled(true);
            loadFallbackSnapshot();

            IntentFilter filter = new IntentFilter(WallpaperPlugin.ACTION_CONFIG_UPDATED);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(configReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(configReceiver, filter);
            }

            mainHandler.post(this::initLiveWebView);
        }

        @SuppressLint("SetJavaScriptEnabled")
        private void initLiveWebView() {
            if (webView != null) return;
            try {
                WebView view = new WebView(LiveWallpaperService.this);
                view.setBackgroundColor(Color.TRANSPARENT);
                view.setLayerType(View.LAYER_TYPE_HARDWARE, null);

                WebSettings settings = view.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                settings.setAllowFileAccess(true);
                settings.setMediaPlaybackRequiresUserGesture(false);
                settings.setUseWideViewPort(true);
                settings.setLoadWithOverviewMode(true);

                view.setWebViewClient(new WebViewClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                        Uri uri = request.getUrl();
                        if (uri != null && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                            return serveLocalAsset(uri.getPath());
                        }
                        return super.shouldInterceptRequest(v, request);
                    }

                    @Override
                    public void onPageFinished(WebView v, String url) {
                        super.onPageFinished(v, url);
                        webReady = true;
                        injectLiveConfigIntoWebView();
                        drawSingleFrame();
                    }
                });

                webView = view;
                layoutWebView(surfaceWidth, surfaceHeight);
                webView.loadUrl(LIVE_URL);
            } catch (Exception ignored) {
                // Fallback snapshot continues drawing cleanly if WebView cannot initialize
            }
        }

        private WebResourceResponse serveLocalAsset(String rawPath) {
            try {
                String cleanPath = (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath))
                    ? "index.html"
                    : rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
                cleanPath = Uri.decode(cleanPath);

                InputStream stream = getAssets().open("public/" + cleanPath);
                String mime = guessMimeType(cleanPath);
                Map<String, String> headers = new HashMap<>();
                headers.put("Access-Control-Allow-Origin", "*");
                headers.put("Cache-Control", "no-cache");

                return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, stream);
            } catch (IOException e) {
                return null;
            }
        }

        private String guessMimeType(String path) {
            String lower = path.toLowerCase(Locale.US);
            if (lower.endsWith(".html")) return "text/html";
            if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
            if (lower.endsWith(".css")) return "text/css";
            if (lower.endsWith(".json")) return "application/json";
            if (lower.endsWith(".glb")) return "model/gltf-binary";
            if (lower.endsWith(".gltf")) return "model/gltf+json";
            if (lower.endsWith(".png")) return "image/png";
            if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
            if (lower.endsWith(".webp")) return "image/webp";
            if (lower.endsWith(".svg")) return "image/svg+xml";
            if (lower.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }

        private void layoutWebView(int width, int height) {
            if (webView == null || width <= 0 || height <= 0) return;
            int wSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY);
            int hSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY);
            webView.measure(wSpec, hSpec);
            webView.layout(0, 0, width, height);
        }

        private void injectLiveConfigIntoWebView() {
            if (webView == null) return;
            mainHandler.post(() -> {
                if (webView == null) return;
                SharedPreferences prefs = getSharedPreferences(WallpaperPlugin.PREFS_NAME, Context.MODE_PRIVATE);
                String configJson = prefs.getString(WallpaperPlugin.KEY_THEME_CONFIG, "{}");

                String customWallpaperJs = "null";
                File customFile = new File(getFilesDir(), WallpaperPlugin.FILE_CUSTOM_WALLPAPER);
                if (customFile.exists() && customFile.length() > 0) {
                    try {
                        byte[] bytes = readFileBytes(customFile);
                        String b64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
                        customWallpaperJs = "'data:image/jpeg;base64," + b64 + "'";
                    } catch (IOException ignored) {
                        customWallpaperJs = "null";
                    }
                }

                String script =
                    "window.__RIDER_LIVE_CONFIG__ = " + configJson + ";" +
                    "window.__RIDER_LIVE_WALLPAPER__ = " + customWallpaperJs + ";" +
                    "window.dispatchEvent(new Event('rider-live-config-update'));";
                webView.evaluateJavascript(script, null);
            });
        }

        private void loadFallbackSnapshot() {
            File snapshotFile = new File(getFilesDir(), WallpaperPlugin.FILE_PREVIEW_SNAPSHOT);
            if (!snapshotFile.exists() || snapshotFile.length() == 0) return;
            try {
                Bitmap decoded = BitmapFactory.decodeFile(snapshotFile.getAbsolutePath());
                if (decoded != null) {
                    Bitmap old = fallbackBitmap;
                    fallbackBitmap = decoded;
                    if (old != null && !old.isRecycled()) {
                        old.recycle();
                    }
                }
            } catch (Exception ignored) {
                // Keep existing fallback bitmap if decode fails
            }
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            surfaceWidth = Math.max(width, 1);
            surfaceHeight = Math.max(height, 1);
            mainHandler.post(() -> {
                layoutWebView(surfaceWidth, surfaceHeight);
                drawSingleFrame();
            });
        }

        @Override
        public void onVisibilityChanged(boolean isVisible) {
            super.onVisibilityChanged(isVisible);
            visible = isVisible;
            mainHandler.removeCallbacks(frameLoop);
            if (isVisible) {
                if (webView != null) {
                    webView.onResume();
                }
                mainHandler.post(frameLoop);
            } else {
                if (webView != null) {
                    webView.onPause();
                }
            }
        }

        @Override
        public void onTouchEvent(MotionEvent event) {
            super.onTouchEvent(event);
            if (webView != null && webReady && event != null) {
                final MotionEvent copy = MotionEvent.obtain(event);
                mainHandler.post(() -> {
                    if (webView != null) {
                        webView.dispatchTouchEvent(copy);
                    }
                    copy.recycle();
                });
            }
        }

        private void drawSingleFrame() {
            SurfaceHolder holder = getSurfaceHolder();
            if (holder == null) return;
            Canvas canvas = null;
            try {
                canvas = holder.lockCanvas();
                if (canvas == null) return;

                canvas.drawColor(Color.parseColor("#020617"));

                if (fallbackBitmap != null && !fallbackBitmap.isRecycled()) {
                    drawCenterCropBitmap(canvas, fallbackBitmap);
                }

                if (webView != null && webReady) {
                    webView.draw(canvas);
                }
            } catch (Exception ignored) {
                // Ignore transient surface lock errors during transitions
            } finally {
                if (canvas != null) {
                    try {
                        holder.unlockCanvasAndPost(canvas);
                    } catch (Exception ignored) {
                        // Surface already destroyed
                    }
                }
            }
        }

        private void drawCenterCropBitmap(Canvas canvas, Bitmap bmp) {
            int cw = canvas.getWidth();
            int ch = canvas.getHeight();
            int bw = bmp.getWidth();
            int bh = bmp.getHeight();
            if (cw <= 0 || ch <= 0 || bw <= 0 || bh <= 0) return;

            float scale = Math.max((float) cw / bw, (float) ch / bh);
            float scaledW = bw * scale;
            float scaledH = bh * scale;
            float left = (cw - scaledW) * 0.5f;
            float top = (ch - scaledH) * 0.5f;

            Rect src = new Rect(0, 0, bw, bh);
            RectF dst = new RectF(left, top, left + scaledW, top + scaledH);
            canvas.drawBitmap(bmp, src, dst, bitmapPaint);
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            super.onSurfaceDestroyed(holder);
            visible = false;
            mainHandler.removeCallbacks(frameLoop);
        }

        @Override
        public void onDestroy() {
            visible = false;
            mainHandler.removeCallbacks(frameLoop);
            try {
                unregisterReceiver(configReceiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered
            }
            if (webView != null) {
                webView.stopLoading();
                webView.destroy();
                webView = null;
            }
            if (fallbackBitmap != null && !fallbackBitmap.isRecycled()) {
                fallbackBitmap.recycle();
                fallbackBitmap = null;
            }
            super.onDestroy();
        }

        private byte[] readFileBytes(File file) throws IOException {
            byte[] buffer = new byte[(int) file.length()];
            try (FileInputStream fis = new FileInputStream(file)) {
                int offset = 0;
                int read;
                while (offset < buffer.length && (read = fis.read(buffer, offset, buffer.length - offset)) != -1) {
                    offset += read;
                }
            }
            return buffer;
        }
    }
}
