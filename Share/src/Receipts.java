package com.penny.dailyexpenses;
import android.app.*;
import android.content.*;
import android.os.Build;
import com.penny.dailyexpenses.share.R;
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
        NotificationManager nm=manager(c);
        if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Expenses saved",NotificationManager.IMPORTANCE_HIGH));
        if(!allowed(c))return;
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).setAction("penny.ACTIVITY"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(id,b.setContentTitle(title).setContentText(detail).setStyle(new Notification.BigTextStyle().bigText(detail))
          .setSmallIcon(R.drawable.expense).setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_SECRET)
          .setPriority(Notification.PRIORITY_HIGH).build());
    }
}
