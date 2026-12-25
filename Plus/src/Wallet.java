package com.penny.dailyexpenses;
import android.content.*;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import org.json.*;

public final class Wallet {
    final MainActivity c;
    Wallet(MainActivity c){this.c=c;}
    @JavascriptInterface public String call(String action,String payload){
        try{
            if(action.equals("shared"))return c.consume();
            JSONObject arg=new JSONObject(payload);
            SharedPreferences prefs=TransactionAlerts.store(c);
            JSONObject out=new JSONObject();
            if(action.equals("read")||action.equals("save")||action.equals("list")){
                synchronized(Store.class){
                    JSONObject db=Store.read(c);
                    long version=db.getLong("version");
                    if(action.equals("save")){
                        if(arg.getLong("version")!=version)throw new IOException();
                        db.put("entries",arg.getJSONArray("entries")).put("version",++version);
                        Store.write(c,db);
                        if(arg.has("receipt")&&prefs.getBoolean("receipts",false)){
                            try{
                                JSONArray rows=db.getJSONArray("entries");
                                JSONObject last=rows.getJSONObject(rows.length()-1);
                                if(last.getString("id").equals(arg.getString("receipt"))){
                                    long total=Ledger.total(rows,Ledger.day(System.currentTimeMillis()));
                                    Receipts.show(c,("expense".equals(last.getString("type"))?"Expense":"Income")+" saved · "+Receipts.money(Ledger.cents(last)),
                                      last.optString("provider")+" · "+last.getString("category")+" · Today’s spending "+Receipts.money(total),last.getString("id").hashCode());
                                }
                            }catch(Exception ignored){}
                        }
                    }
                    out.put("version",version);
                    if(!action.equals("save"))out.put("entries",db.getJSONArray("entries"));
                    if(action.equals("list"))out.put("rows",db.getJSONArray("queue"));
                }
                if(action.equals("list")){
                    ComponentName component=new ComponentName(c,TransactionAlerts.class);
                    boolean access=Build.VERSION.SDK_INT>=27?Receipts.manager(c).isNotificationListenerAccessGranted(component):
                      String.valueOf(Settings.Secure.getString(c.getContentResolver(),"enabled_notification_listeners")).contains(component.flattenToString());
                    out.put("connected",TransactionAlerts.isConnected()).put("lastMatch",prefs.getLong("lastMatch",0)).put("granted",access).put("allowed",Receipts.allowed(c));
                    for(String k:Payment.NAMES)out.put(k,prefs.getBoolean(k,false));
                    for(String k:new String[]{"sms","auto","receipts"})out.put(k,prefs.getBoolean(k,false));
                }
            }else if(action.equals("configure")){
                SharedPreferences.Editor e=prefs.edit();
                for(String k:Payment.NAMES)e.putBoolean(k,arg.optBoolean(k));
                for(String k:new String[]{"sms","auto","receipts"})e.putBoolean(k,arg.optBoolean(k));
                if(!e.commit())throw new IOException();
                if(arg.optBoolean("receipts")&&!Receipts.allowed(c))c.runOnUiThread(()->c.receiptSettings(false));
            }else if(action.equals("currency")){
                if(!prefs.edit().putString("currency",arg.getString("currency")).commit())throw new IOException();
            }else if(action.equals("preview")){
                JSONArray rows=new JSONArray();
                for(String line:arg.getString("text").split("\\r?\\n")){
                    Payment p=Payment.parse(line);
                    if(p!=null)rows.put(new JSONObject().put("amount",p.amount).put("category",p.category).put("incoming",p.incoming).put("ref",p.ref));
                }
                out.put("rows",rows);
            }else if(action.equals("settings")||action.equals("test")||action.equals("export")){
                c.runOnUiThread(()->{
                    try{
                        if(action.equals("settings"))c.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                        if(action.equals("test"))c.receiptSettings(true);
                        if(action.equals("export")){
                            c.csv=arg.optString("csv");
                            c.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("text/csv").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,"Penny.csv"),13);
                        }
                    }catch(Exception ex){c.message("This action is unavailable on your device.");}
                });
            }
            return out.toString();
        }catch(Exception e){return "{\"error\":\"Wallet changed or unavailable. Close the dialog and retry.\"}";}
    }
}
