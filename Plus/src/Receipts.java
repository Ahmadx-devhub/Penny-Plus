package com.penny.dailyexpenses;
import android.app.*;
import android.content.*;
import android.os.Build;
import com.penny.dailyexpenses.auto.R;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;

final class Receipts {
    static final String CHANNEL="saved_payments";
    static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
    static boolean allowed(Context c){
        if(Build.VERSION.SDK_INT>=24&&!manager(c).areNotificationsEnabled())return false;
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel ch=manager(c).getNotificationChannel(CHANNEL);
            if(ch!=null&&ch.getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
        }
        return true;
    }
    static String money(long v){return "Rs "+NumberFormat.getNumberInstance(Locale.US).format(BigDecimal.valueOf(v,2));}
    static void show(Context c,String title,String detail,int id){
        show(c,title,detail,id,null);
    }
    static PendingIntent action(Context c,String entry,int id,String choice){
        boolean more="More".equals(choice);
        Intent i=new Intent(c,more?PurposeActivity.class:PurposeReceiver.class)
          .setAction("penny.purpose."+choice+"."+entry)
          .putExtra("entry",entry).putExtra("notice",id).putExtra("category",choice);
        int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
        return more?PendingIntent.getActivity(c,id,i,flags):PendingIntent.getBroadcast(c,id,i,flags);
    }
    static void show(Context c,String title,String detail,int id,String entry){
        NotificationManager nm=manager(c);
        if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Expenses saved",NotificationManager.IMPORTANCE_HIGH));
        if(!allowed(c))return;
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).setAction("penny.ACTIVITY"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        if(entry!=null){
            for(String choice:new String[]{"Food","Transport","More"}){
                Notification.Action.Builder a=new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(c,R.drawable.expense),choice,action(c,entry,id,choice));
                if(Build.VERSION.SDK_INT>=31)a.setAuthenticationRequired(true);
                b.addAction(a.build());
            }
            detail+="\nWhat was it for? Tap More for any category or note.";
        }
        nm.notify(id,b.setContentTitle(title).setContentText(detail).setStyle(new Notification.BigTextStyle().bigText(detail))
          .setSmallIcon(R.drawable.expense).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_SECRET)
          .setPriority(Notification.PRIORITY_HIGH).build());
    }
}
