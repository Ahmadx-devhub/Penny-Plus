package com.penny.dailyexpenses;
import android.content.*;
import android.widget.Toast;
import org.json.*;

public class PurposeReceiver extends BroadcastReceiver {
    public void onReceive(Context c,Intent i){
        save(c,i,i.getStringExtra("category"),null);
    }
    static boolean save(Context c,Intent i,String cat,String note){
        String id=i.getStringExtra("entry");
        boolean test="test".equals(id);
        try{
            if(!test){
                synchronized(Store.class){
                    JSONObject db=Store.read(c);
                    if(!Purpose.update(db,id,cat,note))throw new IllegalArgumentException();
                    Store.write(c,db);
                }
            }
            Receipts.manager(c).cancel(i.getIntExtra("notice",0));
            Toast.makeText(c,(test?"Test only · ":"Saved as ")+cat,Toast.LENGTH_SHORT).show();
            return true;
        }catch(Exception e){
            Toast.makeText(c,"Could not update. Check Activity in Penny.",Toast.LENGTH_LONG).show();
            return false;
        }
    }
}
