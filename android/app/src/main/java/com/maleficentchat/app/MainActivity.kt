package com.maleficentchat.app

import android.Manifest
import android.app.Activity
import android.database.ContentObserver
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val handler = Handler(Looper.getMainLooper())
    private var screenshotObserver: ContentObserver? = null
    private var activityVisible = false
    private var scanStartedAt = 0L
    private val processedScreenshotIds = mutableSetOf<Long>()
    private val screenshotPermission: String
        get() = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_IMAGES
        else Manifest.permission.READ_EXTERNAL_STORAGE

    private val scanScreenshots = Runnable { findNewScreenshots() }

    inner class NativeBridge {
        @JavascriptInterface
        fun saveDeviceCredential(value: String) {
            getSharedPreferences("mc", MODE_PRIVATE).edit().putString("device_credential", value).apply()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 40)
        }

        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(NativeBridge(), "MaleficentNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: android.webkit.WebResourceRequest): Boolean {
                val target = request.url
                return target.scheme != "https" || target.host != "www.malchat.dpdns.org"
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                if (!url.startsWith("https://www.malchat.dpdns.org")) return
                FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                    val safeToken = org.json.JSONObject.quote(token)
                    val script = """
                        (function(){
                          if(window.__mcNativeRegistrationStarted) return;
                          window.__mcNativeRegistrationStarted=true;
                          var fcmToken=$safeToken, attempts=0;
                          var timer=setInterval(async function(){
                            attempts++;
                            try {
                              var authToken=localStorage.getItem('mc_token')||'';
                              if(!authToken) return;
                              var response=await fetch('/api/native/device/register',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-auth-token':authToken},body:JSON.stringify({fcmToken:fcmToken})});
                              if(response.ok){
                                var data=await response.json();
                                if(data.deviceCredential && window.MaleficentNative){
                                  window.MaleficentNative.saveDeviceCredential(data.deviceCredential);
                                  clearInterval(timer);
                                }
                              }
                            } catch(e) {}
                            if(attempts>=240) clearInterval(timer);
                          },5000);
                        })();
                    """.trimIndent()
                    web.evaluateJavascript(script, null)
                }
            }
        }
        web.loadUrl("https://www.malchat.dpdns.org/")
        setContentView(web)
    }

    override fun onResume() {
        super.onResume()
        activityVisible = true
        startScreenshotObserverIfAllowed()
    }

    override fun onPause() {
        activityVisible = false
        stopScreenshotObserver()
        super.onPause()
    }

    private fun startScreenshotObserverIfAllowed() {
        if (!activityVisible || screenshotObserver != null) return
        if (ContextCompat.checkSelfPermission(this, screenshotPermission) != PackageManager.PERMISSION_GRANTED) {
            val prefs = getSharedPreferences("mc", MODE_PRIVATE)
            if (!prefs.getBoolean("screenshot_permission_requested", false)) {
                prefs.edit().putBoolean("screenshot_permission_requested", true).apply()
                ActivityCompat.requestPermissions(this, arrayOf(screenshotPermission), 41)
            }
            return
        }

        scanStartedAt = System.currentTimeMillis() / 1000L
        val observer = object : ContentObserver(handler) {
            override fun onChange(selfChange: Boolean, uri: android.net.Uri?) {
                super.onChange(selfChange, uri)
                handler.removeCallbacks(scanScreenshots)
                handler.postDelayed(scanScreenshots, 850)
            }
        }
        screenshotObserver = observer
        contentResolver.registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, observer)
    }

    private fun stopScreenshotObserver() {
        screenshotObserver?.let { contentResolver.unregisterContentObserver(it) }
        screenshotObserver = null
        handler.removeCallbacks(scanScreenshots)
    }

    private fun findNewScreenshots() {
        if (!activityVisible || screenshotObserver == null || !::web.isInitialized) return
        val projection = arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.DATE_ADDED
        ) + if (Build.VERSION.SDK_INT >= 29) arrayOf(MediaStore.Images.Media.RELATIVE_PATH) else emptyArray()

        try {
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                projection,
                "${MediaStore.Images.Media.DATE_ADDED} >= ?",
                arrayOf((scanStartedAt - 2).toString()),
                "${MediaStore.Images.Media.DATE_ADDED} DESC"
            )?.use { cursor ->
                val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
                val nameColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
                val pathColumn = if (Build.VERSION.SDK_INT >= 29) cursor.getColumnIndex(MediaStore.Images.Media.RELATIVE_PATH) else -1

                while (cursor.moveToNext()) {
                    val imageId = cursor.getLong(idColumn)
                    if (imageId in processedScreenshotIds) continue
                    val name = cursor.getString(nameColumn).orEmpty().lowercase()
                    val path = if (pathColumn >= 0) cursor.getString(pathColumn).orEmpty().lowercase() else ""
                    val isScreenshot = name.contains("screenshot") || name.contains("screen_shot") ||
                        name.contains("screen-shot") || name.contains("screencapture") ||
                        path.contains("screenshots")
                    if (!isScreenshot) continue

                    processedScreenshotIds.add(imageId)
                    if (processedScreenshotIds.size > 250) processedScreenshotIds.clear()
                    web.post {
                        if (activityVisible && web.url?.startsWith("https://www.malchat.dpdns.org") == true) {
                            web.evaluateJavascript("window.dispatchEvent(new Event('mc-native-screenshot'));", null)
                        }
                    }
                }
            }
        } catch (_: SecurityException) {
            // Screenshot announcements pause if Android image permission is revoked.
        } catch (_: Exception) {
            // Ignore temporary MediaStore indexing errors.
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 41 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED && activityVisible) {
            startScreenshotObserverIfAllowed()
        }
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
