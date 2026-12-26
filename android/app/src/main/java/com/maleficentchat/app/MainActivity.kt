package com.maleficentchat.app

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : Activity() {
    private lateinit var web: WebView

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
    }

    override fun onPause() {
        super.onPause()
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
