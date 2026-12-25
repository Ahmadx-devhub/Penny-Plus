package com.penny.dailyexpenses;
import org.json.*;
import java.math.BigDecimal;
import java.text.SimpleDateFormat;
import java.util.*;

final class Ledger {
    static String day(long t){return new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(new Date(t));}
    static long cents(JSONObject e)throws JSONException{return new BigDecimal(e.get("amount").toString()).movePointRight(2).longValueExact();}
    static long total(JSONArray rows,String day)throws JSONException{
        long sum=0;
        for(int i=0;i<rows.length();i++){
            JSONObject e=rows.getJSONObject(i);
            if(day.equals(e.getString("date"))&&"expense".equals(e.getString("type")))sum+=cents(e);
        }
        return sum;
    }
    // Only confirmed outgoing alerts enter the ledger. Repeated amounts await review.
    static JSONObject post(JSONObject db,JSONObject r,boolean enabled)throws JSONException{
        JSONArray entries=db.getJSONArray("entries"), queue=db.getJSONArray("queue");
        String provider=r.getString("provider"), ref=r.optString("ref");
        long time=r.getLong("time");
        boolean possible=false;
        for(int i=queue.length()-1;i>=0;i--){
            JSONObject old=queue.getJSONObject(i);
            if(!provider.equals(old.getString("provider")))continue;
            if(!ref.isEmpty()&&ref.equals(old.optString("ref")))return null;
            if(time==old.getLong("time")&&cents(r)==cents(old)&&old.getBoolean("incoming")==r.getBoolean("incoming"))return null;
        }
        for(int i=entries.length()-1;i>=0;i--){
            JSONObject old=entries.getJSONObject(i);
            if(!ref.isEmpty()&&provider.equals(old.optString("provider"))&&ref.equals(old.optString("reference")))return null;
            if(!"expense".equals(old.optString("type"))||cents(old)!=cents(r))continue;
            if(Math.abs(time-old.optLong("createdAt"))<600000||(!old.has("provider")&&day(time).equals(old.optString("date"))))possible=true;
        }
        boolean save=enabled&&!r.getBoolean("incoming")&&!possible;
        r.put("posted",save).put("possible",possible);
        while(queue.length()>=1000)queue.remove(0);
        queue.put(r);
        if(!save)return null;
        JSONObject e=new JSONObject().put("type","expense").put("id","alert:"+r.getString("id"))
          .put("amount",cents(r)/100.0).put("category",r.getString("category"))
          .put("date",day(time)).put("createdAt",time).put("provider",provider)
          .put("reference",ref).put("description",provider+(r.getBoolean("sms")?" · SMS":" · Wallet")+" payment");
        entries.put(e);
        db.put("version",db.getLong("version")+1);
        return e;
    }
}
