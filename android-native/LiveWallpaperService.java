package com.rider.launcher;

import android.annotation.SuppressLint;
import android.app.Presentation;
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
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.util.Base64;
import android.view.ContextThemeWrapper;
import android.view.Display;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Hardware-accelerated Android LiveWallpaperService rendering the bundled Capacitor
 * Three.js WebGL scene (Maya / NYX .glb characters + default or gallery wallpaper)
 * directly onto the WallpaperService SurfaceHolder via a private Presentation
 * VirtualDisplay so WebGL2 and requestAnimationFrame run at native 60 FPS with
 * full multi-touch forwarding.
 */
public class LiveWallpaperService extends WallpaperService {

    private static final String VIRTUAL_HOST = "localhost";

    @Override
    public Engine onCreateEngine() {
        return new RiderLiveEngine();
    }

    private static class WallpaperPresentation extends Presentation {
        private final View rootView;

        WallpaperPresentation(Context outerContext, Display display, View rootView) {
            super(outerContext, display, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
            this.rootView = rootView;
        }

        @Override
        protected void onCreate(Bundle savedInstanceState) {
            super.onCreate(savedInstanceState);
            Window window = getWindow();
            if (window != null) {
                window.setFlags(
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
                );
                window.setBackgroundDrawable(new ColorDrawable(Color.parseColor("#020617")));
                window.setLayout(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                );
            }
            setContentView(rootView);
        }
    }

    private class NativeBridge {
        @JavascriptInterface
        public String getConfigJson() {
            SharedPreferences prefs = getSharedPreferences(WallpaperPlugin.PREFS_NAME, Context.MODE_PRIVATE);
            return prefs.getString(WallpaperPlugin.KEY_THEME_CONFIG, "{}");
        }

        @JavascriptInterface
        public String getCustomWallpaperDataUrl() {
            File customFile = new File(getFilesDir(), WallpaperPlugin.FILE_CUSTOM_WALLPAPER);
            if (!customFile.exists() || customFile.length() == 0) {
                return "";
            }
            try {
                byte[] bytes = readFileBytes(customFile);
                return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
            } catch (IOException e) {
                return "";
            }
        }
    }

    private class RiderLiveEngine extends Engine {
        private final Handler mainHandler = new Handler(Looper.getMainLooper());
        private final Paint bitmapPaint = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);

        private VirtualDisplay virtualDisplay;
        private WallpaperPresentation presentation;
        private WebView webView;
        private Surface attachedSurface;
        private Bitmap fallbackBitmap;

        private boolean visible = false;
        private boolean useSoftwareFallback = false;
        private boolean webReady = false;
        private boolean pendingWakeWave = false;
        private int surfaceWidth = 1080;
        private int surfaceHeight = 1920;

        private final BroadcastReceiver configReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                loadFallbackSnapshot();
                injectLiveConfigIntoWebView();
                if (useSoftwareFallback) {
                    drawSoftwareFrame();
                }
            }
        };

        private final android.view.Choreographer.FrameCallback frameCallback = new android.view.Choreographer.FrameCallback() {
            @Override
            public void doFrame(long frameTimeNanos) {
                if (!visible || !useSoftwareFallback) return;
                drawSoftwareFrame();
                android.view.Choreographer.getInstance().postFrameCallback(this);
            }
        };

        private final BroadcastReceiver screenWakeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || intent.getAction() == null) return;
                String action = intent.getAction();
                if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                    pendingWakeWave = true;
                } else if (
                    Intent.ACTION_SCREEN_ON.equals(action) ||
                    Intent.ACTION_USER_PRESENT.equals(action)
                ) {
                    if (pendingWakeWave && visible) {
                        pendingWakeWave = false;
                        dispatchScreenWakeToWebView();
                    }
                }
            }
        };

        @Override
        public void onCreate(SurfaceHolder surfaceHolder) {
            super.onCreate(surfaceHolder);
            surfaceHolder.setFormat(android.graphics.PixelFormat.RGBA_8888);
            bitmapPaint.setAlpha(255);
            setTouchEventsEnabled(true);
            loadFallbackSnapshot();

            IntentFilter filter = new IntentFilter(WallpaperPlugin.ACTION_CONFIG_UPDATED);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(configReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(configReceiver, filter);
            }

            IntentFilter screenFilter = new IntentFilter();
            screenFilter.addAction(Intent.ACTION_SCREEN_OFF);
            screenFilter.addAction(Intent.ACTION_SCREEN_ON);
            screenFilter.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(screenWakeReceiver, screenFilter, Context.RECEIVER_EXPORTED);
            } else {
                registerReceiver(screenWakeReceiver, screenFilter);
            }
        }

        @Override
        public void onSurfaceCreated(SurfaceHolder holder) {
            super.onSurfaceCreated(holder);
            // Android always invokes onSurfaceChanged immediately after onSurfaceCreated
            // with the exact surface width and height; attach there to avoid double-init.
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            surfaceWidth = Math.max(width, 1);
            surfaceHeight = Math.max(height, 1);
            mainHandler.post(() -> attachSurface(holder, surfaceWidth, surfaceHeight));
        }

        @Override
        public void onVisibilityChanged(boolean isVisible) {
            super.onVisibilityChanged(isVisible);
            visible = isVisible;
            android.view.Choreographer.getInstance().removeFrameCallback(frameCallback);

            mainHandler.post(() -> {
                if (isVisible) {
                    if (presentation == null && !useSoftwareFallback) {
                        SurfaceHolder holder = getSurfaceHolder();
                        if (holder != null && holder.getSurface() != null && holder.getSurface().isValid()) {
                            attachSurface(holder, surfaceWidth, surfaceHeight);
                        }
                    }
                    if (webView != null) {
                        webView.onResume();
                        if (pendingWakeWave) {
                            pendingWakeWave = false;
                            dispatchScreenWakeToWebView();
                        }
                    }
                    if (useSoftwareFallback) {
                        android.view.Choreographer.getInstance().postFrameCallback(frameCallback);
                    }
                } else {
                    if (webView != null) {
                        webView.onPause();
                    }
                }
            });
        }

        @Override
        public void onTouchEvent(MotionEvent event) {
            super.onTouchEvent(event);
            if (webView == null || event == null) return;
            final MotionEvent copy = MotionEvent.obtain(event);
            mainHandler.post(() -> {
                try {
                    if (webView != null) {
                        webView.dispatchTouchEvent(copy);
                    }
                } finally {
                    copy.recycle();
                }
            });
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            super.onSurfaceDestroyed(holder);
            visible = false;
            android.view.Choreographer.getInstance().removeFrameCallback(frameCallback);
            mainHandler.post(this::releaseSurfaceRenderer);
        }

        @Override
        public void onDestroy() {
            visible = false;
            android.view.Choreographer.getInstance().removeFrameCallback(frameCallback);
            try {
                unregisterReceiver(configReceiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered
            }
            try {
                unregisterReceiver(screenWakeReceiver);
            } catch (IllegalArgumentException ignored) {
                // Already unregistered
            }
            mainHandler.post(() -> {
                releaseSurfaceRenderer();
                if (fallbackBitmap != null && !fallbackBitmap.isRecycled()) {
                    fallbackBitmap.recycle();
                    fallbackBitmap = null;
                }
            });
            super.onDestroy();
        }

        private void attachSurface(SurfaceHolder holder, int width, int height) {
            if (holder == null) return;
            Surface surface = holder.getSurface();
            if (surface == null || !surface.isValid() || width <= 0 || height <= 0) return;

            int densityDpi = Math.max(getResources().getDisplayMetrics().densityDpi, 160);

            // If already attached to this exact valid Surface, simply resize cleanly
            if (!useSoftwareFallback && virtualDisplay != null && presentation != null && attachedSurface == surface) {
                try {
                    virtualDisplay.resize(width, height, densityDpi);
                    if (webView != null) {
                        webView.requestLayout();
                    }
                    return;
                } catch (Exception ignored) {
                    // Fall through to full re-create if resize fails
                }
            }

            releaseSurfaceRenderer();

            // Primary path: Hardware-accelerated VirtualDisplay + Presentation attached directly
            // to WallpaperService's Surface so Chromium WebGL2 renders at native 60 FPS.
            try {
                DisplayManager displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
                if (displayManager == null) {
                    throw new IllegalStateException("DisplayManager unavailable");
                }

                int flags = DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY
                    | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION;

                virtualDisplay = displayManager.createVirtualDisplay(
                    "Rider3DLiveWallpaper",
                    width,
                    height,
                    densityDpi,
                    surface,
                    flags
                );

                if (virtualDisplay == null || virtualDisplay.getDisplay() == null) {
                    throw new IllegalStateException("VirtualDisplay creation returned null");
                }

                Display display = virtualDisplay.getDisplay();
                Context displayContext = new ContextThemeWrapper(
                    createDisplayContext(display),
                    android.R.style.Theme_Black_NoTitleBar_Fullscreen
                );

                FrameLayout container = new FrameLayout(displayContext);
                container.setBackgroundColor(Color.parseColor("#020617"));
                container.setLayoutParams(new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));

                webView = createConfiguredWebView(displayContext, View.LAYER_TYPE_HARDWARE);
                container.addView(webView, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));

                presentation = new WallpaperPresentation(displayContext, display, container);
                presentation.show();

                attachedSurface = surface;
                useSoftwareFallback = false;
                webView.loadUrl(buildLiveWallpaperUrl());
                if (visible) {
                    webView.onResume();
                }
                return;
            } catch (Exception hardwareErr) {
                releaseSurfaceRenderer();
            }

            // Graceful fallback path if an OEM ROM restricts VirtualDisplay creation
            useSoftwareFallback = true;
            attachedSurface = surface;
            try {
                webView = createConfiguredWebView(LiveWallpaperService.this, View.LAYER_TYPE_SOFTWARE);
                layoutOffscreenWebView(width, height);
                webView.loadUrl(buildLiveWallpaperUrl());
            } catch (Exception ignored) {
                webView = null;
            }
            drawSoftwareFrame();
            if (visible) {
                android.view.Choreographer.getInstance().postFrameCallback(frameCallback);
            }
        }

        @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
        private WebView createConfiguredWebView(Context ctx, int layerType) {
            WebView view = new WebView(ctx);
            view.setBackgroundColor(Color.parseColor("#020617"));
            view.setLayerType(layerType, null);
            view.setHorizontalScrollBarEnabled(false);
            view.setVerticalScrollBarEnabled(false);
            view.setOverScrollMode(View.OVER_SCROLL_NEVER);

            WebSettings settings = view.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setAllowFileAccess(true);
            settings.setAllowContentAccess(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

            view.addJavascriptInterface(new NativeBridge(), "RiderNativeBridge");
            view.setWebChromeClient(new WebChromeClient());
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
                    if (useSoftwareFallback) {
                        drawSoftwareFrame();
                    }
                }
            });

            return view;
        }

        private String buildLiveWallpaperUrl() {
            SharedPreferences prefs = getSharedPreferences(WallpaperPlugin.PREFS_NAME, Context.MODE_PRIVATE);
            String model = prefs.getString(
                WallpaperPlugin.KEY_ACTIVE_MODEL,
                "glb:hero_guinevere_lotus_lobby.glb"
            );
            String encodedModel;
            try {
                encodedModel = URLEncoder.encode(model, StandardCharsets.UTF_8.name());
            } catch (Exception e) {
                encodedModel = "glb:hero_guinevere_lotus_lobby.glb";
            }
            return "https://" + VIRTUAL_HOST + "/?wallpaperMode=1&model=" + encodedModel;
        }

        private WebResourceResponse serveLocalAsset(String rawPath) {
            try {
                String cleanPath = (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath))
                    ? "index.html"
                    : rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
                cleanPath = Uri.decode(cleanPath);
                if (cleanPath.contains("..")) {
                    return null;
                }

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

        private void dispatchScreenWakeToWebView() {
            if (webView == null || !webReady) return;
            mainHandler.postDelayed(() -> {
                if (webView != null && visible) {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new Event('rider-screen-wake'));",
                        null
                    );
                }
            }, 90);
        }

        private void layoutOffscreenWebView(int width, int height) {
            if (webView == null || width <= 0 || height <= 0) return;
            int wSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY);
            int hSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY);
            webView.measure(wSpec, hSpec);
            webView.layout(0, 0, width, height);
        }

        private void drawSoftwareFrame() {
            if (!useSoftwareFallback) return;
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
                // Ignore transient surface lock errors
            } finally {
                if (canvas != null) {
                    try {
                        holder.unlockCanvasAndPost(canvas);
                    } catch (Exception ignored) {
                        // Surface already released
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
                // Ignore decode errors
            }
        }

        private void releaseSurfaceRenderer() {
            webReady = false;
            attachedSurface = null;

            if (presentation != null) {
                try {
                    presentation.dismiss();
                } catch (Exception ignored) {
                    // Ignore dismiss errors during shutdown
                }
                presentation = null;
            }

            if (webView != null) {
                try {
                    ViewGroup parent = (ViewGroup) webView.getParent();
                    if (parent != null) {
                        parent.removeView(webView);
                    }
                    webView.stopLoading();
                    webView.destroy();
                } catch (Exception ignored) {
                    // Ignore destroy errors
                }
                webView = null;
            }

            if (virtualDisplay != null) {
                try {
                    virtualDisplay.release();
                } catch (Exception ignored) {
                    // Ignore release errors
                }
                virtualDisplay = null;
            }
        }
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
