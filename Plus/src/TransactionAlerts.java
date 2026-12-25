package com.penny.dailyexpenses;

import android.app.Notification;
import android.content.*;
import android.provider.Telephony;
import android.service.notification.*;
import org.json.*;
import java.util.UUID;

public class TransactionAlerts extends NotificationListenerService {
    static SharedPreferences store(Context c){return c.getSharedPreferences("penny_sync3",0);}
    private static final java.util.concurrent.ExecutorService worker=java.util.concurrent.Executors.newSingleThreadExecutor();
    private static volatile boolean connected;
    static boolean isConnected(){return connected;}
    @Override public void onListenerConnected(){connected=true;}
    @Override public void onListenerDisconnected(){connected=false;}
    @Override public void onDestroy(){connected=false;super.onDestroy();}
    @Override public void onNotificationPosted(StatusBarNotification n){
        Notification x=n.getNotification();
        if(x==null||x.extras==null||(x.flags&Notification.FLAG_GROUP_SUMMARY)!=0)return;
        String pkg=n.getPackageName();
        SharedPreferences prefs=store(this);
        int provider=-1;
        for(int i=0;i<Payment.APPS.length;i++)if(Payment.APPS[i].equals(pkg))provider=i;
        boolean sms=provider<0;
        if(sms){
            if(!prefs.getBoolean("sms",false)||!pkg.equals(Telephony.Sms.getDefaultSmsPackage(this)))return;
            provider=Payment.provider(String.valueOf(x.extras.getCharSequence(Notification.EXTRA_TITLE)));
        }
        if(provider<0||!prefs.getBoolean(Payment.NAMES[provider],false))return;
        CharSequence body=x.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if(body==null)body=x.extras.getCharSequence(Notification.EXTRA_TEXT);
        if(body==null&&sms)return;
        if(body==null)body="";
        String message=body.toString();
        if(!sms)message=String.valueOf(x.extras.getCharSequence(Notification.EXTRA_TITLE))+" "+message;
        Payment p=Payment.parse(message);
        if(p==null)return;
        store(this).edit().putLong("lastMatch",System.currentTimeMillis()).apply();
        final String name=Payment.NAMES[provider];
        final long time=n.getPostTime();
        final boolean auto=prefs.getBoolean("auto",false)&&"PKR".equals(prefs.getString("currency","PKR"));
        final boolean notifyUser=prefs.getBoolean("receipts",false);
        worker.execute(new Runnable(){ public void run(){record(name,time,p,sms,auto,notifyUser);} });
    }
    private void record(String name,long time,Payment p,boolean sms,boolean auto,boolean notifyUser){
        try{
            JSONObject row=new JSONObject().put("provider",name).put("time",time).put("sms",sms)
              .put("amount",p.amount).put("category",p.category).put("incoming",p.incoming)
              .put("id",UUID.randomUUID().toString()).put("ref",p.ref);
            JSONObject saved;
            long today;
            synchronized(Store.class){
                JSONObject db=Store.read(this);
                saved=Ledger.post(db,row,auto);
                Store.write(this,db);
                if(saved==null||!notifyUser)return;
                today=Ledger.total(db.getJSONArray("entries"),Ledger.day(System.currentTimeMillis()));
            }
            Receipts.show(this,"Expense saved · "+Receipts.money(Ledger.cents(saved))+" via "+name,
              p.category+" · Today’s spending "+Receipts.money(today),row.getString("id").hashCode(),saved.getString("id"));
        }catch(Exception ex){android.util.Log.e("Penny","Payment processing or receipt failed: "+ex.getClass().getSimpleName());}
    }
}
