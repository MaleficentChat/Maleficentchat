package com.maleficentchat.app

import android.Manifest
import android.content.ContentUris
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.app.Activity
import android.content.ContentObserver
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
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val screenshotHandler = Handler(Looper.getMainLooper())
    private var screenshotObserver: ContentObserver? = null
    private var screenshotScanStartedAt = 0L
    private val announcedScreenshotIds = mutableSetOf<Long>()
    private val screenshotScan = Runnable { scanForScreenshots() }
    private val screenshotPermission: String
        get() = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_IMAGES else Manifest.permission.READ_EXTERNAL_STORAGE
    private val mainHandler = Handler(Looper.getMainLooper())
    private var screenshotObserver: ContentObserver? = null
    private var activityVisible = false
    private var sessionStartedAt = 0L
    private var lastScreenshotAt = 0L
    private var lastScreenshotKey = ""

    private fun imagePermission(): String =
        if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_IMAGES
        else Manifest.permission.READ_EXTERNAL_STORAGE

    inner class NativeBridge {
        @JavascriptInterface fun saveDeviceCredential(value: String) {
            getSharedPreferences("mc", MODE_PRIVATE).edit().putString("device_credential", value).apply()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 40)
        }
        if (ContextCompat.checkSelfPermission(this, imagePermission()) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(imagePermission()), 41)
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
        sessionStartedAt = System.currentTimeMillis() / 1000L
        startScreenshotObserverIfAllowed()
    }

    override fun onPause() {
        activityVisible = false
        stopScreenshotObserver()
        super.onPause()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 41 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED && activityVisible) {
            startScreenshotObserverIfAllowed()
        }
    }

    private fun startScreenshotObserverIfAllowed() {
        if (!activityVisible || screenshotObserver != null) return
        if (ContextCompat.checkSelfPermission(this, imagePermission()) != PackageManager.PERMISSION_GRANTED) return
        val observer = object : ContentObserver(mainHandler) {
            override fun onChange(selfChange: Boolean, uri: android.net.Uri?) {
                super.onChange(selfChange, uri)
                mainHandler.removeCallbacks(checkLatestScreenshot)
                mainHandler.postDelayed(checkLatestScreenshot, 900)
            }
        }
        screenshotObserver = observer
        contentResolver.registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, observer)
    }

    private val checkLatestScreenshot = Runnable {
        if (!activityVisible || !::web.isInitialized) return@Runnable
        val projection = arrayOf(MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.DATE_ADDED)
        try {
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                projection,
                "${MediaStore.Images.Media.DATE_ADDED} >= ?",
                arrayOf((sessionStartedAt - 2).toString()),
                "${MediaStore.Images.Media.DATE_ADDED} DESC"
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val name = cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)) ?: ""
                    val dateAdded = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_ADDED))
                    val isScreenshot = name.contains("screenshot", true) ||
                        name.contains("screen_shot", true) ||
                        name.contains("screen-shot", true) ||
                        name.contains("screen shot", true)
                    val now = System.currentTimeMillis()
                    val screenshotKey = "$name:$dateAdded"
                    if (isScreenshot && screenshotKey != lastScreenshotKey && now - lastScreenshotAt > 1200) {
                        lastScreenshotKey = screenshotKey
                        lastScreenshotAt = now
                        web.post {
                            if (activityVisible && web.url?.startsWith("https://www.malchat.dpdns.org") == true) {
                                web.evaluateJavascript("window.dispatchEvent(new Event('mc-native-screenshot'))", null)
                            }
                        }
                    }
                }
            }
        } catch (_: SecurityException) {
            // The user may revoke photo access while MC is open.
        }
    }

    private fun stopScreenshotObserver() {
        screenshotObserver?.let { contentResolver.unregisterContentObserver(it) }
        screenshotObserver = null
        mainHandler.removeCallbacks(checkLatestScreenshot)
    }

    override fun onResume() {
        super.onResume()
        startScreenshotObserverIfAllowed()
    }

    override fun onPause() {
        stopScreenshotObserver()
        super.onPause()
    }

    private fun startScreenshotObserverIfAllowed() {
        if (ContextCompat.checkSelfPermission(this, screenshotPermission) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(screenshotPermission), 41)
            return
        }
        if (screenshotObserver != null) return
        screenshotScanStartedAt = System.currentTimeMillis() / 1000L
        val observer = object : ContentObserver(screenshotHandler) {
            override fun onChange(selfChange: Boolean, uri: android.net.Uri?) {
                super.onChange(selfChange, uri)
                screenshotHandler.removeCallbacks(screenshotScan)
                screenshotHandler.postDelayed(screenshotScan, 900)
            }
        }
        screenshotObserver = observer
        contentResolver.registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, observer)
    }

    private fun stopScreenshotObserver() {
        screenshotObserver?.let { contentResolver.unregisterContentObserver(it) }
        screenshotObserver = null
        screenshotHandler.removeCallbacks(screenshotScan)
    }

    private fun scanForScreenshots() {
        if (screenshotObserver == null) return
        val projection = arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.DATE_ADDED
        ) + if (Build.VERSION.SDK_INT >= 29) arrayOf(MediaStore.Images.Media.RELATIVE_PATH) else emptyArray()
        val sort = "${MediaStore.Images.Media.DATE_ADDED} DESC"
        try {
            contentResolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                projection,
                "${MediaStore.Images.Media.DATE_ADDED} >= ?",
                arrayOf((screenshotScanStartedAt - 2).toString()),
                sort
            )?.use { cursor ->
                val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
                val nameColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
                val dateColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_ADDED)
                val pathColumn = if (Build.VERSION.SDK_INT >= 29) cursor.getColumnIndex(MediaStore.Images.Media.RELATIVE_PATH) else -1
                while (cursor.moveToNext()) {
                    val imageId = cursor.getLong(idColumn)
                    if (announcedScreenshotIds.contains(imageId)) continue
                    val name = cursor.getString(nameColumn).orEmpty().lowercase()
                    val path = if (pathColumn >= 0) cursor.getString(pathColumn).orEmpty().lowercase() else ""
                    val isScreenshot = name.contains("screenshot") || name.contains("screen_shot") ||
                        name.contains("screen-shot") || name.contains("screencapture") ||
                        path.contains("screenshots")
                    if (!isScreenshot) continue
                    announcedScreenshotIds.add(imageId)
                    if (announcedScreenshotIds.size > 100) announcedScreenshotIds.clear()
                    web.post {
                        if (::web.isInitialized) {
                            web.evaluateJavascript(
                                "window.dispatchEvent(new Event('mc-native-screenshot'));",
                                null
                            )
                        }
                    }
                }
            }
        } catch (_: SecurityException) {
            // User revoked image access; screenshot announcements pause until access is restored.
        } catch (_: Exception) {
            // Ignore transient MediaStore indexing errors.
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 41 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            startScreenshotObserverIfAllowed()
        }
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
