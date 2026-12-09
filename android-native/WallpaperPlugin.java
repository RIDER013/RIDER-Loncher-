package com.rider.launcher;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "RiderWallpaper")
public class WallpaperPlugin extends Plugin {

    public static final String PREFS_NAME = "rider_3d_theme_prefs";
    public static final String KEY_THEME_CONFIG = "theme_config_json";
    public static final String KEY_ACTIVE_MODEL = "active_model";
    public static final String KEY_ACTIVE_MODEL_NAME = "active_model_name";
    public static final String KEY_ACTIVE_MODEL_FILENAME = "active_model_filename";
    public static final String KEY_WALLPAPER_ID = "wallpaper_id";
    public static final String KEY_WALLPAPER_TARGET = "wallpaper_target";
    public static final String FILE_CUSTOM_WALLPAPER = "rider_custom_wallpaper.jpg";
    public static final String FILE_PREVIEW_SNAPSHOT = "rider_preview_snapshot.jpg";
    public static final String ACTION_CONFIG_UPDATED = "com.rider.launcher.LIVE_WALLPAPER_CONFIG_UPDATED";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void saveThemeConfig(PluginCall call) {
        final String configJson = call.getString("configJson", "{}");
        final String activeModel = call.getString("activeModel", "glb:hero_guinevere_lotus_lobby.glb");
        final String activeModelName = call.getString("activeModelName", "Maya");
        final String activeModelFileName = call.getString("activeModelFileName", "hero_guinevere_lotus_lobby.glb");
        final String wallpaperId = call.getString("wallpaperId", "lotus-sanctuary");
        final String target = call.getString("target", "both");
        final String customWallpaperBase64 = call.getString("customWallpaperBase64");
        final String previewImageBase64 = call.getString("previewImageBase64");
        final Context context = getContext().getApplicationContext();

        executor.execute(() -> {
            try {
                persistBundle(
                    context,
                    configJson,
                    activeModel,
                    activeModelName,
                    activeModelFileName,
                    wallpaperId,
                    target,
                    customWallpaperBase64,
                    previewImageBase64
                );
                JSObject result = new JSObject();
                result.put("saved", true);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Failed to save theme configuration: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void loadThemeConfig(PluginCall call) {
        final Context context = getContext().getApplicationContext();

        executor.execute(() -> {
            try {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String configJson = prefs.getString(KEY_THEME_CONFIG, null);
                JSObject result = new JSObject();
                if (configJson != null) {
                    result.put("configJson", configJson);
                }

                File customFile = new File(context.getFilesDir(), FILE_CUSTOM_WALLPAPER);
                if (customFile.exists() && customFile.length() > 0) {
                    byte[] bytes = readFileBytes(customFile);
                    result.put("customWallpaperBase64", Base64.encodeToString(bytes, Base64.NO_WRAP));
                }

                call.resolve(result);
            } catch (Exception e) {
                call.reject("Failed to load theme configuration: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void setStaticWallpaper(PluginCall call) {
        final String target = call.getString("target", "both");
        final String imageBase64 = call.getString("imageBase64");

        if (imageBase64 == null || imageBase64.isEmpty()) {
            call.reject("Missing rendered wallpaper image.");
            return;
        }

        final Context context = getContext().getApplicationContext();

        executor.execute(() -> {
            Bitmap bitmap = null;
            try {
                byte[] decoded = Base64.decode(imageBase64, Base64.DEFAULT);
                bitmap = BitmapFactory.decodeByteArray(decoded, 0, decoded.length);
                if (bitmap == null) {
                    call.reject("Could not decode rendered wallpaper bitmap.");
                    return;
                }

                WallpaperManager wallpaperManager = WallpaperManager.getInstance(context);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    int flags;
                    if ("lock".equalsIgnoreCase(target)) {
                        flags = WallpaperManager.FLAG_LOCK;
                    } else if ("home".equalsIgnoreCase(target)) {
                        flags = WallpaperManager.FLAG_SYSTEM;
                    } else {
                        flags = WallpaperManager.FLAG_SYSTEM | WallpaperManager.FLAG_LOCK;
                    }
                    wallpaperManager.setBitmap(bitmap, null, true, flags);
                } else {
                    wallpaperManager.setBitmap(bitmap);
                }

                JSObject result = new JSObject();
                result.put("applied", true);
                result.put("target", target);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Failed to apply Android wallpaper: " + e.getMessage(), e);
            } finally {
                if (bitmap != null && !bitmap.isRecycled()) {
                    bitmap.recycle();
                }
            }
        });
    }

    private android.speech.tts.TextToSpeech tts = null;

    @PluginMethod
    public void speakGreeting(PluginCall call) {
        final Context context = getContext().getApplicationContext();
        executor.execute(() -> {
            try {
                tts = new android.speech.tts.TextToSpeech(context, status -> {
                    if (status == android.speech.tts.TextToSpeech.SUCCESS && tts != null) {
                        tts.setLanguage(java.util.Locale.US);
                        tts.setPitch(1.2f);
                        tts.setSpeechRate(0.95f);
                        tts.speak("Hii Rider!", android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "greeting_utterance");
                    }
                });
                JSObject result = new JSObject();
                result.put("spoken", true);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Failed to speak greeting: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void openLiveWallpaperSetter(PluginCall call) {
        final String target = call.getString("target", "both");
        final String configJson = call.getString("configJson", "{}");
        final String activeModel = call.getString("activeModel", "glb:hero_guinevere_lotus_lobby.glb");
        final String activeModelName = call.getString("activeModelName", "Maya");
        final String activeModelFileName = call.getString("activeModelFileName", "hero_guinevere_lotus_lobby.glb");
        final String wallpaperId = call.getString("wallpaperId", "lotus-sanctuary");
        final String customWallpaperBase64 = call.getString("customWallpaperBase64");
        final String previewImageBase64 = call.getString("previewImageBase64");
        final Context appContext = getContext().getApplicationContext();

        executor.execute(() -> {
            try {
                // Synchronously persist all character, wallpaper, pose, and lighting settings
                // BEFORE launching Android's Live Wallpaper preview intent.
                persistBundle(
                    appContext,
                    configJson,
                    activeModel,
                    activeModelName,
                    activeModelFileName,
                    wallpaperId,
                    target,
                    customWallpaperBase64,
                    previewImageBase64
                );

                Activity activity = getActivity();
                Runnable launchSetter = () -> {
                    try {
                        Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
                        intent.putExtra(
                            WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                            new ComponentName(appContext, LiveWallpaperService.class)
                        );
                        if (activity != null) {
                            activity.startActivity(intent);
                        } else {
                            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            appContext.startActivity(intent);
                        }
                    } catch (ActivityNotFoundException primaryErr) {
                        Intent fallback = new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER);
                        if (activity != null) {
                            activity.startActivity(fallback);
                        } else {
                            fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            appContext.startActivity(fallback);
                        }
                    }

                    JSObject result = new JSObject();
                    result.put("launched", true);
                    result.put("target", target);
                    call.resolve(result);
                };

                if (activity != null) {
                    activity.runOnUiThread(launchSetter);
                } else {
                    launchSetter.run();
                }
            } catch (Exception e) {
                call.reject("Failed to open Android Live Wallpaper setter: " + e.getMessage(), e);
            }
        });
    }

    private void persistBundle(
        Context context,
        String configJson,
        String activeModel,
        String activeModelName,
        String activeModelFileName,
        String wallpaperId,
        String target,
        String customWallpaperBase64,
        String previewImageBase64
    ) throws IOException {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_THEME_CONFIG, configJson != null ? configJson : "{}")
            .putString(KEY_ACTIVE_MODEL, activeModel != null ? activeModel : "glb:hero_guinevere_lotus_lobby.glb")
            .putString(KEY_ACTIVE_MODEL_NAME, activeModelName != null ? activeModelName : "Maya")
            .putString(KEY_ACTIVE_MODEL_FILENAME, activeModelFileName != null ? activeModelFileName : "hero_guinevere_lotus_lobby.glb")
            .putString(KEY_WALLPAPER_ID, wallpaperId != null ? wallpaperId : "lotus-sanctuary")
            .putString(KEY_WALLPAPER_TARGET, target != null ? target : "both")
            .commit();

        File customFile = new File(context.getFilesDir(), FILE_CUSTOM_WALLPAPER);
        if (customWallpaperBase64 != null && !customWallpaperBase64.isEmpty()) {
            writeBase64ToFile(customFile, customWallpaperBase64);
        } else if (customFile.exists() && !"custom".equalsIgnoreCase(wallpaperId)) {
            // Clear stale gallery image when switching back to default Lotus Sanctuary
            //noinspection ResultOfMethodCallIgnored
            customFile.delete();
        }

        if (previewImageBase64 != null && !previewImageBase64.isEmpty()) {
            File snapshotFile = new File(context.getFilesDir(), FILE_PREVIEW_SNAPSHOT);
            writeBase64ToFile(snapshotFile, previewImageBase64);
        }

        Intent broadcast = new Intent(ACTION_CONFIG_UPDATED);
        broadcast.setPackage(context.getPackageName());
        context.sendBroadcast(broadcast);
    }

    private void writeBase64ToFile(File targetFile, String base64) throws IOException {
        byte[] data = Base64.decode(base64, Base64.DEFAULT);
        try (FileOutputStream fos = new FileOutputStream(targetFile)) {
            fos.write(data);
            fos.flush();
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

    @Override
    protected void handleOnDestroy() {
        executor.shutdown();
        super.handleOnDestroy();
    }
}
