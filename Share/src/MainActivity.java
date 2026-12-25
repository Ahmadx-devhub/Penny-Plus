package com.penny.dailyexpenses;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import org.json.*;

public class MainActivity extends Activity {
    WebView web;
    volatile String payment;
    volatile Uri screenshot;
    synchronized String image() throws Exception{
        Uri uri=screenshot;screenshot=null;
        if(uri==null)return "{}";
        if(!"content".equals(uri.getScheme()))throw new IOException();
        try(InputStream in=getContentResolver().openInputStream(uri)){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] buf=new byte[8192];int count;
            while((count=in.read(buf))!=-1){
                if(out.size()+count>8000000)throw new IOException();
                out.write(buf,0,count);
            }
            return new JSONObject().put("data",android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP)).toString();
        }
    }
    private void readShare(Intent intent){
        if(intent!=null&&Intent.ACTION_SEND.equals(intent.getAction())&&intent.getType()!=null&&intent.getType().startsWith("image/")){
            try{
                Uri u=intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if(u!=null&&"content".equals(u.getScheme()))screenshot=u;
                intent.removeExtra(Intent.EXTRA_STREAM);
            }catch(Exception ignored){message("Choose a screenshot from Settings.");}
            return;
        }
        if(intent==null||!Intent.ACTION_SEND.equals(intent.getAction())||!"text/plain".equals(intent.getType()))return;
        try{
            CharSequence value=intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            intent.removeExtra(Intent.EXTRA_TEXT);
            if(value==null||value.length()>2000){message("Share one payment message at a time.");return;}
            String text=value.toString();
            Payment parsed=Payment.parse(text);
            if(parsed==null){message("No matching PKR payment found. You can enter it manually.");return;}
            String matched="";
            for(String provider:Payment.NAMES)
                if(text.toLowerCase(java.util.Locale.ROOT).contains(provider.toLowerCase(java.util.Locale.ROOT))){matched=provider;break;}
            payment=new JSONObject().put("amount",parsed.amount).put("category",parsed.category)
              .put("incoming",parsed.incoming).put("ref",parsed.ref).put("provider",matched).toString();
        }catch(Exception ex){message("Cannot read shared payment.");}
    }
    synchronized String consume(){
        String p=payment;payment=null;return p==null?"{}":p;
    }
    ValueCallback<Uri[]> picker;
    String csv;
    static final String HOME="https://localhost/index.html";
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        // Keep the WebView viewport itself outside the system bars. Padding
        // inside WebView does not reliably move fixed-position HTML controls.
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        frame.setBackgroundColor(0xffffffff);
        web.setBackgroundColor(0xfff6f8f5);
        frame.addView(web,new android.widget.FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
        Window window=getWindow();
        if(Build.VERSION.SDK_INT>=30){
            window.setDecorFitsSystemWindows(false);
            window.setStatusBarColor(android.graphics.Color.TRANSPARENT);
            window.setNavigationBarColor(android.graphics.Color.TRANSPARENT);
            frame.setOnApplyWindowInsetsListener((container,insets)->{
                android.graphics.Insets bars=insets.getInsetsIgnoringVisibility(
                    WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                int keyboard=insets.getInsets(WindowInsets.Type.ime()).bottom;
                container.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,keyboard));
                return WindowInsets.CONSUMED;
            });
        }else{
            window.setStatusBarColor(0xffffffff);
            int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if(Build.VERSION.SDK_INT>=26){
                window.setNavigationBarColor(0xffffffff);
                flags|=View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
        setContentView(frame);
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController controller=window.getInsetsController();
            int darkIcons=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                |WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(controller!=null)controller.setSystemBarsAppearance(darkIcons,darkIcons);
            frame.requestApplyInsets();
        }
        WebSettings settings=web.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !url.startsWith(HOME+"#");}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                Uri uri=req.getUrl();String path=uri.getPath();
                if("https".equals(uri.getScheme())&&"localhost".equals(uri.getAuthority())&&path!=null&&path.matches("/[a-zA-Z0-9_./-]+")&&!path.contains("..")){
                    try{
                        String mime=path.endsWith(".gz")?"application/octet-stream":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":
                            path.endsWith(".html")?"text/html":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".ttf")?"font/ttf":
                            path.endsWith(".png")?"image/png":"application/json";
                        return new WebResourceResponse(mime,"UTF-8",getAssets().open(path.substring(1)));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),12);return true;}
                catch(Exception e){picker=null;return false;}
            }
        });
        web.addJavascriptInterface(new Wallet(this),"PennyNative");
        if(state==null)readShare(getIntent());
        web.loadUrl(HOME+("penny.ACTIVITY".equals(getIntent().getAction())?"#transactions":""));
    }
    @Override protected void onNewIntent(Intent i){
        super.onNewIntent(i);
        readShare(i);
        web.evaluateJavascript("window.checkShared?.()",null);
        if("penny.ACTIVITY".equals(i.getAction()))web.evaluateJavascript("window.refreshWallet?.();if(!sheet.open)go('transactions')",null);
    }
    @Override protected void onResume(){
        super.onResume();
        if(web!=null)web.evaluateJavascript("window.refreshWallet?.()",null);
    }
    @Override protected void onActivityResult(int request,int result,Intent intent){
        super.onActivityResult(request,result,intent);
        Uri uri=(result==RESULT_OK&&intent!=null)?intent.getData():null;
        if(request==15&&uri!=null){
            screenshot=uri;web.evaluateJavascript("window.checkShared?.()",null);
        }
        if(request==12&&picker!=null){picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;}
        if(request==13&&uri!=null&&csv!=null){
            try(OutputStream s=getContentResolver().openOutputStream(uri)){s.write(csv.getBytes("UTF-8"));}
            catch(Exception ex){message("CSV export failed");}
        }
        if(request==13)csv=null;
    }
    void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    void receiptSettings(boolean test){
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},31);return;
        }
        if(!Receipts.allowed(this)){
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));return;
        }
        if(test)Receipts.show(this,"Penny+ Share · Test","Confirmations are enabled. No expense was recorded.",42);
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==31&&results.length>0&&results[0]==0)receiptSettings(true);
        else message("Allow notifications in Penny+ Share’s app settings for receipts.");
    }
}
